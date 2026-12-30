import { parseArgs } from "node:util";
import { withDatabase } from "./operations.mjs";

// For the person who runs the server. It only reads. How to use it: docs/LOGS.md.
const help = `npm run logs -- <what> [--since 1d] [--limit 30] [--json]
  --errors          what went wrong, the same fault on one line
  --slow            requests that took too long
  --refused         requests that were refused
  --sign-ins        wrong sign-in codes, by part of the internet
  --audit           who changed or opened something important
  --usage           how often each part of the app was used
  --request <id>    everything about one request
  --account <id>    everything about one person. An email address or phone number works too
  --check           says if something needs a look, and then ends with code 1
--since takes minutes, hours, or days: 30m, 12h, 7d`;

const logs = `"${(process.env.LOGS_SCHEMA ?? "logs").replaceAll('"', "")}"`;
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const signInsToCheck = 20;
const errorsToCheck = 10;

const grouped = (kind) => `
  SELECT sum(repeats)::int AS times, count(DISTINCT account_id)::int AS people, max(at) AS last, source, COALESCE(NULLIF(concat_ws(' ', page, route), ''), '') AS place, status,
    max(duration_ms) AS "longest ms", message, split_part(max(stack), E'\\n', 1) AS "where", (array_agg(request_id ORDER BY at DESC) FILTER (WHERE request_id IS NOT NULL))[1] AS "last request"
  FROM ${logs}.technical_records WHERE at > now() - $1::interval AND kind = '${kind}'
  GROUP BY fault, source, page, route, status, message ORDER BY times DESC, last DESC LIMIT $2`;
// One line of time for all three kinds of records.
const story = (audit, technical, usage) => `
  SELECT * FROM (
    SELECT at, 'audit' AS record, action AS what, NULL::int AS status, NULL::int AS ms, concat_ws(' ', 'subject ' || subject_id, 'shivir ' || shivir_id) AS details, request_id AS request, account_id AS account
    FROM audit_events WHERE ${audit}
    UNION ALL
    SELECT at, source || ' ' || kind, concat_ws(' ', page, route), status, duration_ms, concat_ws(' | ', message, CASE WHEN repeats > 1 THEN repeats || ' times' END, 'version ' || version, replace(stack, E'\\n', ' < ')), request_id, account_id
    FROM ${logs}.technical_records WHERE ${technical}
    ${usage ? `UNION ALL SELECT at, 'usage', event, NULL, NULL, CASE WHEN props <> '{}' THEN props::text END, NULL, account_id FROM ${logs}.usage_events WHERE ${usage}` : ""}
  ) records ORDER BY at DESC LIMIT $2`;

const time = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeStyle: "medium", timeZone: "Asia/Kolkata" });
function show(rows) {
  if (!rows.length) return console.log("Nothing in this time.");
  const cells = rows.map((row) => Object.fromEntries(Object.entries(row).map(([key, value]) => [key, value instanceof Date ? time.format(value) : value === null ? "" : typeof value === "object" ? JSON.stringify(value) : String(value)])));
  const columns = Object.keys(cells[0]).filter((key) => cells.some((row) => row[key]));
  const width = Object.fromEntries(columns.map((key) => [key, Math.max(key.length, ...cells.map((row) => row[key].length))]));
  const line = (row) => columns.map((key, index) => index === columns.length - 1 ? row[key] : row[key].padEnd(width[key])).join("  ");
  console.log([line(Object.fromEntries(columns.map((key) => [key, key]))), ...cells.map(line)].join("\n"));
}

async function findAccount(client, value) {
  if (uuid.test(value)) return value;
  const { rows: [found] } = await client.query(
    "SELECT account_id AS id FROM auth_email_identities WHERE email = lower($1) UNION ALL SELECT account_id FROM auth_phone_identities WHERE phone = $1 LIMIT 1", [value]);
  return found?.id ?? null;
}

async function run(client, options, since, limit) {
  const read = async (sql, values = [since, limit]) => (await client.query(sql, values)).rows;
  if (options.errors) return read(grouped("error"));
  if (options.slow) return read(grouped("slow"));
  if (options.refused) return read(grouped("refused"));
  if (options["sign-ins"]) return read(`
    SELECT sum(repeats)::int AS times, network, max(at) AS last FROM ${logs}.technical_records
    WHERE at > now() - $1::interval AND kind = 'sign_in_failed' GROUP BY network ORDER BY times DESC LIMIT $2`);
  if (options.audit) return read(story("at > now() - $1::interval", "false"));
  if (options.usage) return read(`
    SELECT event, CASE WHEN props <> '{}' THEN (SELECT string_agg(value, ' ' ORDER BY key) FROM jsonb_each_text(props)) END AS details, sum(count)::int AS times, count(DISTINCT day)::int AS days
    FROM ${logs}.usage_daily WHERE day >= ((now() - $1::interval) AT TIME ZONE 'Asia/Kolkata')::date GROUP BY event, props ORDER BY event, times DESC LIMIT $2`);
  if (options.request) {
    if (!uuid.test(options.request)) throw new Error("A request id looks like 3f0c5a52-8d0f-4c8e-9a55-0a4b7d1f2c11.");
    return read(story("request_id = $1", "request_id = $1"), [options.request, limit]);
  }
  if (options.account) {
    const id = await findAccount(client, options.account);
    if (!id) throw new Error("No account has this id, email address, or phone number.");
    const mine = "account_id = $3 AND at > now() - $1::interval";
    // The app's errors on a family's phone have no account. They share a request with something that has one.
    return read(story(mine, `at > now() - $1::interval AND (account_id = $3 OR request_id IN (SELECT request_id FROM audit_events WHERE ${mine}))`, mine), [since, limit, id]);
  }
  if (options.check) {
    const [row] = await read(`
      SELECT COALESCE(sum(repeats) FILTER (WHERE kind = 'sign_in_failed'), 0)::int AS "wrong codes",
        COALESCE(sum(repeats) FILTER (WHERE kind = 'error' AND source <> 'browser'), 0)::int AS "server errors",
        COALESCE(sum(repeats) FILTER (WHERE kind = 'error' AND source = 'browser'), 0)::int AS "app errors"
      FROM ${logs}.technical_records WHERE at > now() - $1::interval`, [since]);
    if (row["wrong codes"] >= signInsToCheck || row["server errors"] >= errorsToCheck) process.exitCode = 1;
    return [{ result: process.exitCode ? "NEEDS A LOOK" : "fine", ...row }];
  }
  return null;
}

try {
  const text = { type: "string" };
  const flag = { type: "boolean" };
  const { values } = parseArgs({ options: {
    errors: flag, slow: flag, refused: flag, "sign-ins": flag, audit: flag, usage: flag, check: flag, request: text, account: text, since: text, limit: text, json: flag, help: flag,
  } });
  const match = /^(\d{1,4})([mhd])$/.exec(values.since ?? (values.check ? "15m" : "1d"));
  const limit = Number(values.limit ?? 30);
  if (!match || !Number.isInteger(limit) || limit < 1 || limit > 10_000) throw new Error(help);
  const since = `${match[1]} ${{ m: "minutes", h: "hours", d: "days" }[match[2]]}`;
  const rows = values.help ? null : await withDatabase(async (client) => {
    if (process.env.LOGS_SCHEMA) await client.query("SELECT set_config('search_path', quote_ident($1), false)", [process.env.LOGS_SCHEMA]);
    await client.query("BEGIN READ ONLY");
    return run(client, values, since, limit);
  });
  if (!rows) console.log(help);
  else if (values.json) console.log(JSON.stringify(rows, null, 2));
  else show(rows);
} catch (error) {
  console.error(error instanceof Error ? error.message : "The records could not be read.");
  process.exitCode = 2;
}
