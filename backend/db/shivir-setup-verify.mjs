import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { runner } from "node-pg-migrate";
import pg from "pg";
import { buildApp } from "../dist/app.js";
import { createAttendance } from "../dist/attendance/service.js";
import { auditActions, createAudit } from "../dist/audit/service.js";
import { createChildAccess } from "../dist/children/access.js";
import { createRosterExport } from "../dist/daily-roster/export.js";
import { createLive } from "../dist/modules/live.js";
import { createNotices } from "../dist/modules/notices.js";
import { createReminders } from "../dist/modules/reminders.js";
import { createParentLinks } from "../dist/parent-links/service.js";
import { createShivirSetup, setupLimits } from "../dist/shivir-setup/service.js";
import { createTap } from "../dist/tap/service.js";
import { migrate, seed, withDatabase } from "./operations.mjs";

const origin = "http://127.0.0.1:3000";
const shivirId = "10000000-0000-4000-8000-000000000001";
const otherShivirId = "10000000-0000-4000-8000-000000000002";
const organizer = "20000000-0000-4000-8000-000000000001";
const parent = "20000000-0000-4000-8000-000000000002";
const childId = "30000000-0000-4000-8000-000000000001";
const outsideChild = "30000000-0000-4000-8000-000000000002";
const [superAdmin, shivirAdmin, quizAdmin, phoneParent, otherParent, outsider] = Array.from({ length: 6 }, () => randomUUID());
const everyone = { superAdmin, shivirAdmin, organizer, quizAdmin, parent, phoneParent, otherParent, outsider };
const base = `/shivirs/${shivirId}`;

// Real sign-in is covered by the auth checks. Here the cookie names the account directly.
const auth = { mode: "local", getSession: async (token) => token ? { id: token, displayName: "Test" } : null };
const dayFrom = (days) => new Date(Date.now() + 5.5 * 3_600_000 + days * 86_400_000).toISOString().slice(0, 10);
const [today, yesterday] = [dayFrom(0), dayFrom(-1)];
const mark = (id, status, expectedRevision = 0) => ({ childId: id, status, expectedRevision });

async function withSetup(run) {
  const schema = `shivir_setup_${randomUUID().replaceAll("-", "")}`;
  await withDatabase(async (client) => {
    await client.query(`CREATE SCHEMA "${schema}"`);
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL || undefined, options: `-c search_path=${schema}` });
    const errors = [], pushes = [];
    const audit = createAudit(pool, (error) => errors.push(error));
    const reminders = createReminders(pool, "test-key", async ({ endpoint }, payload) => { pushes.push({ endpoint, ...JSON.parse(payload) }); });
    const app = buildApp({
      webOrigins: [origin], auth, childAccess: createChildAccess(pool), attendance: createAttendance(pool), tap: createTap(pool),
      parentLinks: createParentLinks(pool), rosterExport: createRosterExport(pool), setup: createShivirSetup(pool),
      modules: { audit, live: createLive(pool), notices: createNotices(pool), reminders },
    });
    const routes = [];
    app.addHook("onRoute", ({ method, url }) => { for (const name of [method].flat()) if (!["GET", "HEAD", "OPTIONS"].includes(name)) routes.push(`${name} ${url}`); });
    try {
      await migrate(client, schema);
      await seed(client, schema);
      await client.query("SELECT set_config('search_path', $1, false)", [schema]);
      await client.query("INSERT INTO accounts (id, display_name) SELECT id, 'Person ' || n FROM unnest($1::uuid[]) WITH ORDINALITY AS t(id, n)",
        [[superAdmin, shivirAdmin, quizAdmin, phoneParent, otherParent, outsider]]);
      await client.query("INSERT INTO platform_super_admins (account_id) VALUES ($1)", [superAdmin]);
      await client.query("INSERT INTO memberships (shivir_id, account_id, role) VALUES ($1, $2, 'shivir_admin')", [shivirId, shivirAdmin]);
      await client.query("INSERT INTO platform_quiz_admins (account_id) VALUES ($1)", [quizAdmin]);
      const { rows: [{ id: second }] } = await client.query("INSERT INTO children (shivir_id, display_name) VALUES ($1, 'Second Child') RETURNING id", [shivirId]);
      await client.query("INSERT INTO auth_phone_identities (phone, account_id) VALUES ('+919800004321', $1), ('+919800004322', $2)", [phoneParent, otherParent]);
      await client.query(`INSERT INTO child_parent_phone_access (shivir_id, child_id, phone, recorded_by, parent_account_id)
        VALUES ($1, $2, '+919800004321', $3, $4), ($1, $5, '+919800004322', $3, $6)`, [shivirId, childId, organizer, phoneParent, second, otherParent]);

      const call = async (who, method, url, payload, status) => {
        const response = await app.inject({ method, url, payload, headers: { origin, ...(who && { cookie: `shivir_session=${who}` }) } });
        if (status) assert.equal(response.statusCode, status, `${method} ${url} -> ${response.statusCode} ${response.body.slice(0, 200)}`);
        const json = response.headers["content-type"]?.includes("json");
        return { status: response.statusCode, body: response.body, data: json ? response.json() : null };
      };
      await run({ call, client, audit, routes, reminders, pushes, second, schema });
      assert.deepEqual(errors, []);
    } finally {
      await app.close();
      await pool.end();
      await client.query(`DROP SCHEMA "${schema}" CASCADE`);
    }
  });
}

test("groups: admins make and fill them, and removing one keeps every child and record", () => withSetup(async ({ call, client, audit, routes, second }) => {
  const names = async (url, who = organizer) => (await call(who, "GET", url, undefined, 200)).data.children.map(({ displayName }) => displayName).sort();
  await call(null, "GET", `${base}/setup`, undefined, 401);
  for (const [name, who] of Object.entries(everyone)) {
    const allowed = ["superAdmin", "shivirAdmin", "organizer"].includes(name);
    assert.equal((await call(who, "GET", `${base}/setup`)).status, allowed ? 200 : 404, name);
    assert.equal((await call(who, "POST", `${base}/groups`, { name: `By ${name}` })).status, allowed ? 201 : 404, name);
    assert.equal((await call(who, "POST", `${base}/child-groups`, { groupId: null, childIds: [childId] })).status, allowed ? 204 : 404, name);
    assert.equal((await call(who, "POST", `${base}/absence-notices`, { on: false })).status, allowed ? 204 : 404, name);
  }
  await call(shivirAdmin, "GET", `/shivirs/${otherShivirId}/setup`, undefined, 404);
  await call(shivirAdmin, "POST", `/shivirs/${otherShivirId}/groups`, { name: "Bal" }, 404);
  await client.query("DELETE FROM child_groups");

  // Without groups nothing about them appears.
  assert.deepEqual((await call(organizer, "GET", `${base}/attendance/${today}`, undefined, 200)).data.groups, []);
  assert.deepEqual((await call(organizer, "GET", `${base}/children`, undefined, 200)).data.groups, []);

  const { data: { id: bal } } = await call(shivirAdmin, "POST", `${base}/groups`, { name: "  Bal \n samuh " }, 201);
  const { data: { id: kishor } } = await call(shivirAdmin, "POST", `${base}/groups`, { name: "किशोर" }, 201);
  const { data: { id: foreign } } = await call(superAdmin, "POST", `/shivirs/${otherShivirId}/groups`, { name: "Bal samuh" }, 201);
  assert.equal((await call(shivirAdmin, "POST", `${base}/groups`, { name: "bal SAMUH" }, 409)).data.error, "exists");
  for (const wrong of [{ name: " " }, { name: "a".repeat(41) }, { name: "a\u0007b" }, {}]) {
    await call(shivirAdmin, "POST", `${base}/groups`, wrong, 400);
    await call(shivirAdmin, "PATCH", `${base}/groups/${bal}`, wrong, 400);
  }
  await call(shivirAdmin, "PATCH", `${base}/groups/${bal}`, { name: "Bal" }, 204);
  assert.equal((await call(shivirAdmin, "PATCH", `${base}/groups/${bal}`, { name: "किशोर" }, 409)).data.error, "exists");
  await call(quizAdmin, "PATCH", `${base}/groups/${bal}`, { name: "Mine" }, 404);
  await call(quizAdmin, "POST", `${base}/groups/${bal}/remove`, undefined, 404);
  await call(shivirAdmin, "PATCH", `${base}/groups/${foreign}`, { name: "Mine" }, 404);
  await call(shivirAdmin, "POST", `${base}/groups/${foreign}/remove`, undefined, 404);

  // All children of one request or none, and never across Shivirs.
  await call(organizer, "POST", `${base}/child-groups`, { groupId: bal, childIds: [childId, outsideChild] }, 404);
  await call(organizer, "POST", `${base}/child-groups`, { groupId: foreign, childIds: [childId] }, 404);
  await call(organizer, "POST", `${base}/child-groups`, { groupId: bal, childIds: [] }, 400);
  await call(organizer, "POST", `${base}/child-groups`, { groupId: "none", childIds: [childId] }, 400);
  await call(organizer, "POST", `${base}/child-groups`, { groupId: "", childIds: [childId] }, 400);
  assert.deepEqual((await client.query("SELECT 1 FROM children WHERE group_id IS NOT NULL")).rows, []);
  await call(organizer, "POST", `${base}/child-groups`, { groupId: bal, childIds: [childId, second.toUpperCase()] }, 204);
  await call(organizer, "POST", `${base}/child-groups`, { groupId: kishor, childIds: [second] }, 204);
  await client.query("INSERT INTO children (shivir_id, display_name) VALUES ($1, 'Second Child')", [shivirId]);

  for (const path of [`${base}/children`, `${base}/attendance/${today}`, `${base}/tap/${today}`]) {
    assert.deepEqual((await call(organizer, "GET", path, undefined, 200)).data.groups, [{ id: bal, name: "Bal" }, { id: kishor, name: "किशोर" }], path);
    assert.equal((await names(path)).length, 3);
    assert.deepEqual(await names(`${path}?group=${bal}`), ["Sample Child One"], path);
    assert.deepEqual(await names(`${path}?group=${kishor}`), ["Second Child"], path);
    assert.deepEqual(await names(`${path}?group=none`), ["Second Child"], path);
    assert.deepEqual(await names(`${path}?group=${randomUUID()}`), [], path);
    for (const wrong of ["", "all", `${bal}x`, `none${bal}`]) await call(organizer, "GET", `${path}?group=${wrong}`, undefined, 400);
    await call(superAdmin, "GET", `${path}?group=${bal}`, undefined, 200);
    await call(quizAdmin, "GET", `${path}?group=${bal}`, undefined, 404);
  }
  const [{ sameName }] = (await call(organizer, "GET", `${base}/attendance/${today}?group=${kishor}`, undefined, 200)).data.children;
  assert.equal(sameName.total, 2, "two children with one name stay numbered inside a group");
  assert.equal((await call(organizer, "GET", `${base}/children?group=${bal}`, undefined, 200)).data.children[0].groupId, bal);
  assert.deepEqual((await call(shivirAdmin, "GET", `${base}/setup`, undefined, 200)).data.groups, [{ id: bal, name: "Bal", children: 1 }, { id: kishor, name: "किशोर", children: 1 }]);

  await call(organizer, "PATCH", `${base}/attendance/${today}`, { marks: [mark(childId, "present"), mark(second, "absent")] }, 200);
  const file = async (locale) => (await call(organizer, "GET", `${base}/roster-export?from=${today}&to=${today}&locale=${locale}`, undefined, 200)).body;
  assert.ok((await file("en")).startsWith("\ufeffDate,Name,Same name,Group,Attendance,Daily Tap\r\n"));
  assert.ok((await file("en")).includes(`${today},Sample Child One,,Bal,Present,`));
  assert.ok((await file("hi")).includes(",समूह,") && (await file("hi")).includes(",किशोर,"));

  await call(shivirAdmin, "POST", `${base}/groups/${bal}/remove`, undefined, 204);
  await call(shivirAdmin, "POST", `${base}/groups/${bal}/remove`, undefined, 404);
  assert.equal((await names(`${base}/children`)).length, 3);
  const { children } = (await call(organizer, "GET", `${base}/attendance/${today}`, undefined, 200)).data;
  assert.equal(children.find((child) => child.childId === childId).status, "present");
  await call(shivirAdmin, "POST", `${base}/groups/${kishor}/remove`, undefined, 204);
  assert.ok((await file("en")).startsWith("\ufeffDate,Name,Same name,Attendance,Daily Tap\r\n"), "no groups, no column");

  await client.query("INSERT INTO child_groups (shivir_id, name) SELECT $1, 'Group ' || n FROM generate_series(1, $2::int) n", [shivirId, setupLimits.groups - 1]);
  const both = await Promise.all([shivirAdmin, superAdmin].map((who, n) => call(who, "POST", `${base}/groups`, { name: `Last ${n}` })));
  assert.deepEqual(both.map(({ status }) => status).sort(), [201, 409], "the limit holds for two people at once");
  assert.equal((await call(shivirAdmin, "POST", `${base}/groups`, { name: "More" }, 409)).data.error, "too_many");

  await audit.flush();
  const { rows } = await client.query("SELECT DISTINCT action FROM audit_events WHERE account_id = ANY($1) AND action LIKE 'group%' ORDER BY action", [[shivirAdmin, organizer]]);
  assert.deepEqual(rows.map(({ action }) => action), ["group_add", "group_assign", "group_edit", "group_remove"]);
  assert.deepEqual(routes.filter((route) => /groups|tap-types|absence/.test(route) && !(route in auditActions)), []);

  await client.query("UPDATE shivirs SET archived_at = now() WHERE id = $1", [shivirId]);
  await call(superAdmin, "GET", `${base}/setup`, undefined, 404);
  await call(shivirAdmin, "POST", `${base}/groups`, { name: "Late" }, 404);
  await call(organizer, "POST", `${base}/child-groups`, { groupId: null, childIds: [childId] }, 404);
  await client.query("DELETE FROM shivirs WHERE id = $1", [otherShivirId]);
  assert.equal((await client.query("SELECT 1 FROM child_groups WHERE id = $1", [foreign])).rowCount, 0);
}));

test("own Tap entries: chosen only in their Shivir, hidden without touching records, never deleted once used", () => withSetup(async ({ call, client, audit, second, schema }) => {
  const types = `${base}/tap-types`, day = `${base}/tap/${today}`;
  const draft = (changes = {}) => ({ nameEn: "Navkarsi", nameHi: "नवकारसी", position: null, ...changes });
  for (const [name, who] of Object.entries(everyone)) {
    const allowed = ["superAdmin", "shivirAdmin", "organizer"].includes(name);
    assert.equal((await call(who, "POST", types, draft({ nameEn: `By ${name}` }))).status, allowed ? 201 : 404, name);
    assert.equal((await call(who, "POST", `${types}/upvas/hidden`, { hidden: false })).status, allowed ? 204 : 404, name);
  }
  await client.query("DELETE FROM tap_types WHERE shivir_id IS NOT NULL");

  const { data: { code: later } } = await call(shivirAdmin, "POST", types, draft({ nameEn: " Biyasana ", nameHi: "बियासन" }), 201);
  const { data: { code } } = await call(shivirAdmin, "POST", types, draft({ position: 2 }), 201);
  const { data: { code: foreign } } = await call(superAdmin, "POST", `/shivirs/${otherShivirId}/tap-types`, draft(), 201);
  for (const wrong of [{ nameEn: " " }, { nameHi: "" }, { nameEn: "a".repeat(41) }, { position: 0 }, { position: 100 }, { position: 1.5 }, { nameHi: undefined }]) {
    await call(shivirAdmin, "POST", types, draft(wrong), 400);
    await call(shivirAdmin, "PATCH", `${types}/${code}`, draft(wrong), 400);
  }
  for (const nameEn of ["navkarsi", "UPVAS", "Ekasan", "ekasana"]) assert.equal((await call(shivirAdmin, "POST", types, draft({ nameEn }), 409)).data.error, "exists", nameEn);

  const catalog = async () => (await call(organizer, "GET", day, undefined, 200)).data.catalog;
  assert.deepEqual((await catalog()).map((type) => type.code), ["ekasana", "ayambil", "upvas", code, later]);
  assert.equal((await catalog())[0].labels.hinglish, "Ekasan");
  assert.deepEqual((await catalog())[3], { code, labels: { en: "Navkarsi", hi: "नवकारसी", hinglish: "Navkarsi" }, hidden: false });

  assert.equal((await call(organizer, "PATCH", day, { marks: [mark(childId, foreign)] }, 400)).data.error, "invalid_tap");
  await call(shivirAdmin, "PATCH", `${types}/${foreign}`, draft({ nameEn: "Mine" }), 404);
  await call(shivirAdmin, "POST", `${types}/${foreign}/hidden`, { hidden: true }, 404);
  await call(shivirAdmin, "POST", `${types}/${foreign}/remove`, undefined, 404);
  await call(shivirAdmin, "PATCH", `${types}/upvas`, draft({ nameEn: "Mine" }), 404);
  await call(shivirAdmin, "POST", `${types}/upvas/remove`, undefined, 404);

  await call(shivirAdmin, "PATCH", `${types}/${code}`, draft({ nameEn: "Navakarsi", position: 2 }), 204);
  await call(organizer, "PATCH", day, { marks: [mark(childId, code), mark(second, "upvas")] }, 200);
  assert.equal((await call(shivirAdmin, "PATCH", `${types}/${code}`, draft({ position: 2 }), 409)).data.error, "in_use", "a used name is fixed");
  await call(shivirAdmin, "PATCH", `${types}/${code}`, draft({ nameEn: "Navakarsi", position: 1 }), 204);
  assert.equal((await call(shivirAdmin, "POST", `${types}/${code}/remove`, undefined, 409)).data.error, "in_use");

  // Hidden: records stay and can be saved again as they are, but nobody can choose it.
  await call(shivirAdmin, "POST", `${types}/${code}/hidden`, { hidden: true }, 204);
  await call(shivirAdmin, "POST", `${types}/upvas/hidden`, { hidden: true }, 204);
  await call(shivirAdmin, "POST", `${types}/upvas/hidden`, { hidden: true }, 204);
  assert.deepEqual((await catalog()).filter(({ hidden }) => hidden).map((type) => type.code), ["upvas", code]);
  assert.equal((await call(organizer, "PATCH", day, { marks: [mark(second, code, 1)] }, 400)).data.error, "invalid_tap");
  await call(organizer, "PATCH", day, { marks: [mark(childId, code, 1), mark(second, "ayambil", 1)] }, 200);
  await call(superAdmin, "GET", `/shivirs/${otherShivirId}/setup`, undefined, 200).then(({ data }) => assert.ok(data.tapTypes.every(({ hidden }) => !hidden), "hidden in one Shivir only"));
  const [entry] = (await call(parent, "GET", `/parent${base}/children/${childId}/history?month=${today.slice(0, 7)}`, undefined, 200)).data.days;
  assert.deepEqual(entry.tap, { code, labels: { en: "Navakarsi", hi: "नवकारसी", hinglish: "Navakarsi" } });
  const file = await call(organizer, "GET", `${base}/roster-export?from=${today}&to=${today}&locale=hinglish`, undefined, 200);
  assert.ok(file.body.includes("Navakarsi"));

  // Cleared again, it is still named in the history of changes.
  await call(organizer, "PATCH", day, { marks: [mark(childId, null, 1)] }, 200);
  await call(shivirAdmin, "POST", `${types}/${code}/remove`, undefined, 409);
  const { data: setup } = await call(shivirAdmin, "GET", `${base}/setup`, undefined, 200);
  assert.deepEqual(setup.tapTypes.map((type) => [type.code, type.own, type.hidden, type.used]),
    [["ekasana", false, false, false], ["ayambil", false, false, true], ["upvas", false, true, true], [code, true, true, true], [later, true, false, false]]);
  await call(shivirAdmin, "POST", `${types}/upvas/hidden`, { hidden: false }, 204);
  await call(organizer, "PATCH", day, { marks: [mark(second, "upvas", 2)] }, 200);
  await call(shivirAdmin, "POST", `${types}/${later}/remove`, undefined, 204);

  await client.query("INSERT INTO tap_types (code, shivir_id, name_en, name_hi) SELECT 'own-x' || n, $1, 'Tap ' || n, 'तप' FROM generate_series(1, $2::int) n", [shivirId, setupLimits.tapTypes - 2]);
  const both = await Promise.all([shivirAdmin, superAdmin].map((who, n) => call(who, "POST", types, draft({ nameEn: `Last ${n}` }))));
  assert.deepEqual(both.map(({ status }) => status).sort(), [201, 409]);
  await audit.flush();
  const { rows } = await client.query("SELECT DISTINCT action FROM audit_events WHERE account_id = $1 AND action LIKE 'tap_type%' ORDER BY action", [shivirAdmin]);
  assert.deepEqual(rows.map(({ action }) => action), ["tap_type_add", "tap_type_edit", "tap_type_remove"]);

  // Back and forward again. The older tables know only the built-in entries.
  const step = (direction) => runner({
    dbClient: client, dir: fileURLToPath(new URL("./migrations/", import.meta.url)), schema, migrationsTable: "schema_migrations",
    direction, count: 1, checkOrder: true, singleTransaction: true, log: () => {},
  });
  // Newer steps are taken back first.
  const back = [];
  while (!/groups_own_tap_absence/.test(back.at(-1))) back.push((await step("down"))[0].name);
  assert.deepEqual((await client.query("SELECT code FROM tap_types ORDER BY position")).rows.map((type) => type.code), ["ekasana", "ayambil", "upvas"]);
  assert.equal((await client.query("SELECT status FROM tap_marks WHERE child_id = $1", [second])).rows[0].status, "upvas");
  while (back.pop()) await step("up");
  await client.query("DELETE FROM children WHERE id = $1", [second]);
  await client.query("DELETE FROM shivirs WHERE id = $1", [otherShivirId]);
}));

test("absence notice: opt-in, only for linked parents, after a few minutes, once, and corrected", () => withSetup(async ({ call, client, audit, reminders, pushes, second }) => {
  const save = (marks, date = today) => call(organizer, "PATCH", `${base}/attendance/${date}`, { marks }, 200);
  const seen = async (who) => (await call(who, "GET", "/notices", undefined, 200)).data.absences.map(({ child, date, absent }) => [child, date, absent]);
  // Moves everything saved so far into the past.
  const wait = async (minutes) => {
    for (const [table, column] of [["attendance_marks", "updated_at"], ["attendance_changes", "changed_at"], ["shivirs", "absence_notices_since"]]) {
      await client.query(`UPDATE ${table} SET ${column} = ${column} - make_interval(mins => $1)`, [minutes]);
    }
  };
  const push = async () => { pushes.length = 0; await reminders.sendDue(); return pushes.map(({ endpoint, title, body, path, tag }) => ({ who: endpoint.split("/").at(-1), title, body, path, tag })); };
  for (const [name, who, locale] of [["parent", parent, "en"], ["phone", phoneParent, "hi"], ["other", otherParent, "en"], ["staff", organizer, "en"]]) {
    await call(who, "POST", "/reminders/subscribe", { endpoint: `https://fcm.googleapis.com/fcm/send/${name}`, p256dh: "key", auth: "auth", locale }, 204);
  }

  // Off by default, and marks from before it was turned on stay silent.
  await save([mark(childId, "absent")], yesterday);
  await wait(10);
  assert.deepEqual([await seen(parent), await push()], [[], []]);
  await call(shivirAdmin, "POST", `${base}/absence-notices`, { on: true }, 204);
  await call(shivirAdmin, "POST", `${base}/absence-notices`, { on: true, extra: 1 }).then(({ status }) => assert.ok([204, 400].includes(status)));
  assert.equal((await call(shivirAdmin, "GET", `${base}/setup`, undefined, 200)).data.absenceNotices, true);
  assert.deepEqual(await seen(parent), []);

  await save([mark(childId, "absent"), mark(second, "present")]);
  await save([mark(childId, "absent")], dayFrom(-3));
  assert.deepEqual([await seen(parent), await push()], [[], []], "not before the wait is over");
  await wait(6);
  for (const who of [parent, phoneParent]) assert.deepEqual(await seen(who), [["Sample Child One", today, true]]);
  for (const who of [otherParent, organizer, shivirAdmin, superAdmin, outsider]) assert.deepEqual(await seen(who), []);
  const { data: { absences: [notice] } } = await call(parent, "GET", "/notices", undefined, 200);
  assert.deepEqual(Object.keys(notice).sort(), ["absent", "at", "child", "date", "id", "shivirName"]);
  const first = await push();
  assert.deepEqual(first.map(({ who }) => who).sort(), ["parent", "phone"]);
  assert.ok(first.every(({ tag }) => tag === notice.id));
  const english = first.find(({ who }) => who === "parent");
  assert.deepEqual([english.title, english.path], ["Attendance: Sample Child One", "/en/#notices"]);
  assert.match(english.body, /^Marked absent today\./);
  assert.deepEqual(await push(), [], "one push for a child and day");

  // Corrected after it was seen: the bell says so, and only the same phones hear about it.
  await save([mark(childId, "present", 1)]);
  assert.deepEqual(await seen(parent), [["Sample Child One", today, false]]);
  const fixed = await push();
  assert.deepEqual(fixed.map(({ who }) => who).sort(), ["parent", "phone"]);
  assert.ok(fixed.every(({ tag, body }) => tag === notice.id && !/absent|present|अनुपस्थित/.test(body)));
  await save([mark(childId, "absent", 2)]);
  await wait(6);
  assert.deepEqual(await seen(parent), [["Sample Child One", today, true]]);
  assert.deepEqual(await push(), [], "never a second push for the same day");
  await save([mark(childId, null, 3)]);
  assert.deepEqual(await seen(parent), [], "not recorded is no absence");

  // A slip that was put right within the wait is never shown.
  await save([mark(second, "absent", 1)]);
  await wait(2);
  await save([mark(second, "present", 2)]);
  await wait(6);
  assert.deepEqual([await seen(otherParent), await push()], [[], []]);

  // A parent who loses the link loses the notice, and turning it off clears everything.
  await save([mark(second, "absent", 3)]);
  await wait(6);
  assert.equal((await seen(otherParent)).length, 1);
  await call(shivirAdmin, "POST", `${base}/absence-notices`, { on: false }, 204);
  assert.deepEqual([await seen(otherParent), await push()], [[], []]);
  await call(shivirAdmin, "POST", `${base}/absence-notices`, { on: true }, 204);
  assert.deepEqual(await seen(otherParent), []);
  await save([mark(second, "present", 4)]);
  await save([mark(second, "absent", 5)]);
  await wait(6);
  assert.equal((await seen(otherParent)).length, 1);
  await client.query("DELETE FROM child_parent_phone_access WHERE child_id = $1", [second]);
  assert.deepEqual([await seen(otherParent), await push()], [[], []]);

  await client.query("DELETE FROM children WHERE id = $1", [childId]);
  await client.query("DELETE FROM accounts WHERE id = $1", [phoneParent]);
  assert.deepEqual(await seen(parent), []);
  assert.deepEqual((await client.query("SELECT 1 FROM reminder_deliveries WHERE endpoint LIKE '%/phone'")).rows, []);
  await audit.flush();
  assert.equal((await client.query("SELECT 1 FROM audit_events WHERE account_id = $1 AND action = 'absence_notices' LIMIT 1", [shivirAdmin])).rowCount, 1);
}));
