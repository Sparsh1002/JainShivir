import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import pg from "pg";
import { buildApp } from "../dist/app.js";
import { createAudit } from "../dist/audit/service.js";
import { createAuthService } from "../dist/auth/service.js";
import { createChildAccess } from "../dist/children/access.js";
import { createLogs } from "../dist/logs/service.js";
import { createLibrary } from "../dist/modules/library.js";
import { createLive } from "../dist/modules/live.js";
import { createNotices } from "../dist/modules/notices.js";
import { createQuizzes } from "../dist/modules/quizzes.js";
import { createShivirAdmin } from "../dist/modules/shivirs.js";
import { createStandings } from "../dist/modules/standings.js";
import { createParentLinks } from "../dist/parent-links/service.js";
import { createProfiles } from "../dist/profile/service.js";
import { migrate, seed, withDatabase } from "./operations.mjs";

const origin = "http://127.0.0.1:3000";
const shivirId = "10000000-0000-4000-8000-000000000001";
const organizer = "20000000-0000-4000-8000-000000000001";
const parent = "20000000-0000-4000-8000-000000000002";
const childId = "30000000-0000-4000-8000-000000000001";
const command = fileURLToPath(new URL("./logs.mjs", import.meta.url));
// Each stands for something people type or the app keeps secret. None may be found in any record.
const secrets = { search: "Searchwordasha", chat: "Chatwordkarma", notice: "Noticewordpravachan", child: "Childnamebhavya", phone: "9876501234", email: "secretperson", header: "Cookiewordxyz" };

async function withLogs(run) {
  const schema = `shivir_logs_${randomUUID().replaceAll("-", "")}`;
  await withDatabase(async (client) => {
    await client.query(`CREATE SCHEMA "${schema}"`);
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL || undefined, options: `-c search_path=${schema}` });
    const codes = new Map();
    const auth = createAuthService(pool, async (id, code) => { codes.set(id, code); });
    const logs = createLogs(pool, { schema, version: "test" });
    const audit = createAudit(pool);
    const access = createChildAccess(pool);
    let broken = false;
    const app = buildApp({
      webOrigins: [origin], auth, logs,
      childAccess: { ...access, listRegistrations: (...input) => broken ? pool.query("SELECT $1::uuid", [input[2]]) : access.listRegistrations(...input) },
      parentLinks: createParentLinks(pool), profiles: createProfiles(pool),
      modules: {
        shivirAdmin: createShivirAdmin(pool), library: createLibrary(pool), quizzes: createQuizzes(pool), standings: createStandings(pool, 0),
        notices: createNotices(pool), audit, live: createLive(pool),
      },
    });
    const call = async (cookie, method, url, payload, status) => {
      const response = await app.inject({ method, url, payload, headers: { origin, "user-agent": `Browser ${secrets.header}`, ...(cookie && { cookie }) } });
      if (status) assert.equal(response.statusCode, status, `${method} ${url} -> ${response.statusCode} ${response.body.slice(0, 200)}`);
      return response;
    };
    const start = async (email) => (await call(null, "POST", "/auth/otp/start", { email }, 202)).json().challengeId;
    const signIn = async (email) => {
      const challengeId = await start(email);
      return (await call(null, "POST", "/auth/otp/verify", { challengeId, code: codes.get(challengeId) }, 204)).headers["set-cookie"].split(";")[0];
    };
    const save = () => Promise.all([logs.flush(), audit.flush()]);
    const rows = async (sql, values) => (await pool.query(sql, values)).rows;
    try {
      await migrate(client, schema);
      await seed(client, schema);
      await run({ app, call, start, signIn, save, rows, pool, logs, audit, codes, schema, breakList: (value) => { broken = value; } });
    } finally {
      await app.close();
      await pool.end();
      await client.query(`DROP SCHEMA "${schema}" CASCADE`);
    }
  });
}

const event = (name, props = {}, ago = 0) => ({ event: name, props, ago });
const batch = (by, events, changes = {}) => ({ id: randomUUID(), by, version: "abc123", browser: "chrome", events, errors: [], ...changes });
const fault = (changes = {}) => ({ kind: "error", page: "home", ago: 0, name: "TypeError", message: "x is not a function", stack: "", requestId: null, ...changes });

test("usage: a child, a parent, and an unknown age are only counted, and nothing is counted twice", () => withLogs(async ({ app, call, signIn, save, rows, pool }) => {
  const staff = await signIn("organizer@example.test");
  const family = await signIn("parent@example.test");
  const born = (id, date) => pool.query("UPDATE accounts SET birth_date = $2 WHERE id = $1", [id, date]);
  const send = async (cookie, body, status = 204) => {
    await call(cookie, "POST", "/app-records", body, status);
    await save();
  };
  const detail = () => rows("SELECT event, account_id AS id FROM usage_events ORDER BY id");
  const total = async (name) => (await rows("SELECT COALESCE(sum(count), 0)::int AS n FROM usage_daily WHERE event = $1", [name]))[0].n;

  await born(organizer, null);
  await send(staff, batch(organizer, [event("samayik_started")]));
  assert.deepEqual([(await detail()).length, await total("samayik_started")], [0, 1], "an unknown age is only counted");
  await born(organizer, "2015-01-01");
  await send(staff, batch(organizer, [event("samayik_started")]));
  assert.deepEqual([(await detail()).length, await total("samayik_started")], [0, 2], "a child is only counted");
  await born(parent, "1985-01-01");
  await send(family, batch(parent, [event("samayik_started")]));
  assert.deepEqual([(await detail()).length, await total("samayik_started")], [0, 3], "a child may be holding a parent's phone");
  await send(null, batch(null, [event("app_opened", { as: "browser", net: "online", browser: "chrome" })]));
  assert.deepEqual([(await detail()).length, await total("app_opened")], [0, 1], "nobody is signed in");

  await born(organizer, "1985-01-01");
  const own = batch(organizer, [event("page_opened", { page: "home" }), event("page_opened", { page: "home" }), event("page_opened", { page: "library" }, 3_600)]);
  await send(staff, own);
  // The app sends plain text, which a page that is being closed can still do. Older versions send JSON.
  const plain = (payload) => app.inject({ method: "POST", url: "/app-records", payload, headers: { origin, cookie: staff, "content-type": "text/plain;charset=UTF-8" } });
  assert.equal((await plain(JSON.stringify(own))).statusCode, 204);
  assert.equal((await plain("{")).statusCode, 400);
  await save();

  assert.deepEqual((await detail()).map(({ id }) => id), [organizer, organizer, organizer]);
  assert.equal(await total("page_opened"), 3, "a batch that is sent again is counted once");
  // Two people share a phone. What waited from the first is not written down for the second.
  await send(staff, batch(parent, [event("quiz_started")]));
  await send(null, batch(organizer, [event("quiz_started")]));
  assert.deepEqual([(await detail()).length, await total("quiz_started")], [3, 2]);

  await send(staff, batch(organizer, [event("chat_text")]), 400);
  await send(staff, { ...batch(organizer, [event("quiz_started")]), note: "x" }, 400);
  assert.equal(await total("quiz_started"), 2);
  assert.equal((await call(null, "GET", "/app-records")).statusCode, 404);
}));

test("one request can be followed from the screen to the server, and nothing private is in any record", () => withLogs(async ({ app, call, start, signIn, save, rows, codes, schema, breakList }) => {
  const staff = await signIn("organizer@example.test");
  const family = await signIn("parent@example.test");
  const challengeId = await start("teacher@example.test");
  const wrong = codes.get(challengeId) === "482913" ? "482914" : "482913";
  await call(null, "POST", "/auth/otp/verify", { challengeId, code: wrong }, 401);

  await call(staff, "POST", `/shivirs/${shivirId}/children`, { displayName: secrets.child, requestId: randomUUID(), parentPhone: `+91${secrets.phone}`, parentPhoneConfirmed: true }, 201);
  await call(staff, "POST", "/notices", { shivirId, kind: "info", title: secrets.notice, body: secrets.notice, eventAt: null, publishAt: null }, 201);
  await call(staff, "GET", `/shivirs/${shivirId}/children?search=${secrets.search}`, undefined, 200);
  await call(staff, "GET", `/shivirs/${shivirId}/children?search=${secrets.search}2`, undefined, 200);
  await call(staff, "GET", `/shivirs/${shivirId}/children/${childId}`, undefined, 200);
  await call(family, "GET", `/shivirs/${shivirId}/children`, undefined, 404);
  await call(null, "GET", `/${secrets.search}?q=${secrets.search}`, undefined, 404);
  // A body that is not JSON, and one with a wrong field. Both errors could repeat what was typed.
  await app.inject({ method: "POST", url: "/notices", payload: `{"title":"${secrets.chat}" ${secrets.chat}`, headers: { origin, cookie: staff, "content-type": "application/json" } });
  await call(staff, "POST", "/notices", { [secrets.chat]: secrets.chat }, 400);
  await call(null, "POST", "/auth/otp/start", { email: `${secrets.email} @example.test` }, 400);

  breakList(true);
  const failed = await call(staff, "GET", `/shivirs/${shivirId}/children?search=${secrets.search}`, undefined, 503);
  breakList(false);
  const requestId = failed.headers["x-request-id"];
  await call(staff, "POST", "/app-records", batch(organizer, [event("search_used", { page: "shivir" })], { errors: [
    fault({ kind: "answer", page: "shivir", name: "Answer", requestId }),
    fault({ name: "Error", message: `${secrets.chat} ${secrets.phone}`, stack: `Error: ${secrets.chat}\n    at ask (https://camp.test/_next/static/a.js?q=${secrets.search}:1:2)\n${secrets.chat}` }),
    fault({ name: "SyntaxError", message: `Unexpected token 'x', "${secrets.chat}" is not valid JSON at https://camp.test/?q=${secrets.search}` }),
    fault({ message: `Mail ${secrets.email}@example.test or +91 ${secrets.phone} failed` }),
  ] }), 204);
  await save();

  const linked = await rows("SELECT source, kind, route, status, page, account_id AS id, message, version FROM technical_records WHERE request_id = $1 ORDER BY technical_records.id", [requestId]);
  assert.deepEqual(linked.map(({ source, kind, route, status, page }) => [source, kind, route, status, page]),
    [["server", "error", "GET /shivirs/:shivirId/children", 503, null], ["browser", "error", "answer", null, "shivir"]]);
  assert.match(linked[0].message, /^error: 22P02/);
  assert.deepEqual([linked[0].id, linked[1].id], [organizer, null], "the browser's part has no account, because the age is unknown");
  const refused = await rows("SELECT route, status, account_id AS id, network FROM technical_records WHERE kind = 'refused' ORDER BY technical_records.id");
  assert.deepEqual(refused.slice(0, 2), [{ route: "GET /shivirs/:shivirId/children", status: 404, id: parent, network: "127.0.0.0/24" }, { route: "No such address", status: 404, id: null, network: "127.0.0.0/24" }]);
  assert.equal((await rows("SELECT 1 FROM technical_records WHERE kind = 'sign_in_failed'")).length, 1);
  assert.deepEqual((await rows("SELECT action, outcome FROM audit_events WHERE account_id = $1 AND request_id IS NOT NULL ORDER BY id", [organizer])).map(({ action, outcome }) => `${action} ${outcome}`),
    ["sign_in success", "child_add success", "notice_add success", "children_list success", "child_open success", "notice_add failed", "children_list failed"],
    "a second search is not a new look, and the same failure is written once a minute");
  // Without a session, a code request and a wrong code are written with nothing that says who it was.
  assert.deepEqual(await rows("SELECT action, outcome, account_id, subject_id FROM audit_events WHERE action IN ('code_request', 'sign_in_failed') ORDER BY id"),
    [["code_request", "success"], ["code_request", "success"], ["code_request", "success"], ["sign_in_failed", "denied"]]
      .map(([action, outcome]) => ({ action, outcome, account_id: null, subject_id: null })));

  // Whole rows of every table of records, so no column can be forgotten.
  const everything = JSON.stringify(await Promise.all(["audit_events", "technical_records", "usage_events", "usage_daily", "usage_batches"].map((table) => rows(`SELECT * FROM ${table}`))));
  assert.ok(everything.length > 2_000);
  for (const [kind, secret] of Object.entries(secrets)) assert.ok(!everything.toLowerCase().includes(secret.toLowerCase()), `${kind} was found in a record`);
  for (const secret of [...codes.values(), wrong, ...[staff, family].map((cookie) => cookie.split("=")[1]), "example.test", "127.0.0.1", "camp.test"]) assert.ok(!everything.includes(secret), "a code, login, or address was found in a record");

  const show = async (...options) => (await promisify(execFile)(process.execPath, [command, ...options], { env: { ...process.env, LOGS_SCHEMA: schema }, timeout: 20_000 })).stdout;
  assert.match(await show("--request", requestId), /browser error[\s\S]*server error|server error[\s\S]*browser error/);
  assert.match(await show("--errors", "--since", "1h"), /GET \/shivirs\/:shivirId\/children +503/);
  assert.match(await show("--account", "organizer@example.test"), /children_list/);
  assert.match(await show("--usage"), /search_used +shivir +1/);
  assert.match(await show("--check"), /^result[\s\S]*fine/);
  for (const what of ["--slow", "--refused", "--sign-ins", "--audit"]) assert.ok((await show(what)).length > 5);
  await assert.rejects(show("--request", "'; DROP TABLE accounts"));
}));

test("audit entries cannot be changed, and old records leave by themselves", () => withLogs(async ({ call, signIn, save, rows, pool, logs, audit }) => {
  const staff = await signIn("organizer@example.test");
  await save();
  for (const sql of ["UPDATE audit_events SET action = 'x'", "UPDATE audit_events SET account_id = gen_random_uuid()", "UPDATE audit_events SET account_id = NULL, action = 'x'", "DELETE FROM audit_events", "TRUNCATE audit_events"]) {
    await assert.rejects(pool.query(sql), { code: "42501" }, sql);
  }
  const days = (count) => new Date(Date.now() - count * 86_400_000);
  await pool.query("INSERT INTO audit_events (at, action) SELECT $1, 'old' FROM generate_series(1, 2500)", [days(366)]);
  await pool.query("INSERT INTO audit_events (at, action) VALUES ($1, 'kept')", [days(364)]);
  for (const [age, name] of [[91, "old"], [89, "kept"]]) await pool.query("INSERT INTO usage_events (at, event, props, account_id) VALUES ($1, $2, '{}', $3)", [days(age), name, organizer]);
  for (const [age, name] of [[31, "old"], [29, "kept"]]) await pool.query("INSERT INTO technical_records (at, source, kind, fault, route) VALUES ($1, 'server', 'slow', '0123456789abcdef', $2)", [days(age), name]);
  for (const [age, name] of [[731, "old"], [729, "kept"]]) await pool.query("INSERT INTO usage_daily (day, event, props, count) VALUES ($1::timestamptz::date, $2, '{}', 1)", [days(age), name]);
  await pool.query("INSERT INTO usage_batches (id, at) VALUES (gen_random_uuid(), $1)", [days(9)]);
  await Promise.all([audit.removeOld(), logs.removeOld()]);
  assert.deepEqual((await rows("SELECT action FROM audit_events ORDER BY id")).map(({ action }) => action), ["code_request", "sign_in", "kept"]);
  for (const [table, column] of [["usage_events", "event"], ["technical_records", "route"], ["usage_daily", "event"]]) assert.deepEqual((await rows(`SELECT ${column} AS name FROM ${table}`)).map(({ name }) => name), ["kept"], table);
  assert.equal((await rows("SELECT 1 FROM usage_batches")).length, 0);

  // The person leaves. Their usage goes, and what is needed for safety stays without them.
  await pool.query("UPDATE accounts SET birth_date = '1985-01-01' WHERE id = $1", [organizer]);
  await call(staff, "POST", "/app-records", batch(organizer, [event("quiz_started")]), 204);
  await call(staff, "GET", `/shivirs/${randomUUID()}/children`, undefined, 404);
  await save();
  const before = (await rows("SELECT count(*)::int AS n FROM audit_events"))[0].n;
  await call(staff, "POST", "/profile/delete", { confirm: true }, 204);
  await save();
  assert.deepEqual(await rows("SELECT (SELECT count(*)::int FROM usage_events) AS usage, (SELECT count(*)::int FROM audit_events) AS audit, (SELECT count(*)::int FROM audit_events WHERE account_id IS NOT NULL) AS named, (SELECT count(*)::int FROM technical_records WHERE account_id IS NOT NULL) AS faults"),
    [{ usage: 0, audit: before + 1, named: 0, faults: 0 }]);
}));

test("the records move to their own schema on a real database", async (t) => {
  const name = `shivir_logs_check_${randomUUID().slice(0, 8)}`;
  await withDatabase(async (client) => {
    const { rows: [{ allowed }] } = await client.query("SELECT rolcreatedb OR rolsuper AS allowed FROM pg_roles WHERE rolname = current_user");
    if (!allowed) return t.skip("This database user may not create a database.");
    await client.query(`CREATE DATABASE "${name}"`);
    // A database named in the address wins over the "database" option, so the address itself must change.
    const address = process.env.DATABASE_URL ? new URL(process.env.DATABASE_URL) : null;
    if (address) address.pathname = `/${name}`;
    const own = new pg.Client(address ? { connectionString: address.href } : { database: name });
    try {
      await own.connect();
      assert.equal((await own.query("SELECT current_database() AS name")).rows[0].name, name);
      await migrate(own);
      const where = async () => (await own.query("SELECT schemaname || '.' || tablename AS name FROM pg_tables WHERE tablename IN ('usage_events', 'usage_daily', 'usage_batches', 'technical_records', 'audit_events') ORDER BY 1")).rows.map((row) => row.name);
      assert.deepEqual(await where(), ["logs.technical_records", "logs.usage_batches", "logs.usage_daily", "logs.usage_events", "public.audit_events"]);
      const logs = createLogs(own);
      logs.technical({ source: "server", kind: "slow", route: "GET /x" });
      logs.batch(batch(null, [event("quiz_started")]), null);
      await logs.flush();
      assert.deepEqual((await own.query("SELECT (SELECT count(*)::int FROM logs.technical_records) AS faults, (SELECT count(*)::int FROM logs.usage_daily) AS days")).rows, [{ faults: 1, days: 1 }]);
    } finally {
      await own.end();
      await client.query(`DROP DATABASE "${name}"`);
    }
  });
});
