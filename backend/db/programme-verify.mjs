import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import pg from "pg";
import { buildApp } from "../dist/app.js";
import { createAttendance } from "../dist/attendance/service.js";
import { auditActions, createAudit } from "../dist/audit/service.js";
import { createChildAccess } from "../dist/children/access.js";
import { createRosterExport, maxExportDays } from "../dist/daily-roster/export.js";
import { createLive } from "../dist/modules/live.js";
import { createProgramme, programmeLimits } from "../dist/programme/service.js";
import { createTap } from "../dist/tap/service.js";
import { migrate, seed, withDatabase } from "./operations.mjs";

const origin = "http://127.0.0.1:3000";
const shivirId = "10000000-0000-4000-8000-000000000001";
const otherShivirId = "10000000-0000-4000-8000-000000000002";
const organizer = "20000000-0000-4000-8000-000000000001";
const parent = "20000000-0000-4000-8000-000000000002";
const childId = "30000000-0000-4000-8000-000000000001";
const [superAdmin, shivirAdmin, quizAdmin, liveHost, phoneParent, outsider] = Array.from({ length: 6 }, () => randomUUID());
const everyone = { superAdmin, shivirAdmin, organizer, quizAdmin, liveHost, parent, phoneParent, outsider };

// Real sign-in is covered by the auth checks. Here the cookie names the account directly.
const auth = { mode: "local", getSession: async (token) => token ? { id: token, displayName: "Test" } : null };
const dayFrom = (days) => new Date(Date.now() + 5.5 * 3_600_000 + days * 86_400_000).toISOString().slice(0, 10);
const [today, tomorrow] = [dayFrom(0), dayFrom(1)];
const item = (changes = {}) => ({ date: today, startsAt: "16:00", endsAt: null, title: "Pravachan", note: "", ...changes });

async function withProgramme(run) {
  const schema = `shivir_programme_${randomUUID().replaceAll("-", "")}`;
  await withDatabase(async (client) => {
    await client.query(`CREATE SCHEMA "${schema}"`);
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL || undefined, options: `-c search_path=${schema}` });
    const errors = [];
    const audit = createAudit(pool, (error) => errors.push(error));
    const app = buildApp({
      webOrigins: [origin], auth, childAccess: createChildAccess(pool), attendance: createAttendance(pool), tap: createTap(pool),
      programme: createProgramme(pool), rosterExport: createRosterExport(pool), modules: { audit, live: createLive(pool) },
    });
    const routes = [];
    app.addHook("onRoute", ({ method, url }) => { for (const name of [method].flat()) if (!["GET", "HEAD", "OPTIONS"].includes(name)) routes.push(`${name} ${url}`); });
    try {
      await migrate(client, schema);
      await seed(client, schema);
      await client.query("SELECT set_config('search_path', $1, false)", [schema]);
      await client.query("INSERT INTO accounts (id, display_name) SELECT id, 'Person ' || n FROM unnest($1::uuid[]) WITH ORDINALITY AS t(id, n)",
        [[superAdmin, shivirAdmin, quizAdmin, liveHost, phoneParent, outsider]]);
      await client.query("INSERT INTO platform_super_admins (account_id) VALUES ($1)", [superAdmin]);
      await client.query("INSERT INTO memberships (shivir_id, account_id, role) VALUES ($1, $2, 'shivir_admin')", [shivirId, shivirAdmin]);
      await client.query("INSERT INTO platform_quiz_admins (account_id) VALUES ($1), ($2)", [quizAdmin, liveHost]);
      await client.query("INSERT INTO auth_phone_identities (phone, account_id) VALUES ('+919800004321', $1)", [phoneParent]);
      await client.query("INSERT INTO child_parent_phone_access (shivir_id, child_id, phone, recorded_by, parent_account_id) VALUES ($1, $2, '+919800004321', $3, $4)", [shivirId, childId, organizer, phoneParent]);

      const call = async (who, method, url, payload, status) => {
        const response = await app.inject({ method, url, payload, headers: { origin, ...(who && { cookie: `shivir_session=${who}` }) } });
        if (status) assert.equal(response.statusCode, status, `${method} ${url} -> ${response.statusCode} ${response.body.slice(0, 200)}`);
        const json = response.headers["content-type"]?.includes("json");
        return { status: response.statusCode, headers: response.headers, body: response.body, data: json ? response.json() : null };
      };
      await run({ app, call, client, audit, routes });
      assert.deepEqual(errors, []);
    } finally {
      await app.close();
      await pool.end();
      await client.query(`DROP SCHEMA "${schema}" CASCADE`);
    }
  });
}

test("the programme is read by the whole Shivir and changed only by its admins", () => withProgramme(async ({ call, client, audit, routes }) => {
  const path = `/shivirs/${shivirId}/programme`;
  await call(null, "GET", "/programme", undefined, 401);
  for (const [name, who] of Object.entries(everyone)) {
    const { status } = await call(who, "POST", path, item({ title: `From ${name}` }));
    assert.equal(status, ["superAdmin", "shivirAdmin", "organizer"].includes(name) ? 201 : 404, name);
  }
  await client.query("DELETE FROM programme_items");
  for (const who of [shivirAdmin, organizer]) await call(who, "POST", `/shivirs/${otherShivirId}/programme`, item(), 404);
  await call(superAdmin, "POST", `/shivirs/${otherShivirId}/programme`, item({ title: "Other camp" }), 201);

  const { data: { id } } = await call(shivirAdmin, "POST", path, item({ title: "  प्रवचन \n सभा ", note: " Main  hall ", endsAt: "17:15" }), 201);
  await call(shivirAdmin, "POST", path, item({ startsAt: "06:30", title: "Navkarsi" }), 201);
  await call(shivirAdmin, "POST", path, item({ date: tomorrow, title: "Bhakti" }), 201);
  for (const [name, who] of Object.entries(everyone)) {
    const { data } = await call(who, "GET", "/programme", undefined, 200);
    const own = data.shivirs.find((shivir) => shivir.id === shivirId);
    const other = data.shivirs.find((shivir) => shivir.id === otherShivirId);
    assert.equal(data.today, today);
    // Quiz admins belong to the whole app, not to a Shivir.
    const outside = ["quizAdmin", "liveHost", "outsider"].includes(name);
    assert.equal(Boolean(own), !outside, name);
    assert.equal(Boolean(other), name === "superAdmin", name);
    const day = await call(who, "GET", `${path}/${tomorrow}`);
    assert.equal(day.status, outside ? 404 : 200, name);
    if (!own) continue;
    assert.deepEqual([own.member, own.canEdit], [name !== "superAdmin", ["superAdmin", "shivirAdmin", "organizer"].includes(name)], name);
    assert.deepEqual(own.days, [today, tomorrow]);
    assert.deepEqual(own.items.map(({ startsAt, endsAt, title, note }) => [startsAt, endsAt, title, note]), [["06:30", null, "Navkarsi", ""], ["16:00", "17:15", "प्रवचन सभा", "Main hall"]]);
    assert.deepEqual(Object.keys(own.items[0]).sort(), ["date", "endsAt", "id", "note", "startsAt", "title"], "nothing about who wrote it");
    assert.deepEqual(day.data.items.map(({ title }) => title), ["Bhakti"]);
  }

  for (const wrong of [
    { title: " " }, { title: "a".repeat(121) }, { title: "a\u0007b" }, { note: "a".repeat(301) }, { startsAt: "24:00" }, { startsAt: "9:00" }, { endsAt: "16:00" }, { endsAt: "15:59" },
    { date: "2026-02-30" }, { date: "0026-12-27" }, { date: dayFrom(500) }, { title: undefined },
  ]) {
    await call(shivirAdmin, "POST", path, item(wrong), 400);
    await call(shivirAdmin, "PATCH", `/programme/${id}`, item(wrong), 400);
  }
  assert.equal((await call(shivirAdmin, "POST", path, item({ startsAt: "06:30", title: "Navkarsi" }), 409)).data.error, "exists");
  assert.equal((await call(shivirAdmin, "PATCH", `/programme/${id}`, item({ startsAt: "06:30", title: "Navkarsi" }), 409)).data.error, "exists");

  for (const who of [quizAdmin, parent, outsider]) {
    await call(who, "PATCH", `/programme/${id}`, item(), 404);
    await call(who, "POST", `/programme/${id}/remove`, undefined, 404);
    await call(who, "POST", `${path}/${today}/copy`, { to: tomorrow }, 404);
  }
  await call(shivirAdmin, "PATCH", `/programme/${randomUUID()}`, item(), 404);
  await call(shivirAdmin, "PATCH", `/programme/${id}`, item({ startsAt: "17:00", title: "Pravachan" }), 204);

  await call(shivirAdmin, "POST", `${path}/${today}/copy`, { to: today }, 400);
  await call(shivirAdmin, "POST", `${path}/${dayFrom(9)}/copy`, { to: tomorrow }, 404);
  assert.deepEqual((await call(shivirAdmin, "POST", `${path}/${today}/copy`, { to: tomorrow }, 200)).data, { copied: 2 });
  assert.deepEqual((await call(shivirAdmin, "POST", `${path}/${today}/copy`, { to: tomorrow }, 200)).data, { copied: 0 });
  assert.deepEqual((await call(parent, "GET", `${path}/${tomorrow}`, undefined, 200)).data.items.map(({ title }) => title), ["Navkarsi", "Bhakti", "Pravachan"]);

  await call(shivirAdmin, "POST", `/programme/${id}/remove`, undefined, 204);
  await call(shivirAdmin, "POST", `/programme/${id}/remove`, undefined, 404);

  await audit.flush();
  const { rows } = await client.query("SELECT action, shivir_id FROM audit_events WHERE account_id = $1 AND outcome = 'success' ORDER BY id", [shivirAdmin]);
  assert.deepEqual([...new Set(rows.map(({ action }) => action))], ["programme_add", "programme_edit", "programme_copy", "programme_remove"]);
  assert.ok(rows.every((row) => row.shivir_id === shivirId), "a deleted item keeps its Shivir");
  assert.deepEqual(routes.filter((route) => route.includes("programme") && !(route in auditActions)), []);

  await client.query("UPDATE shivirs SET archived_at = now() WHERE id = $1", [shivirId]);
  const { rows: [left] } = await client.query("SELECT id FROM programme_items WHERE shivir_id = $1 LIMIT 1", [shivirId]);
  for (const who of [shivirAdmin, superAdmin]) {
    await call(who, "POST", path, item(), 404);
    await call(who, "POST", `/programme/${left.id}/remove`, undefined, 404);
    await call(who, "GET", `${path}/${today}`, undefined, 404);
  }
  assert.deepEqual((await call(parent, "GET", "/programme", undefined, 200)).data.shivirs, []);
}));

test("programme limits hold, also for two people at once", () => withProgramme(async ({ call, client }) => {
  const path = `/shivirs/${shivirId}/programme`;
  await client.query(`INSERT INTO programme_items (shivir_id, event_date, starts_at, title)
    SELECT $1, $2, time '05:00' + n * interval '10 minutes', 'Item ' || n FROM generate_series(1, $3::int) n`, [shivirId, today, programmeLimits.itemsPerDay - 1]);
  const both = await Promise.all([shivirAdmin, superAdmin].map((who, n) => call(who, "POST", path, item({ title: `Last ${n}` }))));
  assert.deepEqual(both.map(({ status }) => status).sort(), [201, 409]);
  assert.equal((await call(shivirAdmin, "POST", path, item({ title: "One more" }), 409)).data.error, "day_full");
  await call(shivirAdmin, "POST", path, item({ date: tomorrow }), 201);
  assert.equal((await call(shivirAdmin, "POST", `${path}/${today}/copy`, { to: tomorrow }, 409)).data.error, "day_full");
  assert.equal((await call(parent, "GET", `${path}/${tomorrow}`, undefined, 200)).data.items.length, 1, "a refused copy adds nothing");
  await client.query("INSERT INTO programme_items (shivir_id, event_date, starts_at, title) SELECT $1, $2::date + n, '09:00', 'Day' FROM generate_series(2, $3::int) n",
    [shivirId, today, programmeLimits.days - 1]);
  assert.equal((await call(shivirAdmin, "POST", path, item({ date: dayFrom(200) }), 409)).data.error, "too_many_days");
  await call(shivirAdmin, "POST", path, item({ date: tomorrow, title: "Second" }), 201);
}));

test("attendance and Tap download: only for those who manage the Shivir, safe in a spreadsheet, and logged", () => withProgramme(async ({ call, client, audit }) => {
  const url = (from, to, more = "", id = shivirId) => `/shivirs/${id}/roster-export?from=${from}&to=${to}${more}`;
  assert.equal((await call(organizer, "GET", url("2026-12-01", "2026-12-05"), undefined, 409)).data.error, "no_records");
  const { rows: twins } = await client.query(`INSERT INTO children (shivir_id, display_name) VALUES
    ($1, '=HYPERLINK("http://x.invalid","a")'), ($1, 'ऋद्धि जैन'), ($1, 'ऋद्धि  जैन') RETURNING id`, [shivirId]);
  const [formula, one] = twins.map(({ id }) => id);
  const mark = (id, status) => ({ childId: id, status, expectedRevision: 0 });
  await call(organizer, "PATCH", `/shivirs/${shivirId}/attendance/2026-12-02`, { marks: [mark(childId, "present"), mark(one, "absent"), mark(formula, "present")] }, 200);
  await call(organizer, "PATCH", `/shivirs/${shivirId}/tap/2026-12-04`, { marks: [mark(one, "ayambil")] }, 200);
  await call(organizer, "PATCH", `/shivirs/${shivirId}/attendance/2026-12-09`, { marks: [mark(childId, "absent")] }, 200);
  // A mark that was cleared again is no record.
  await call(organizer, "PATCH", `/shivirs/${shivirId}/attendance/2026-12-03`, { marks: [mark(childId, "present")] }, 200);
  await call(organizer, "PATCH", `/shivirs/${shivirId}/attendance/2026-12-03`, { marks: [{ ...mark(childId, null), expectedRevision: 1 }] }, 200);

  for (const [name, who] of Object.entries(everyone)) {
    assert.equal((await call(who, "GET", url("2026-12-01", "2026-12-05"))).status, ["superAdmin", "shivirAdmin", "organizer"].includes(name) ? 200 : 404, name);
  }
  await call(null, "GET", url("2026-12-01", "2026-12-05"), undefined, 401);
  await call(organizer, "GET", url("2026-12-01", "2026-12-05", "", otherShivirId), undefined, 404);
  for (const wrong of [url("2026-12-05", "2026-12-01"), url("2026-12-01", "2027-01-01"), url("2026-02-30", "2026-03-01"), url("2026-12-01", "x"), url("2026-12-01", "2026-12-05", "&locale=fr"), `/shivirs/${shivirId}/roster-export`]) {
    // Checked before the roles are, and counted against another person's limit.
    await call(parent, "GET", wrong, undefined, 400);
  }
  assert.equal(maxExportDays, 31);

  const { body, headers } = await call(organizer, "GET", url("2026-12-01", "2026-12-31"), undefined, 200);
  assert.match(headers["content-type"], /^text\/csv; charset=utf-8/);
  assert.match(headers["content-disposition"], /^attachment/);
  assert.equal(headers["cache-control"], "no-store");
  assert.ok(body.startsWith("\ufeffDate,Name,Same name,Attendance,Daily Tap\r\n"));
  const lines = body.trim().split("\r\n").slice(1);
  assert.equal(lines.length, 3 * 4, "every child for each day that has a record");
  assert.ok(!/[0-9a-f]{8}-[0-9a-f]{4}-/.test(body), "no internal ids");
  assert.ok(!body.includes("+9198"), "no whole phone number");
  assert.ok(lines.includes(`2026-12-02,"'=HYPERLINK(""http://x.invalid"",""a"")",,Present,No Tap recorded`), body);
  assert.ok(lines.includes("2026-12-02,Sample Child One,,Present,No Tap recorded"));
  assert.equal(lines.filter((line) => line.includes("of 2 with this name")).length, 6);
  assert.ok(lines.some((line) => line.startsWith("2026-12-04,ऋद्धि जैन,") && line.endsWith("Not marked,Ayambil")));

  const hindi = await call(organizer, "GET", url("2026-12-04", "2026-12-04", "&locale=hi"), undefined, 200);
  assert.ok(hindi.body.startsWith("\ufeffतारीख,नाम,"));
  assert.ok(hindi.body.includes("दर्ज नहीं,आयंबिल"));

  await audit.flush();
  const { rows } = await client.query("SELECT account_id, shivir_id FROM audit_events WHERE action = 'roster_export' AND outcome = 'success' ORDER BY id");
  assert.deepEqual(rows, [superAdmin, shivirAdmin, organizer, organizer, organizer].map((account_id) => ({ account_id, shivir_id: shivirId })));
  let last = 200;
  for (let n = 0; n < 12 && last !== 429; n++) last = (await call(organizer, "GET", url("2026-12-04", "2026-12-04"))).status;
  assert.equal(last, 429);
}));
