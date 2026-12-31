import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readdir } from "node:fs/promises";
import { test } from "node:test";
import pg from "pg";
import { buildApp } from "../dist/app.js";
import { createAttendance } from "../dist/attendance/service.js";
import { createAudit } from "../dist/audit/service.js";
import { createAuthService } from "../dist/auth/service.js";
import { createChildAccess } from "../dist/children/access.js";
import { createRosterExport } from "../dist/daily-roster/export.js";
import { createDashboard } from "../dist/dashboard/service.js";
import { createLibrary } from "../dist/modules/library.js";
import { createLive } from "../dist/modules/live.js";
import { createNotices } from "../dist/modules/notices.js";
import { createQuizzes } from "../dist/modules/quizzes.js";
import { createShivirAdmin } from "../dist/modules/shivirs.js";
import { createStandings } from "../dist/modules/standings.js";
import { createParentLinks } from "../dist/parent-links/service.js";
import { createProgramme } from "../dist/programme/service.js";
import { createShivirSetup } from "../dist/shivir-setup/service.js";
import { createTap } from "../dist/tap/service.js";
import { migrate, seed, withDatabase } from "./operations.mjs";

const origin = "http://localhost:3000";
const shivir = "10000000-0000-4000-8000-000000000001";
const otherShivir = "10000000-0000-4000-8000-000000000002";
const sampleChild = "30000000-0000-4000-8000-000000000001";
const organizerId = "20000000-0000-4000-8000-000000000001";
const parentId = "20000000-0000-4000-8000-000000000002";
const phoneA = "+12025550161";
const phoneB = "+12025550162";
const phoneC = "+12025550163";

async function inSchema(name, run) {
  const schema = `shivir_${name}_${randomUUID().replaceAll("-", "")}`;
  await withDatabase(async (client) => {
    await client.query(`CREATE SCHEMA "${schema}"`);
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL || undefined, options: `-c search_path=${schema}` });
    try {
      await run(client, pool, schema);
    } finally {
      await pool.end();
      await client.query(`DROP SCHEMA "${schema}" CASCADE`);
    }
  });
}

async function withApp(run) {
  await inSchema("access", async (client, pool, schema) => {
    await migrate(client, schema);
    await seed(client, schema);
    const codes = new Map();
    const deliver = async (id, code) => { codes.set(id, code); };
    const auth = createAuthService(pool, deliver, { deliverPhone: deliver });
    const audit = createAudit(pool);
    const app = buildApp({
      webOrigins: [origin], auth, childAccess: createChildAccess(pool), parentLinks: createParentLinks(pool),
      attendance: createAttendance(pool), tap: createTap(pool), setup: createShivirSetup(pool),
      programme: createProgramme(pool), rosterExport: createRosterExport(pool), dashboard: createDashboard(pool),
      modules: {
        audit, shivirAdmin: createShivirAdmin(pool), library: createLibrary(pool), quizzes: createQuizzes(pool), standings: createStandings(pool),
        notices: createNotices(pool), live: createLive(pool), dashboard: createDashboard(pool),
      },
    });
    const call = (method, url, cookie, payload) => app.inject({ method, url, payload, headers: { origin, ...(cookie && { cookie }) } });
    const cookieOf = (session) => `shivir_session=${session.token}`;
    const verified = async (destination, options) => {
      const { challengeId } = await auth.start(destination, options);
      return cookieOf(await auth.verify(challengeId, codes.get(challengeId)));
    };
    const profile = { displayName: "Test Parent", noticeVersion: "test", birthDate: "1990-01-01" };
    try {
      await run({
        client, pool, audit, call,
        staff: await verified("organizer@example.test"),
        // A new account, by its number or by its email.
        newByPhone: (phone) => verified(phone, { channel: "phone", registration: profile }),
        newByEmail: (email) => verified(email, { registration: profile }),
        async linkPhone(cookie, phone) {
          const id = (await call("POST", "/auth/phone/link/start", cookie, { phone })).json().challengeId;
          assert.ok(id);
          return { id, verify: () => call("POST", "/auth/phone/link/verify", cookie, { challengeId: id, code: codes.get(id) }) };
        },
      });
    } finally {
      await app.close();
    }
  });
}

const base = `/shivirs/${shivir}/children`;
const body = (displayName, parentPhone, more) => ({ displayName, parentPhone, parentPhoneConfirmed: true, requestId: randomUUID(), ...more });

test("a verified number shows its children, whichever came first", () => withApp(async ({ client, call, staff, newByPhone, newByEmail, linkPhone, audit }) => {
  const names = async (cookie) => (await call("GET", "/parent/children", cookie)).json().children.map(({ displayName }) => displayName);
  const add = async (name, phone, shivirId = shivir) => {
    const response = await call("POST", `/shivirs/${shivirId}/children`, staff, body(name, phone));
    assert.equal(response.statusCode, 201);
    return response.json().child.id;
  };
  await client.query("INSERT INTO memberships (shivir_id, account_id, role) VALUES ($1, $2, 'shivir_admin')", [otherShivir, organizerId]);

  // The number is required, must be a mobile number, and must have been checked.
  const refused = async (payload, error) => assert.deepEqual([(await call("POST", base, staff, payload)).statusCode, (await call("POST", base, staff, payload)).json().error], [400, error]);
  const { parentPhone: _, ...without } = body("No Number", phoneA);
  await refused(without, "parent_phone_required");
  await refused(body("No Number", ""), "parent_phone_required");
  await refused(body("No Number", "12345"), "invalid_parent_phone");
  await refused(body("No Number", "+44 20 7946 0018"), "invalid_parent_phone");
  await refused(body("No Number", phoneA, { parentPhoneConfirmed: undefined }), "bad_request");

  // Child first.
  const aarav = await add("Aarav", "+1 (202) 555-0161");
  await add("Diya", phoneA);
  await add("Aarav", phoneA, otherShivir);
  const a = await newByPhone(phoneA);
  assert.deepEqual((await names(a)).sort(), ["Aarav", "Aarav", "Diya"]);
  assert.equal((await call("GET", "/parent/children", a)).json().phone, phoneA);

  // Account first, with no second sign-in.
  const b = await newByEmail("b@example.test");
  assert.deepEqual((await call("GET", "/parent/children", b)).json(), { children: [], phone: null });
  await add("Kavya", phoneB);
  const typed = await linkPhone(b, phoneB);
  assert.deepEqual(await names(b), [], "a number that is typed but not verified shows nothing");
  assert.equal((await typed.verify()).statusCode, 204);
  assert.deepEqual(await names(b), ["Kavya"]);
  await add("Moksh", phoneB);
  assert.deepEqual(await names(b), ["Kavya", "Moksh"]);

  // A profile's own contact number is never verified, so it opens nothing.
  const c = await newByEmail("c@example.test");
  await client.query("INSERT INTO account_profiles (account_id, contact_phone) SELECT account_id, $1 FROM auth_email_identities WHERE email = 'c@example.test'", [phoneC]);
  await add("Hidden", phoneC);
  assert.deepEqual(await names(c), []);

  // A correction acts at once, for both people.
  const phonePath = `${base}/${aarav}/parent-phone`;
  assert.equal((await call("PATCH", phonePath, staff, { parentPhone: phoneB, parentPhoneConfirmed: true })).statusCode, 204);
  assert.equal((await call("GET", `/parent${base}/${aarav}/summary`, a)).statusCode, 404);
  assert.equal((await call("GET", `/parent${base}/${aarav}/summary`, b)).statusCode, 200);
  assert.equal((await names(a)).length, 2);
  assert.equal((await call("PATCH", phonePath, staff, { parentPhone: null })).statusCode, 204);
  assert.equal((await call("GET", `/parent${base}/${aarav}/summary`, b)).statusCode, 404);

  await audit.flush();
  const { rows } = await client.query("SELECT action, count(*)::int AS n FROM audit_events WHERE subject_id = $1 GROUP BY action ORDER BY action", [aarav]);
  assert.deepEqual(rows, [{ action: "child_add", n: 1 }, { action: "child_link", n: 2 }, { action: "child_phone", n: 2 }, { action: "child_unlink", n: 2 }]);
}));

test("the same child cannot be registered twice, also at the same moment", () => withApp(async ({ client, call, staff }) => {
  const add = (name, phone, more) => call("POST", base, staff, body(name, phone, more));
  const { child } = (await add("Aarav Shah", phoneA)).json();
  for (const name of ["Aarav Shah", " aarav   SHAH ", "Aarav\u00a0Shah"]) {
    const again = await add(name, phoneA, { allowSameName: true });
    assert.equal(again.statusCode, 409);
    assert.deepEqual(again.json(), { error: "already_registered", child });
  }
  // Another number is another child, after a question.
  assert.deepEqual((await add("Aarav Shah", phoneB)).json(), { error: "same_name" });
  assert.equal((await add("Aarav Shah", phoneB, { allowSameName: true })).statusCode, 201);
  // Two children with one name and one number are told apart by their birth dates.
  for (const birthDate of ["2015-02-30", "2999-01-01", "15-01-2015"]) assert.equal((await add("Aarav Shah", phoneA, { birthDate })).statusCode, 400);
  // The first one has no birth date yet, so only a person can say that this is another child.
  assert.deepEqual((await add("Aarav Shah", phoneA, { birthDate: "2015-03-01" })).json(), { error: "already_registered", child });
  const cousin = await add("Aarav Shah", phoneA, { birthDate: "2015-03-01", allowSameName: true });
  assert.equal(cousin.statusCode, 201);
  assert.deepEqual((await add("Aarav Shah", phoneA, { birthDate: "2015-03-01" })).json(), { error: "already_registered", child: cousin.json().child });

  const together = await Promise.all(Array.from({ length: 6 }, () => add("Same Moment", phoneC)));
  assert.deepEqual(together.map(({ statusCode }) => statusCode).sort(), [201, 409, 409, 409, 409, 409]);
  // The database refuses it by itself too, whatever program writes.
  await assert.rejects(client.query(`
    WITH c AS (INSERT INTO children (shivir_id, display_name) VALUES ($1, 'x') RETURNING id)
    SELECT 1 FROM c
  `, [shivir]).then(async () => {
    const { rows: [{ id }] } = await client.query("INSERT INTO children (shivir_id, display_name) VALUES ($1, 'SAME  moment') RETURNING id", [shivir]);
    await client.query("INSERT INTO child_parent_phone_access (shivir_id, child_id, phone, recorded_by) VALUES ($1, $2, $3, $4)", [shivir, id, phoneC, organizerId]);
  }), { code: "23505", constraint: "child_parent_phone_once_idx" });

  // Renaming and changing a number cannot make a second one either.
  const other = (await add("Other Name", phoneA)).json().child;
  const renamed = await call("PATCH", `${base}/${other.id}`, staff, { displayName: "aarav shah" });
  assert.deepEqual([renamed.statusCode, renamed.json().error], [409, "already_registered"]);
  assert.equal((await call("PATCH", `${base}/${other.id}`, staff, { displayName: "OTHER name" })).statusCode, 200);
  const third = (await add("Aarav Shah", phoneC, { allowSameName: true })).json().child;
  assert.equal((await call("PATCH", `${base}/${third.id}/parent-phone`, staff, { parentPhone: phoneA, parentPhoneConfirmed: true })).statusCode, 409);
  assert.equal((await call("PATCH", `${base}/${third.id}/parent-phone`, staff, { parentPhone: phoneC, parentPhoneConfirmed: true })).statusCode, 204);
}));

test("'not my child' hides the child, tells staff, and ends when the number is checked", () => withApp(async ({ client, call, staff, newByPhone, audit }) => {
  const list = async (query = "") => (await call("GET", `${base}${query}`, staff)).json();
  const { child } = (await call("POST", base, staff, body("Wrong Digit", phoneA))).json();
  const row = async () => (await list("?search=Wrong")).children[0];
  assert.deepEqual([(await row()).parentPhone, (await row()).parentSignedIn, (await row()).refused], [phoneA, false, false]);
  const parent = await newByPhone(phoneA);
  const stranger = await newByPhone(phoneB);
  assert.equal((await row()).parentSignedIn, true);
  const before = (await list()).toCheck;
  const refuse = `/parent${base}/${child.id}/not-mine`;
  assert.equal((await call("POST", refuse, null)).statusCode, 401);
  assert.equal((await call("POST", refuse, stranger)).statusCode, 404);
  assert.equal((await call("POST", refuse, parent)).statusCode, 204);
  assert.equal((await call("POST", refuse, parent)).statusCode, 404);
  assert.deepEqual((await call("GET", "/parent/children", parent)).json().children, []);
  assert.equal((await call("GET", `/parent${base}/${child.id}/summary`, parent)).statusCode, 404);
  assert.equal((await call("GET", `${base}/${child.id}`, parent)).statusCode, 404);
  assert.equal((await row()).refused, true);
  assert.equal((await list()).toCheck, before + 1);
  assert.ok((await list("?check=true")).children.some(({ id }) => id === child.id));

  // Another number: seen by staff, and still hidden from the first account.
  const save = (parentPhone) => call("PATCH", `${base}/${child.id}/parent-phone`, staff, { parentPhone, parentPhoneConfirmed: true });
  assert.equal((await save(phoneB)).statusCode, 204);
  assert.equal((await row()).refused, false);
  assert.equal((await list()).toCheck, before);
  assert.equal((await call("GET", "/parent/children", stranger)).json().children.length, 1);
  assert.deepEqual((await call("GET", "/parent/children", parent)).json().children, []);
  // Staff checked and saved the first number again, so it was right after all.
  assert.equal((await save(phoneA)).statusCode, 204);
  assert.equal((await call("GET", "/parent/children", parent)).json().children.length, 1);

  // Old links made by a code go on working, are shown to staff, and can be ended by either side.
  const sample = (await list("?search=Sample")).children.find(({ id }) => id === sampleChild);
  assert.deepEqual([sample.parentPhone, sample.oldParents], [null, ["Sample Parent"]]);
  const oldParent = await newByPhone("+12025550115");
  assert.equal((await call("GET", `/parent${base}/${sampleChild}/summary`, oldParent)).statusCode, 200);
  assert.equal((await call("POST", `${base}/${sampleChild}/old-links/remove`, oldParent)).statusCode, 404);
  assert.equal((await call("POST", `${base}/${sampleChild}/old-links/remove`, staff)).statusCode, 204);
  assert.equal((await call("GET", `/parent${base}/${sampleChild}/summary`, oldParent)).statusCode, 404);
  assert.deepEqual((await call("GET", "/shivirs", oldParent)).json(), { shivirs: [] }, "the role that came with the link ends too");

  await audit.flush();
  const actions = async (id) => (await client.query("SELECT DISTINCT action FROM audit_events WHERE subject_id = $1 ORDER BY action", [id])).rows.map(({ action }) => action);
  assert.deepEqual(await actions(child.id), ["child_add", "child_link", "child_open", "child_phone", "child_refuse", "child_unlink"]);
  assert.deepEqual(await actions(sampleChild), ["child_old_links", "child_unlink"]);
}));

test("one parent can never read another's child through any address", () => withApp(async ({ call, staff, newByPhone }) => {
  const child = (await call("POST", base, staff, body("Private Child", phoneA))).json().child;
  await call("POST", base, staff, body("Own Child", phoneB));
  const day = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
  const owner = await newByPhone(phoneA);
  const other = await newByPhone(phoneB);
  assert.equal((await call("GET", `/parent${base}/${child.id}/summary`, owner)).statusCode, 200);
  const mark = { marks: [{ childId: child.id, status: "present", expectedRevision: 0 }] };
  // Both belong to the same Shivir, so only the link to the child keeps them apart.
  for (const [method, path, payload] of [
    ["GET", `/parent${base}/${child.id}/summary`], ["GET", `/parent${base}/${child.id}/history?month=${day.slice(0, 7)}`], ["POST", `/parent${base}/${child.id}/not-mine`],
    ["GET", `/parent/shivirs/${otherShivir}/children/${child.id}/summary`],
    ["GET", `${base}/${child.id}`], ["PATCH", `${base}/${child.id}`, { displayName: "Mine" }], ["GET", base], ["GET", `${base}?check=true`], ["POST", base, body("Private Child", phoneA)],
    ["PATCH", `${base}/${child.id}/parent-phone`, { parentPhone: phoneB, parentPhoneConfirmed: true }], ["POST", `${base}/${child.id}/old-links/remove`],
    ["GET", `/shivirs/${shivir}/attendance/${day}`], ["PATCH", `/shivirs/${shivir}/attendance/${day}`, mark],
    ["GET", `/shivirs/${shivir}/tap/${day}`], ["PATCH", `/shivirs/${shivir}/tap/${day}`, { marks: [{ ...mark.marks[0], status: "upvas" }] }],
    ["GET", `/shivirs/${shivir}/setup`], ["POST", `/shivirs/${shivir}/child-groups`, { groupId: null, childIds: [child.id] }],
    ["POST", `/shivirs/${shivir}/contact`, { contact: null }], ["GET", `/shivirs/${shivir}/roster-export?from=${day}&to=${day}&locale=en`],
  ]) {
    const response = await call(method, path, other, payload);
    assert.equal(response.statusCode, 404, `${method} ${path}`);
    assert.ok(!/Private|0161/.test(response.body), `${method} ${path}`);
  }
  for (const path of ["/parent/children", "/shivirs", "/auth/session", "/notices", "/quizzes", "/library", "/leaderboard", "/dashboard", "/activity", "/profile", `/shivirs/${shivir}/programme/${day}`]) assert.ok(!/Private|0161/.test((await call("GET", path, other)).body), path);
}));

test("the contact person is set by the Shivir's admin only, and shown to parents", () => withApp(async ({ client, call, staff, newByPhone }) => {
  await call("POST", base, staff, body("Aarav", phoneA));
  const parent = await newByPhone(phoneA);
  const path = `/shivirs/${shivir}/contact`;
  const contact = { name: "  Shivir   office ", phone: "+1 202 555 0170" };
  assert.equal((await call("POST", path, parent, { contact })).statusCode, 404, "a parent cannot");
  assert.equal((await call("POST", path, staff, { contact: { ...contact, phone: "12" } })).json().error, "invalid_phone");
  assert.equal((await call("POST", path, staff, { contact: { ...contact, name: "  " } })).json().error, "invalid_name");
  assert.equal((await call("POST", path, staff, { contact: { name: "Office" } })).statusCode, 400);
  const shown = async () => {
    const [{ childId }] = (await call("GET", "/parent/children", parent)).json().children;
    return (await call("GET", `/parent${base}/${childId}/summary`, parent)).json().shivir.contact;
  };
  assert.equal(await shown(), null);
  assert.equal((await call("POST", path, staff, { contact })).statusCode, 204);
  assert.deepEqual(await shown(), { name: "Shivir office", phone: "+12025550170" });
  assert.deepEqual((await call("GET", `/shivirs/${shivir}/setup`, staff)).json().contact, { name: "Shivir office", phone: "+12025550170" });
  assert.equal((await call("POST", path, staff, { contact: null })).statusCode, 204);
  assert.equal(await shown(), null);
}));

test("the migration keeps old data working, and can be undone", () => inSchema("upgrade", async (client, pool, schema) => {
  const files = (await readdir(new URL("./migrations/", import.meta.url))).filter((name) => name.endsWith(".sql")).sort();
  const own = files.findIndex((name) => name.includes("parent_number"));
  await migrate(client, schema, own);
  await seed(client, schema);
  await client.query(`SET search_path TO "${schema}"`);
  const phone = "+12025550115";
  // As they were before: a child without a number, a twice registered child, a number whose 30 days are over, and one that was claimed.
  const add = async (name, saved, days = 30, claimedBy = null) => {
    const { rows: [{ id }] } = await client.query("INSERT INTO children (shivir_id, display_name) VALUES ($1, $2) RETURNING id", [shivir, name]);
    if (saved) await client.query(`INSERT INTO child_parent_phone_access (shivir_id, child_id, phone, recorded_by, expires_at, parent_account_id)
      VALUES ($1, $2, $3, $4, now() + make_interval(days => $5), $6)`, [shivir, id, saved, organizerId, days, claimedBy]);
    return id;
  };
  const bare = await add("No Number");
  const twins = [await add("Twice Here", phoneA), await add("twice  here", phoneA)];
  const late = await add("Late Number", phone, -5);
  const claimed = await add("Claimed Number", phone, 30, parentId);
  const seen = async () => (await client.query("SELECT child_id FROM effective_parent_child_links WHERE parent_account_id = $1 ORDER BY child_id", [parentId])).rows.map(({ child_id }) => child_id);
  assert.deepEqual(await seen(), [sampleChild, claimed].sort());

  await migrate(client, schema, 1);
  assert.deepEqual(await seen(), [sampleChild, claimed, late].sort(), "nobody lost access, and an old number that ran out works again");
  const { rows: copies } = await client.query("SELECT child_id, copy FROM child_parent_phone_access WHERE phone = $1 ORDER BY copy", [phoneA]);
  assert.deepEqual(copies.map(({ copy }) => copy), [1, 2]);
  assert.deepEqual(copies.map(({ child_id }) => child_id).sort(), twins.toSorted());
  const { runner } = await import("node-pg-migrate");
  const { fileURLToPath } = await import("node:url");
  await runner({
    dbClient: client, dir: fileURLToPath(new URL("./migrations/", import.meta.url)), schema, migrationsTable: "schema_migrations",
    direction: "down", count: 1, checkOrder: true, singleTransaction: true, log: () => {},
  });
  assert.ok((await seen()).includes(claimed));
  await migrate(client, schema, 1);
  assert.ok((await seen()).includes(late));

  // The app of today needs the later migrations too.
  await migrate(client, schema);
  const access = createChildAccess(pool);
  const { children, toCheck } = await access.listRegistrations(organizerId, shivir, "", 0, null, true);
  assert.ok(children.some(({ id, parentPhone }) => id === bare && parentPhone === null));
  assert.equal(toCheck, children.length);
  assert.equal((await access.updateChild("staff", organizerId, shivir, twins[1], { displayName: "Second Name" })).status, "saved");
  assert.equal((await access.updateParentPhone(organizerId, shivir, bare, phone)).status, "saved");
  assert.ok((await seen()).includes(bare));
  await client.query("RESET search_path");
}));

test("a parent's page stays quick with many children and years of marks", () => withApp(async ({ client, pool, call, staff, newByPhone }) => {
  const { child } = (await call("POST", base, staff, body("Busy Child", phoneA))).json();
  const parent = await newByPhone(phoneA);
  // 3,000 children with a number each, and marks for 60 days.
  await client.query(`
    WITH made AS (INSERT INTO children (shivir_id, display_name) SELECT $1, 'Load ' || n FROM generate_series(1, 3000) n RETURNING id, display_name)
    INSERT INTO child_parent_phone_access (shivir_id, child_id, phone, recorded_by)
    SELECT $1, id, '+1303555' || lpad((row_number() OVER ())::text, 4, '0'), $2 FROM made
  `, [shivir, organizerId]);
  for (const [table, status] of [["attendance_marks", "'present'"], ["tap_marks", "'upvas'"]]) await client.query(`
    INSERT INTO ${table} (shivir_id, child_id, event_date, status, revision, updated_by, updated_at)
    SELECT $1, c.id, (now() AT TIME ZONE 'Asia/Kolkata')::date - n, ${status}, 1, $2, now()
    FROM children c CROSS JOIN generate_series(0, 59) n WHERE c.shivir_id = $1
  `, [shivir, organizerId]);
  await client.query("ANALYZE children, child_parent_phone_access, attendance_marks, tap_marks, auth_phone_identities");

  // The real queries, as the pool sends them.
  const plans = [];
  const original = pool.query.bind(pool);
  pool.query = async (text, values) => {
    if (/effective_parent_child_links/.test(text)) {
      const { rows } = await original(`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${text}`, values);
      plans.push({ time: rows[0]["QUERY PLAN"][0]["Execution Time"], plan: JSON.stringify(rows[0]["QUERY PLAN"][0].Plan) });
    }
    return original(text, values);
  };
  const summary = await call("GET", `/parent${base}/${child.id}/summary`, parent);
  assert.equal(summary.json().totals.present, 60);
  assert.equal((await call("GET", "/parent/children", parent)).json().children.length, 1);
  pool.query = original;
  assert.equal(plans.length, 2, "one question to the database for each page");
  for (const { time, plan } of plans) {
    console.log(`  ${time.toFixed(1)} ms`);
    assert.ok(time < 100);
    assert.ok(!/"Seq Scan","Parallel Aware":false,"Async Capable":false,"Relation Name":"(attendance_marks|tap_marks|child_parent_phone_access)"/.test(plan));
  }
}));
