import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { test } from "node:test";
import pg from "pg";
import { buildApp } from "../dist/app.js";
import { createAudit } from "../dist/audit/service.js";
import { createChildAccess } from "../dist/children/access.js";
import { createFeedback, feedbackLimits } from "../dist/feedback/service.js";
import { createLogs } from "../dist/logs/service.js";
import { createLive } from "../dist/modules/live.js";
import { createProfiles } from "../dist/profile/service.js";
import { migrate, seed, withDatabase } from "./operations.mjs";

const origin = "http://127.0.0.1:3000";
const shivirId = "10000000-0000-4000-8000-000000000001";
const organizer = "20000000-0000-4000-8000-000000000001";
const parent = "20000000-0000-4000-8000-000000000002";
const [superAdmin, shivirAdmin, quizAdmin, liveHost, outsider, centralAdmin, libraryAdmin, appShivirAdmin] = Array.from({ length: 8 }, () => randomUUID());
const secret = "Feedbackwordpratikraman";

// Real sign-in is covered by the auth checks. Here the cookie names the account directly.
const auth = { mode: "local", getSession: async (token) => token ? { id: token, displayName: "Test" } : null };
const draft = (changes = {}) => ({
  id: randomUUID(), category: "broken", message: `The page stays empty. ${secret}`, version: "abc123", page: "library", device: "phone", locale: "hi", theme: "dark", requestId: null, ...changes,
});

async function withSchema(run) {
  const schema = `shivir_feedback_${randomUUID().replaceAll("-", "")}`;
  await withDatabase(async (client) => {
    await client.query(`CREATE SCHEMA "${schema}"`);
    try {
      await run(client, schema);
    } finally {
      await client.query(`DROP SCHEMA "${schema}" CASCADE`);
    }
  });
}

const withFeedback = (run) => withSchema(async (client, schema) => {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL || undefined, options: `-c search_path=${schema}` });
  const feedback = createFeedback(pool);
  const logs = createLogs(pool, { schema, version: "test" });
  const audit = createAudit(pool);
  const app = buildApp({ webOrigins: [origin], auth, logs, childAccess: createChildAccess(pool), modules: { audit, live: createLive(pool) }, feedback });
  const rows = async (sql, values) => (await pool.query(sql, values)).rows;
  const call = async (who, method, url, payload, status, from = origin) => {
    const response = await app.inject({ method, url, payload, headers: { origin: from, ...(who && { cookie: `shivir_session=${who}` }) } });
    if (status) assert.equal(response.statusCode, status, `${method} ${url} -> ${response.statusCode} ${response.body.slice(0, 200)}`);
    return { status: response.statusCode, headers: response.headers, body: response.body, data: response.headers["content-type"]?.includes("json") ? response.json() : null };
  };
  try {
    await migrate(client, schema);
    await seed(client, schema);
    await pool.query("INSERT INTO accounts (id, display_name) SELECT id, 'Person ' || n FROM unnest($1::uuid[]) WITH ORDINALITY AS t(id, n)", [[superAdmin, shivirAdmin, quizAdmin, liveHost, outsider, centralAdmin, libraryAdmin, appShivirAdmin]]);
    await pool.query("INSERT INTO platform_super_admins (account_id) VALUES ($1)", [superAdmin]);
    await pool.query("INSERT INTO memberships (shivir_id, account_id, role) VALUES ($1, $2, 'shivir_admin')", [shivirId, shivirAdmin]);
    await pool.query("INSERT INTO platform_quiz_admins (account_id) VALUES ($1), ($2)", [quizAdmin, liveHost]);
    await pool.query("INSERT INTO platform_central_admins (account_id) VALUES ($1)", [centralAdmin]);
    await pool.query("INSERT INTO platform_library_admins (account_id) VALUES ($1)", [libraryAdmin]);
    await run({ call, rows, pool, feedback, logs, audit, schema });
  } finally {
    await app.close();
    await pool.end();
  }
});

test("everyone signed in can write, and only the main admin can read, change, or export", () => withFeedback(async ({ call, rows, logs, audit }) => {
  await call(null, "POST", "/feedback", draft(), 401);
  await call(parent, "POST", "/feedback", draft(), 403, "https://elsewhere.test");
  const others = { parent, organizer, shivirAdmin, quizAdmin, liveHost, outsider, centralAdmin, libraryAdmin, appShivirAdmin };
  for (const who of [superAdmin, ...Object.values(others)]) await call(who, "POST", "/feedback", draft(), 201);

  const all = (await call(superAdmin, "GET", "/admin/feedback", undefined, 200)).data;
  assert.equal(all.messages.length, 10);
  assert.deepEqual([all.total, all.page, all.pageSize, all.screens], [10, 1, 25, ["library"]]);
  assert.deepEqual(all.messages.map(({ at }) => at), all.messages.map(({ at }) => at).toSorted().toReversed(), "newest first");
  assert.deepEqual(Object.keys(all.messages[0]).toSorted(), ["at", "category", "device", "id", "locale", "message", "name", "page", "requestId", "status", "theme", "version"], "no email, phone, or account id");
  const { id } = all.messages[0];

  const readers = [["GET", "/admin/feedback"], ["GET", "/admin/feedback?q=page&category=broken&page=2&pageSize=10"], ["GET", "/admin/feedback/export"], ["POST", `/admin/feedback/${id}/status`, { status: "done" }]];
  for (const [name, who] of Object.entries({ ...others, nobody: null })) {
    for (const [method, url, body] of readers) {
      const answer = await call(who, method, url, body);
      assert.equal(answer.status, who ? 404 : 401, `${name} ${method} ${url}`);
      assert.ok(!answer.body.includes(secret));
    }
    if (who) assert.deepEqual((await call(who, "GET", "/feedback/access", undefined, 200)).data, { canRead: false });
  }
  assert.deepEqual((await call(superAdmin, "GET", "/feedback/access", undefined, 200)).data, { canRead: true });
  assert.deepEqual(await rows("SELECT DISTINCT status FROM feedback"), [{ status: "new" }]);

  await call(superAdmin, "POST", `/admin/feedback/${id}/status`, { status: "done" }, 200);
  await call(superAdmin, "POST", `/admin/feedback/${id}/status`, { status: "gone" }, 400);
  await call(superAdmin, "POST", `/admin/feedback/${randomUUID()}/status`, { status: "seen" }, 404);
  assert.deepEqual((await call(superAdmin, "GET", "/admin/feedback?status=done", undefined, 200)).data.messages.map((message) => message.id), [id]);
  assert.equal((await call(superAdmin, "GET", "/admin/feedback?status=new&category=broken", undefined, 200)).data.messages.length, 9);
  assert.equal((await call(superAdmin, "GET", "/admin/feedback?category=idea", undefined, 200)).data.messages.length, 0);
  await call(superAdmin, "GET", "/admin/feedback?status=all", undefined, 400);

  // Who read and changed messages is written down. What the messages say is in no record.
  await call(superAdmin, "GET", "/admin/feedback/export", undefined, 200);
  await call(parent, "POST", "/feedback", draft({ category: secret }), 400);
  await Promise.all([logs.flush(), audit.flush()]);
  const actions = (await rows("SELECT action FROM audit_events WHERE account_id = $1", [superAdmin])).map(({ action }) => action);
  assert.deepEqual([...new Set(actions)].toSorted(), ["feedback_export", "feedback_list", "feedback_send", "feedback_status"]);
  for (const table of ["audit_events", "technical_records", "usage_events", "usage_daily"]) {
    const found = await rows(`SELECT to_jsonb(t)::text AS text FROM ${table} t`);
    assert.ok(found.every(({ text }) => !text.includes(secret)), table);
  }
}));

test("a person's download has their own messages, and nobody else's", () => withFeedback(async ({ call }) => {
  const requestId = randomUUID();
  await call(parent, "POST", "/feedback", draft({ message: "The first message of a parent" }), 201);
  await call(parent, "POST", "/feedback", draft({ message: "The second message of a parent", category: "idea", requestId }), 201);
  await call(outsider, "POST", "/feedback", draft(), 201);

  await call(null, "GET", "/feedback/mine", undefined, 401);
  const { messages } = (await call(parent, "GET", "/feedback/mine", undefined, 200)).data;
  assert.deepEqual(messages.map(({ at, ...rest }) => rest), [
    { category: "idea", status: "new", message: "The second message of a parent", version: "abc123", page: "library", device: "phone", locale: "hi", theme: "dark", requestId },
    { category: "broken", status: "new", message: "The first message of a parent", version: "abc123", page: "library", device: "phone", locale: "hi", theme: "dark", requestId: null },
  ]);
  assert.ok(messages.every(({ at }) => !Number.isNaN(Date.parse(at))));
  // Someone who may read every message still gets only their own here.
  assert.deepEqual((await call(superAdmin, "GET", "/feedback/mine", undefined, 200)).data, { messages: [] });
}));

test("a message is checked, stored once, and limited to a few an hour", () => withFeedback(async ({ call, rows, pool, logs }) => {
  const send = (body, status, who = parent) => call(who, "POST", "/feedback", body, status);
  const stored = async (who = parent) => (await rows("SELECT message FROM feedback WHERE account_id = $1 ORDER BY at", [who])).map(({ message }) => message);
  // Spread over a few people, because one person may only try ten times a minute.
  const testers = [shivirAdmin, quizAdmin, liveHost];
  for (const [index, wrong] of [
    { message: "too short" }, { message: `   short   ${" ".repeat(20)}` }, { message: "a".repeat(1_001) }, { message: "क़".repeat(501) }, { message: `with a control \u0007 character` },
    { category: "praise" }, { page: "somewhere" }, { device: "watch" }, { locale: "fr" }, { theme: "system" }, { version: "<b>" }, { id: "1" }, { requestId: "no" },
  ].entries()) await send(draft(wrong), 400, testers[index % 3]);
  await send(draft({ message: "a".repeat(20_000) }), 413, outsider);
  assert.deepEqual(await rows("SELECT id FROM feedback"), []);
  // Anything else an app might send along is dropped, never stored.
  await send({ ...draft(), location: "Indore" }, 201, superAdmin);
  assert.ok((await rows("SELECT to_jsonb(f)::text AS text FROM feedback f")).every(({ text }) => !text.includes("Indore")));

  // The answer got lost and the same message comes again, also twice at the same moment.
  const first = draft({ message: "  <b>Not bold</b>\r\n\r\nSecond   line 🙏  " });
  const answers = await Promise.all([send(first), send(first), send(first)]);
  assert.deepEqual(answers.map(({ status }) => status), [201, 201, 201]);
  assert.deepEqual(await stored(), ["<b>Not bold</b> \n \nSecond line 🙏"], "kept as it was written, as plain text");
  // Another person's phone may have made the same number.
  await send(first, 201, outsider);
  assert.equal((await stored(outsider)).length, 1);

  const requestId = randomUUID();
  await send(draft({ message: "क".repeat(1_000), requestId }), 201);
  assert.deepEqual(await rows("SELECT request_id AS id FROM feedback WHERE request_id IS NOT NULL"), [{ id: requestId }]);
  // Four more at once: only three still fit into the hour.
  const rush = await Promise.all(Array.from({ length: 4 }, () => send(draft())));
  assert.deepEqual(rush.map(({ status }) => status).toSorted(), [201, 201, 201, 429]);
  assert.equal((await stored()).length, feedbackLimits.perHour);
  await pool.query("UPDATE feedback SET at = at - interval '61 minutes' WHERE account_id = $1", [parent]);
  await send(draft({ category: "idea" }), 201);

  // Only the first ten in a minute are looked at. This is the limit of the route itself.
  const many = await Promise.all(Array.from({ length: 12 }, () => send(first, undefined, organizer)));
  assert.equal(many.filter(({ status }) => status === 429).length, 2);

  // A failing database repeats the row it could not store. None of it reaches the records.
  await pool.query("ALTER TABLE feedback ADD CONSTRAINT refuse CHECK (category <> 'sound') NOT VALID");
  await send(draft({ category: "sound" }), 503, superAdmin);
  await logs.flush();
  const records = await rows("SELECT to_jsonb(t)::text AS text FROM technical_records t");
  assert.ok(records.some(({ text }) => text.includes("/feedback")));
  assert.ok(records.every(({ text }) => !text.includes(secret)));
}));

test("the main admin can search and filter by text, choices, and days in India", () => withFeedback(async ({ call, pool }) => {
  const requestId = randomUUID();
  await pool.query("UPDATE accounts SET display_name = 'Meera Shah' WHERE id = $1", [outsider]);
  // Half past six in the evening, UTC, is midnight in India.
  await pool.query(`
    INSERT INTO feedback (at, account_id, client_id, category, message, version, page, device, locale, theme, request_id) VALUES
      ('2026-03-01 18:29:59+00', $1, gen_random_uuid(), 'idea', 'Please add a Navkar counter', 'abc123', 'home', 'phone', 'en', 'light', NULL),
      ('2026-03-01 18:30:00+00', $2, gen_random_uuid(), 'broken', 'Audio stops at 50% every time', 'def456', 'library', 'web', 'hi', 'dark', $4),
      ('2026-03-03 06:00:00+00', $3, gen_random_uuid(), 'broken', 'The counter_reset button is missing', 'abc123', 'shivir', 'phone', 'hinglish', 'light', NULL)
  `, [parent, outsider, organizer, requestId]);
  const [counter, audio, button] = ["Please", "Audio", "The"];
  const found = async (query) => {
    const { data } = await call(superAdmin, "GET", `/admin/feedback?${new URLSearchParams(query)}`, undefined, 200);
    assert.equal(data.total, data.messages.length);
    return data.messages.map(({ message }) => message.split(" ")[0]);
  };

  for (const [query, expected] of [
    [{}, [button, audio, counter]], [{ q: "  COUNTER " }, [button, counter]], [{ q: "meera" }, [audio]], [{ q: "def456" }, [audio]], [{ q: requestId }, [audio]],
    [{ q: "%" }, [audio]], [{ q: "counter_" }, [button]], [{ q: "nothing like this" }, []],
    [{ category: "broken" }, [button, audio]], [{ device: "phone" }, [button, counter]], [{ language: "hi" }, [audio]], [{ screen: "library" }, [audio]],
    [{ category: "broken", device: "phone", q: "counter" }, [button]],
    [{ from: "2026-03-02" }, [button, audio]], [{ to: "2026-03-01" }, [counter]], [{ from: "2026-03-02", to: "2026-03-02" }, [audio]],
  ]) assert.deepEqual(await found(query), expected, JSON.stringify(query));

  assert.deepEqual((await call(superAdmin, "GET", "/admin/feedback", undefined, 200)).data.screens.toSorted(), ["home", "library", "shivir"]);
  const file = await call(superAdmin, "GET", "/admin/feedback/export?q=meera&device=web", undefined, 200);
  assert.ok(file.body.includes("Audio stops") && !file.body.includes("Navkar") && !file.body.includes("button is missing"));

  for (const wrong of ["from=2026-02-30", "from=2026-03-02&to=2026-03-01", "device=watch", "language=fr", "screen=nowhere", `q=${"a".repeat(101)}`, "q=%00", "pageSize=30", "page=0", "until=yesterday"]) {
    await call(superAdmin, "GET", `/admin/feedback?${wrong}`, undefined, 400);
  }
  // The tabs only the main admin has can be named too.
  await call(superAdmin, "POST", "/feedback", draft({ page: "feedback" }), 201);
  await call(superAdmin, "POST", "/feedback", draft({ page: "activity" }), 201);
}));

test("the list turns pages, the export is safe in a spreadsheet, and old or orphaned messages go", () => withFeedback(async ({ call, rows, pool, feedback }) => {
  await pool.query(`
    INSERT INTO feedback (at, account_id, client_id, category, message, version, page, device, locale, theme)
    SELECT now() - n * interval '1 day', $1, gen_random_uuid(), 'idea', 'Message number ' || n, 'abc', 'home', 'web', 'en', 'light' FROM generate_series(1, 65) AS n
  `, [parent]);
  const get = async (query) => (await call(superAdmin, "GET", `/admin/feedback?${new URLSearchParams(query)}`, undefined, 200)).data;
  const { until, total } = await get({ pageSize: 10 });
  assert.equal(total, 65);
  // A message that arrives while the pages are turned does not move them.
  await call(organizer, "POST", "/feedback", draft({ message: "Arrived while reading" }), 201);
  const seen = [];
  for (let page = 1; page <= 7; page++) seen.push(...(await get({ pageSize: 10, page, until })).messages.map(({ message }) => message));
  assert.deepEqual(seen, Array.from({ length: 65 }, (_, index) => `Message number ${index + 1}`));
  const fresh = await get({ pageSize: 100 });
  assert.deepEqual([fresh.total, fresh.messages[0].message], [66, "Arrived while reading"]);
  const beyond = await get({ pageSize: 50, page: 99, until });
  assert.deepEqual([beyond.page, beyond.messages.length], [2, 15], "a page past the end shows the last one");

  await pool.query("UPDATE accounts SET display_name = '@SUM(A1)' WHERE id = $1", [outsider]);
  for (const message of ["=HYPERLINK(\"http://x\")", "+1234567890", "-1234567890", "@formula here", "plain, with \"quotes\"\nand a second line"]) await call(outsider, "POST", "/feedback", draft({ message, category: "sound" }), 201);
  const file = await call(superAdmin, "GET", "/admin/feedback/export?category=sound&locale=hi", undefined, 200);
  assert.match(file.headers["content-type"], /text\/csv/);
  assert.match(file.headers["content-disposition"], /attachment/);
  assert.ok(file.body.startsWith("\ufeffतारीख"));
  for (const safe of ["\"'=HYPERLINK(\"\"http://x\"\")\"", ",'+1234567890,", ",'-1234567890,", ",'@formula here,", "'@SUM(A1)", "\"plain, with \"\"quotes\"\"\nand a second line\""]) assert.ok(file.body.includes(safe), safe);
  assert.ok(!/(^|,)"?[=+@-]/m.test(file.body), "no cell starts a formula");
  assert.ok(!file.body.includes("Message number"), "the export follows the filter");

  await pool.query("UPDATE feedback SET at = now() - interval '366 days' WHERE message IN ('Message number 1', 'Message number 2')");
  await pool.query("UPDATE feedback SET at = now() - interval '364 days' WHERE message = 'Message number 3'");
  await feedback.removeOld();
  assert.equal((await rows("SELECT count(*)::int AS n FROM feedback WHERE account_id = $1", [parent]))[0].n, 63);

  assert.equal(await createProfiles(pool).remove(outsider), true);
  assert.equal((await rows("SELECT count(*)::int AS n FROM feedback WHERE account_id = $1", [outsider]))[0].n, 0);
}));

test("the table can be added before the migrations of the same days, and taken back", () => withSchema(async (client, schema) => {
  const folder = new URL("./migrations/", import.meta.url);
  const earlier = (await readdir(folder)).filter((name) => name < "17999");
  await migrate(client, schema, earlier.length);
  const [up, down] = (await readFile(new URL("1799960000000_feedback.sql", folder), "utf8")).split("-- Down Migration");
  await client.query(`SET search_path TO "${schema}"`);
  await client.query(up);
  await client.query("SELECT client_id FROM feedback LIMIT 0");
  await client.query(down);
  // The others and this one again, in their usual order.
  await migrate(client, schema);
  await client.query(`SELECT client_id FROM "${schema}".feedback LIMIT 0`);
}));
