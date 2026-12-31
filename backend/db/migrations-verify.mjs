import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { test } from "node:test";
import { migrate, seed, withDatabase } from "./operations.mjs";

const folder = new URL("./migrations/", import.meta.url);
const shivir = "10000000-0000-4000-8000-000000000001";
const organizer = "20000000-0000-4000-8000-000000000001";

// A database as it was before the migration with this number, with the seed in it.
async function before(number, run) {
  const names = (await readdir(folder)).filter((name) => name.endsWith(".sql")).sort();
  const count = names.findIndex((name) => name.startsWith(number));
  assert.ok(count > 0);
  const schema = `shivir_migrations_${randomUUID().replaceAll("-", "")}`;
  await withDatabase(async (client) => {
    await client.query(`CREATE SCHEMA "${schema}"`);
    try {
      await migrate(client, schema, count);
      await seed(client, schema);
      await client.query("SELECT set_config('search_path', $1, false)", [schema]);
      await run(client, async () => {
        assert.equal((await migrate(client, schema)).length, names.length - count);
        await client.query("SELECT set_config('search_path', $1, false)", [schema]);
      });
    } finally {
      await client.query(`DROP SCHEMA "${schema}" CASCADE`);
    }
  });
}

const addQuizzes = (client) => client.query(`
  INSERT INTO quizzes (shivir_id, mode, title, audience, status, opens_at, closes_at, seconds_per_question, created_by)
  SELECT $1, mode, title, 'shivir', status, now() - interval '3 days', closes_at, 20, $2
  FROM (VALUES ('live', 'published', NULL), ('scheduled', 'published', now() + interval '1 day'), ('scheduled', 'published', now() - interval '1 day'), ('scheduled', 'draft', now() + interval '1 day'))
    AS kinds (mode, status, closes_at), LATERAL (SELECT mode || ' ' || status || ' ' || n AS title FROM generate_series(1, 5) AS n) AS made
`, [shivir, organizer]);

async function checkCodes(client) {
  const { rows } = await client.query("SELECT join_code, status = 'published' AND (mode = 'live' OR closes_at > now()) AS ahead FROM quizzes");
  const codes = rows.filter(({ ahead }) => ahead).map(({ join_code: code }) => code);
  assert.ok(codes.length >= 10);
  for (const code of codes) assert.match(code, /^[2-9A-HJKMNP-Z]{6}$/);
  assert.equal(new Set(codes).size, codes.length, "every quiz has a code of its own");
  assert.ok(rows.every(({ join_code: code, ahead }) => ahead || code === null), "a draft or an old quiz has no code");
}

test("published quizzes get different join codes when the code is added", () => before("1799970000000", async (client, finish) => {
  await addQuizzes(client);
  await finish();
  await checkCodes(client);
}));

test("a database full of the sample content goes through every later migration and keeps what it holds", () => before("1799900000000", async (client, finish) => {
  let sql = (await readFile(new URL("./demo.sql", import.meta.url), "utf8")).replaceAll("\r\n", "\n");
  // Only psql understands the lines that read the book from this computer, this is no demo database, and quizzes had no codes yet.
  for (const [part, instead] of [
    [/DO \$\$ BEGIN\n[^\n]*current_database[\s\S]*?END \$\$;/, ""], [/\\lo_import [\s\S]*\\lo_unlink :cover\n/, ""], [/\n\\ir demo-parents\.sql/, ""],
    ["seconds_per_question, join_code, created_by", "seconds_per_question, created_by"], ["'JAPA22', ", ""], ["'KAMA22', ", ""],
  ]) {
    const left = sql.replace(part, instead);
    assert.notEqual(left, sql, `demo.sql has changed: ${part}`);
    sql = left;
  }
  await client.query(sql);
  await addQuizzes(client);
  const tables = ["accounts", "memberships", "children", "quizzes", "quiz_questions", "quiz_attempts", "quiz_answers", "library_documents", "library_files", "notices"];
  const count = async () => Object.fromEntries(await Promise.all(tables.map(async (table) => [table, (await client.query(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n])));
  const held = await count();
  assert.ok(Object.values(held).every((n) => n > 0), JSON.stringify(held));
  await finish();
  // The sample quiz_admin and live_host rows become one platform quiz admin. Everything else stays.
  assert.deepEqual(await count(), { ...held, memberships: held.memberships - 2 });
  assert.deepEqual((await client.query("SELECT account_id FROM platform_quiz_admins")).rows, [{ account_id: organizer }]);
  await checkCodes(client);
}));