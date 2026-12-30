import { AsyncLocalStorage } from "node:async_hooks";
import { createHash } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { Pool } from "pg";
import type { Batch } from "./events.js";
import { describeBrowserError, describeError, shortenAddress, type Described } from "./scrub.js";

const usageDays = 90;
const totalDays = 730;
const technicalDays = 30;
const batchDays = 8;
const mostWaiting = 1_000;
const ownRows = 10;
const faultsAnHour = { server: 1_000, service: 200, browser: 500, refused: 1_000 };

type Budget = keyof typeof faultsAnHour;
type Technical = {
  source: Exclude<Budget, "refused">; kind: "error" | "slow" | "refused" | "sign_in_failed"; requestId?: string | null; route?: string; status?: number; durationMs?: number;
  accountId?: string | null; network?: string | null; version?: string; page?: string; browser?: string; at?: Date;
} & Partial<Described>;
type Row = Omit<Technical, "name"> & { at: Date; fault: string; countedHour: Date | null; repeats: number };
type Usage = { id: string; accountId: string | null; version: string; events: { at: Date; event: string; props: Record<string, string> }[] };

// The request being answered, also for code that runs deep inside it.
const requests = new AsyncLocalStorage<FastifyRequest>();
const viewerOf = (request: FastifyRequest) => (request as FastifyRequest & { viewer?: { id: string } | null }).viewer?.id ?? null;
const hash = (parts: unknown[]) => createHash("sha256").update(JSON.stringify(parts)).digest("hex").slice(0, 16);

// A few rows at a time, so nobody has to wait for a long lock.
export async function removeOlder(database: Pool, table: string, days: number, step = 1_000) {
  for (let round = 0; round < 500; round++) {
    const { rowCount } = await database.query(`
      DELETE FROM ${table} WHERE ctid = ANY (ARRAY(
        SELECT ctid FROM ${table} WHERE at < now() - make_interval(days => $1) ORDER BY at LIMIT $2 FOR UPDATE SKIP LOCKED))
    `, [days, step]);
    if ((rowCount ?? 0) < step) return;
    await sleep(50);
  }
}

// Everything waits in memory and is written once a second. Nothing here may ever fail a request or make it wait.
export function createLogs(database: Pool, { schema = "logs", version = "dev", onError = () => {} }: { schema?: string; version?: string; onError?: () => void } = {}) {
  const at = (table: string) => `"${schema.replaceAll('"', "")}".${table}`;
  let usage = new Map<string, Usage>();
  let technical: Row[] = [];
  let writing = Promise.resolve();
  let hour = 0;
  let seen = new Map<string, number>();
  let faults: Partial<Record<Budget, number>> = {};

  // Only a grown-up without a linked child is stored by account. A parent's phone is often in a child's hands, and an unknown age may be a child's.
  const grownUps = `
    SELECT a.id FROM accounts a
    WHERE a.birth_date <= (now() AT TIME ZONE 'Asia/Kolkata')::date - interval '18 years'
      AND NOT EXISTS (SELECT 1 FROM effective_parent_child_links WHERE parent_account_id = a.id)
      AND NOT EXISTS (SELECT 1 FROM memberships WHERE account_id = a.id AND role = 'parent')`;

  async function writeUsage(batches: Usage[]) {
    await database.query(`
      WITH incoming AS (SELECT * FROM jsonb_to_recordset($1::jsonb) AS b(id uuid, "accountId" uuid, version text, events jsonb)),
      fresh AS (INSERT INTO ${at("usage_batches")} (id) SELECT id FROM incoming ON CONFLICT DO NOTHING RETURNING id),
      happened AS (
        SELECT b."accountId", b.version, e.at, e.event, e.props
        FROM incoming b JOIN fresh ON fresh.id = b.id, jsonb_to_recordset(b.events) AS e(at timestamptz, event text, props jsonb)),
      detail AS (
        INSERT INTO ${at("usage_events")} (at, event, props, account_id, version)
        SELECT h.at, h.event, h.props, h."accountId", h.version FROM happened h WHERE h."accountId" IN (${grownUps} AND a.id IN (SELECT "accountId" FROM incoming)))
      INSERT INTO ${at("usage_daily")} AS total (day, event, props, count)
      SELECT (at AT TIME ZONE 'Asia/Kolkata')::date, event, props, count(*) FROM happened GROUP BY 1, 2, 3 ORDER BY 1, 2, 3
      ON CONFLICT (day, event, props) DO UPDATE SET count = total.count + excluded.count
    `, [JSON.stringify(batches)]);
  }

  async function writeTechnical(rows: Row[]) {
    // The same counting row may be here more than once, and one statement can only change it once.
    const merged = new Map<string, Row>();
    for (const row of rows) {
      const key = row.countedHour ? `${row.fault} ${row.countedHour.getTime()}` : `${merged.size}`;
      merged.set(key, { ...row, repeats: row.repeats + (merged.get(key)?.repeats ?? 0) });
    }
    await database.query(`
      INSERT INTO ${at("technical_records")} AS kept
        (at, source, kind, fault, counted_hour, repeats, request_id, route, status, duration_ms, account_id, network, version, page, browser, message, stack)
      SELECT r.at, r.source, r.kind, r.fault, r."countedHour", r.repeats, r."requestId", left(r.route, 120), r.status, r."durationMs",
        CASE WHEN r.source = 'browser' THEN (SELECT id FROM (${grownUps}) g WHERE g.id = r."accountId") ELSE (SELECT id FROM accounts WHERE id = r."accountId") END,
        r.network, r.version, r.page, r.browser, NULLIF(r.message, ''), NULLIF(r.stack, '')
      FROM jsonb_to_recordset($1::jsonb) AS r(at timestamptz, source text, kind text, fault text, "countedHour" timestamptz, repeats integer, "requestId" uuid,
        route text, status smallint, "durationMs" integer, "accountId" uuid, network text, version text, page text, browser text, message text, stack text)
      ON CONFLICT (fault, counted_hour) WHERE counted_hour IS NOT NULL
        DO UPDATE SET repeats = kept.repeats + excluded.repeats, at = GREATEST(kept.at, excluded.at), request_id = COALESCE(excluded.request_id, kept.request_id)
    `, [JSON.stringify([...merged.values()])]);
  }

  // Kept for the next round when the database is away. Records it refuses would be refused again, so those go.
  async function save<T>(items: T[], write: (items: T[]) => Promise<void>, keep: (items: T[]) => void) {
    if (!items.length) return;
    try {
      await write(items);
    } catch (error) {
      onError();
      if (!/^2[23]/.test(String((error as { code?: unknown } | null)?.code))) keep(items);
    }
  }

  function add({ name = "", message = "", stack = "", at = new Date(), ...rest }: Technical) {
    const now = Math.floor(Date.now() / 3_600_000);
    if (now !== hour) {
      hour = now;
      seen = new Map();
      faults = {};
    }
    let row = { version, ...rest, message: [name, message].filter(Boolean).join(": ").slice(0, 300), stack, at };
    let fault = hash([row.source, row.kind, row.route, row.status, row.network, row.message.replace(/\d+/g, "#"), stack.split("\n", 1)[0]]);
    // Someone inventing new faults cannot fill the table either, and refused requests cannot crowd out real errors.
    const budget = row.kind === "refused" || row.kind === "sign_in_failed" ? "refused" : row.source;
    if (!seen.has(fault) && (faults[budget] = (faults[budget] ?? 0) + 1) > faultsAnHour[budget]) {
      row = { version, source: row.source, kind: row.kind, message: "Too many different faults in one hour", stack: "", at };
      fault = hash([row.source, row.kind, row.message]);
    }
    const count = (seen.get(fault) ?? 0) + 1;
    seen.set(fault, count);
    const countedHour = count > ownRows ? new Date(now * 3_600_000) : null;
    const same = countedHour && technical.find((waiting) => waiting.fault === fault && waiting.countedHour);
    if (same) {
      same.repeats++;
      same.at = at;
      same.requestId = row.requestId ?? same.requestId;
    } else if (technical.length < mostWaiting) technical.push({ ...row, fault, countedHour, repeats: 1 });
  }

  return {
    technical: add,

    // For work done by another service, or in the background.
    failed(service: string, error?: unknown) {
      const request = requests.getStore();
      add({ source: "service", kind: "error", route: service, requestId: request?.id, accountId: request && viewerOf(request), ...describeError(error) });
    },

    // The account counts only when the phone names the same one the login belongs to. Records of the person before on a shared phone stay without an account.
    batch({ id, by, version: appVersion, browser, events, errors }: Batch, viewer: string | null) {
      const accountId = by && by === viewer ? viewer : null;
      const ago = (seconds: number) => new Date(Date.now() - seconds * 1_000);
      if (events.length && usage.size < mostWaiting && !usage.has(id)) {
        usage.set(id, { id, accountId, version: appVersion, events: events.map(({ event, props, ago: seconds }) => ({ at: ago(seconds), event, props })) });
      }
      for (const error of errors) add({
        source: "browser", kind: "error", page: error.page, requestId: error.requestId, accountId, version: appVersion, browser, at: ago(error.ago),
        route: error.kind, ...describeBrowserError(error),
      });
    },

    flush() {
      if (usage.size || technical.length) {
        const [batches, rows] = [[...usage.values()], technical];
        usage = new Map();
        technical = [];
        writing = writing.then(async () => {
          await save(batches, writeUsage, (kept) => { usage = new Map([...kept.map((batch) => [batch.id, batch] as const), ...usage].slice(-mostWaiting)); });
          await save(rows, writeTechnical, (kept) => { technical = [...kept, ...technical].slice(-mostWaiting); });
        });
      }
      return writing;
    },

    async removeOld() {
      await removeOlder(database, at("usage_events"), usageDays);
      await removeOlder(database, at("technical_records"), technicalDays);
      await removeOlder(database, at("usage_batches"), batchDays);
      await database.query(`DELETE FROM ${at("usage_daily")} WHERE day < current_date - $1::integer`, [totalDays]);
    },
  };
}

export type Logs = ReturnType<typeof createLogs>;

// Set by the error handlers, because the reply no longer says what went wrong.
const problems = new WeakMap<FastifyRequest, unknown>();
export const noteProblem = (request: FastifyRequest, error: unknown) => { problems.set(request, error); };

// These wait for another service, or carry a whole file, so they are only slow much later.
const patient = /^\/(companion\/|library\/:id\/|library$|quiz-admin\/(suggest|translate)|profile\/photo)/;
// A missing picture is normal here, and the last one is the reporting itself.
const quiet = new Set(["/profile/photo", "/library/:id/cover", "/app-records"]);
const codeRoutes = new Set(["/auth/otp/verify", "/auth/phone/link/verify"]);

function record(logs: Logs, request: FastifyRequest, reply: FastifyReply) {
  const route = request.routeOptions.url;
  const status = reply.statusCode;
  const problem = problems.get(request);
  const viewer = viewerOf(request);
  const durationMs = Math.round(reply.elapsedTime);
  const about = { source: "server" as const, requestId: request.id, route: route ? `${request.method} ${route}` : "No such address", status, accountId: viewer, durationMs };
  // A reply that broke off halfway had already begun with 200.
  if ((status >= 500 && route !== "/ready") || (status < 400 && problem !== undefined)) return logs.technical({ ...about, kind: "error", ...(problem !== undefined && describeError(problem)) });
  const failedCode = status === 401 && codeRoutes.has(route ?? "");
  const refused = [403, 413, 415, 429].includes(status) || (status === 400 && problem !== undefined) || (status === 404 && (viewer || !route));
  if (failedCode || (refused && !quiet.has(route ?? ""))) {
    return logs.technical({ ...about, kind: failedCode ? "sign_in_failed" : "refused", network: shortenAddress(request.ip), ...(problem !== undefined && describeError(problem)) });
  }
  if (route && route !== "/live/:id/events" && durationMs > (patient.test(route) ? 30_000 : 2_000)) logs.technical({ ...about, kind: "slow" });
}

export function recordProblems(app: FastifyInstance, logs: Logs) {
  // Again after the body has arrived, because reading it can lose the first one.
  app.addHook("onRequest", (request, _reply, done) => requests.run(request, done));
  app.addHook("preValidation", (request, _reply, done) => requests.run(request, done));
  // Runs after the reply, so it never slows a request down.
  app.addHook("onResponse", async (request, reply) => record(logs, request, reply));
}
