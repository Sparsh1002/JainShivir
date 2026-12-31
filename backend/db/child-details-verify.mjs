import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import pg from "pg";
import { buildApp } from "../dist/app.js";
import { createAudit } from "../dist/audit/service.js";
import { createAuthService } from "../dist/auth/service.js";
import { createChildAccess } from "../dist/children/access.js";
import { createDashboard } from "../dist/dashboard/service.js";
import { createLibrary } from "../dist/modules/library.js";
import { createLive } from "../dist/modules/live.js";
import { createNotices } from "../dist/modules/notices.js";
import { createQuizzes } from "../dist/modules/quizzes.js";
import { createShivirAdmin } from "../dist/modules/shivirs.js";
import { createStandings } from "../dist/modules/standings.js";
import { createParentLinks } from "../dist/parent-links/service.js";
import { migrate, withDatabase } from "./operations.mjs";

const origin = "http://localhost:3000";
const shivir = randomUUID();
const base = `/shivirs/${shivir}/children`;
const phoneA = "+12025550161";
const phoneB = "+12025550162";

const part = (marker, content) => {
  const head = Buffer.from([0xff, marker, 0, 0]);
  head.writeUInt16BE(content.length + 2, 2);
  return Buffer.concat([head, Buffer.from(content)]);
};
const frame = (side) => part(0xc0, [8, side >> 8, side & 255, side >> 8, side & 255, 1, 1, 0x11, 0]);
const drawing = [part(0xdb, Buffer.alloc(65, 1)), frame(512), part(0xc4, Buffer.alloc(20, 1)), part(0xda, [1, 1, 0, 0, 63, 0]), Buffer.from([1, 2, 0xff, 0, 3, 0xff, 0xd0, 4])];
const start = Buffer.from([0xff, 0xd8]);
const end = Buffer.from([0xff, 0xd9]);
const clean = Buffer.concat([start, ...drawing, end]);
// As a phone sends it: with the place it was taken, a comment, and something after the end.
const fromPhone = Buffer.concat([start, part(0xe0, "JFIF\0preview"), part(0xe1, "Exif\0\0GPS 18.52,73.85"), part(0xfe, "Asha's phone"), ...drawing, end, Buffer.from("left over")]);

async function withApp(run) {
  const schema = `shivir_details_${randomUUID().replaceAll("-", "")}`;
  await withDatabase(async (client) => {
    await client.query(`CREATE SCHEMA "${schema}"`);
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL || undefined, options: `-c search_path=${schema}` });
    const codes = new Map();
    const deliver = async (id, code) => { codes.set(id, code); };
    const auth = createAuthService(pool, deliver, { deliverPhone: deliver });
    const audit = createAudit(pool);
    const app = buildApp({
      webOrigins: [origin], auth, childAccess: createChildAccess(pool), parentLinks: createParentLinks(pool),
      modules: {
        audit, shivirAdmin: createShivirAdmin(pool), library: createLibrary(pool), quizzes: createQuizzes(pool), standings: createStandings(pool),
        notices: createNotices(pool), live: createLive(pool), dashboard: createDashboard(pool),
      },
    });
    try {
      await migrate(client, schema);
      await client.query(`SET search_path TO "${schema}"`);
      await client.query("INSERT INTO shivirs (id, slug, name) VALUES ($1, 'details', 'Details Shivir')", [shivir]);
      const signIn = async (phone) => {
        const { challengeId } = await auth.start(phone, { channel: "phone", registration: { displayName: "Test Person", noticeVersion: "test", birthDate: "1990-01-01" } });
        const { token } = await auth.verify(challengeId, codes.get(challengeId));
        const { rows: [{ account_id: id }] } = await client.query("SELECT account_id FROM auth_phone_identities WHERE phone = $1", [phone]);
        return { id, cookie: `shivir_session=${token}` };
      };
      const staff = await signIn("+12025550160");
      await client.query("INSERT INTO memberships (shivir_id, account_id, role) VALUES ($1, $2, 'shivir_admin')", [shivir, staff.id]);
      const call = (method, url, person, payload, headers) => app.inject({ method, url, payload, headers: { origin, ...(person && { cookie: person.cookie }), ...headers } });
      await run({
        client, audit, call, staff, signIn,
        add: (displayName, parentPhone, more) => call("POST", base, staff, { displayName, parentPhone, parentPhoneConfirmed: true, requestId: randomUUID(), ...more }),
        upload: (url, person, content) => call("POST", url, person, content, { "content-type": "image/jpeg" }),
        history: async (childId) => (await client.query("SELECT changed_by, changed_as, changes FROM child_changes WHERE child_id = $1 ORDER BY id", [childId])).rows,
      });
    } finally {
      await app.close();
      await pool.end();
      await client.query(`RESET search_path; DROP SCHEMA "${schema}" CASCADE`);
    }
  });
}

const details = { guardianName: "Asha Shah", gender: "male", birthDate: "2015-03-01", schoolClass: "nursery_kg", state: "MH", city: "Pune" };

test("staff register a child with details, and wrong ones are refused", () => withApp(async ({ call, staff, add, history }) => {
  const plain = await add("Only Name", phoneB);
  assert.equal(plain.statusCode, 201, "the details can follow later");
  const { child } = (await add("Aarav Shah", phoneA, details)).json();
  assert.deepEqual(Object.keys(child).sort(), ["displayName", "id", "shivirId"]);
  const row = async () => (await call("GET", `${base}?search=Aarav`, staff)).json().children[0];
  const { id, displayName, photo, ...rest } = await row();
  assert.deepEqual([id, displayName, photo], [child.id, "Aarav Shah", null]);
  for (const [key, value] of Object.entries(details)) assert.equal(rest[key], value, key);

  for (const [wrong, error] of [
    [{ gender: "other" }, "bad_request"], [{ schoolClass: "13" }, "bad_request"], [{ schoolClass: 5 }, "bad_request"], [{ guardianName: "  " }, "invalid_guardian_name"],
    [{ guardianName: "x".repeat(121) }, "invalid_guardian_name"], [{ birthDate: "2999-01-01" }, "invalid_birth_date"], [{ birthDate: "2015-02-30" }, "invalid_birth_date"],
    [{ state: "MH", city: "Jaipur" }, "invalid_location"], [{ state: "MH" }, "invalid_location"], [{ city: "Pune" }, "invalid_location"], [{ state: "MH", city: null }, "invalid_location"],
    [{ fatherName: "Someone" }, "bad_request"],
  ]) {
    for (const response of [await add("Wrong Child", phoneA, wrong), await call("PATCH", `${base}/${child.id}`, staff, wrong)]) {
      assert.deepEqual([response.statusCode, response.json()], [400, { error }], JSON.stringify(wrong));
    }
  }
  assert.deepEqual(await history(child.id), []);
  assert.equal((await call("PATCH", `${base}/${child.id}`, staff, { schoolClass: "1", state: null, city: null, gender: "male" })).statusCode, 200);
  assert.deepEqual(await history(child.id), [{
    changed_by: staff.id, changed_as: "staff", changes: { schoolClass: { old: "nursery_kg", new: "1" }, state: { old: "MH", new: null }, city: { old: "Pune", new: null } },
  }], "a value that stayed the same is not a change");
}));

test("a birth date tells two children apart only when both have one, or a person says so", () => withApp(async ({ call, staff, add }) => {
  const first = (await add("Aarav Shah", phoneA)).json().child;
  assert.deepEqual((await add("Aarav Shah", phoneA, { birthDate: "2015-03-01" })).json(), { error: "already_registered", child: first });
  assert.deepEqual((await add("Aarav Shah", phoneB, { birthDate: "2015-03-01" })).json(), { error: "same_name" }, "the question is asked with a birth date too");
  const second = await add("Aarav Shah", phoneA, { birthDate: "2015-03-01", allowSameName: true });
  assert.equal(second.statusCode, 201);
  assert.deepEqual((await add("Aarav Shah", phoneA, { birthDate: "2015-03-01", allowSameName: true })).json(), { error: "already_registered", child: second.json().child });
  assert.equal((await call("PATCH", `${base}/${first.id}`, staff, { birthDate: "2015-03-01" })).statusCode, 409);
  assert.equal((await call("PATCH", `${base}/${first.id}`, staff, { birthDate: "2013-03-01" })).statusCode, 200);
}));

test("a parent changes only the listed details, of only their own child", () => withApp(async ({ client, audit, call, staff, add, signIn, history }) => {
  const { child } = (await add("Aarav Shah", phoneA, details)).json();
  const twin = (await add("Diya Shah", phoneA, { birthDate: "2015-03-01" })).json().child;
  await add("Other Child", phoneB);
  const parent = await signIn(phoneA);
  const other = await signIn(phoneB);
  const path = `/parent${base}/${child.id}/details`;
  const read = async () => (await call("GET", path, parent)).json().child;

  const before = await read();
  assert.deepEqual(before, { id: child.id, shivirId: shivir, displayName: "Aarav Shah", photo: null, ...details });
  assert.ok(!JSON.stringify(before).includes("0161"));

  // A number is refused in every way, also next to an allowed field, and nothing of that request is saved.
  for (const payload of [
    { parentPhone: phoneB }, { parentPhone: phoneB, parentPhoneConfirmed: true }, { city: "Mumbai", state: "MH", parentPhone: phoneB }, { displayName: "New", guardianPhone: phoneB },
    { displayName: "New", groupId: null }, { displayName: "New", shivirId: randomUUID() }, { displayName: "New", id: randomUUID() }, { displayName: "New", photo: null }, {}, [], { displayName: null }, { displayName: 5 },
  ]) assert.equal((await call("PATCH", path, parent, payload)).statusCode, 400, JSON.stringify(payload));
  assert.equal((await call("PATCH", `${base}/${child.id}/parent-phone`, parent, { parentPhone: phoneB, parentPhoneConfirmed: true })).statusCode, 404);
  assert.equal((await call("PATCH", `${base}/${child.id}`, parent, { displayName: "Staff way" })).statusCode, 404);
  assert.deepEqual(await read(), before);
  const { rows: [{ phone }] } = await client.query("SELECT phone FROM child_parent_phone_access WHERE child_id = $1", [child.id]);
  assert.equal(phone, phoneA);

  // Nobody else gets in by this way, not even staff.
  for (const person of [other, staff]) {
    for (const response of [await call("GET", path, person), await call("PATCH", path, person, { displayName: "Not mine" })]) {
      assert.deepEqual([response.statusCode, response.json()], [404, { error: "not_found" }]);
    }
  }
  assert.equal((await call("PATCH", path, null, { displayName: "Nobody" })).statusCode, 401);
  assert.equal((await call("PATCH", path, parent, { displayName: "Elsewhere" }, { origin: "http://other.invalid" })).statusCode, 403);

  const next = { displayName: "Aarav S Shah", guardianName: "Ravi Shah", gender: "female", birthDate: "2014-01-02", schoolClass: "college", state: "RJ", city: "Jaipur" };
  assert.equal((await call("PATCH", path, parent, next)).statusCode, 200);
  assert.deepEqual(await read(), { ...before, ...next });
  assert.equal((await call("PATCH", path, parent, next)).statusCode, 200);
  assert.deepEqual(await history(child.id), [{
    changed_by: parent.id, changed_as: "parent",
    changes: Object.fromEntries(Object.entries(next).map(([key, value]) => [key, { old: { displayName: "Aarav Shah", ...details }[key], new: value }])),
  }], "saving the same again is not a change");

  // Another child in the way is not described to a parent.
  const taken = await call("PATCH", path, parent, { displayName: "Diya Shah", birthDate: "2015-03-01" });
  assert.deepEqual([taken.statusCode, taken.json()], [409, { error: "already_registered" }]);
  assert.ok(!taken.body.includes(twin.id));

  await audit.flush();
  const { rows } = await client.query("SELECT account_id, action FROM audit_events WHERE subject_id = $1 AND action = 'child_edit' AND outcome = 'success'", [child.id]);
  assert.deepEqual(rows, Array(2).fill({ account_id: parent.id, action: "child_edit" }));

  // The right ends with the link, and stops when the Shivir is archived.
  await client.query("UPDATE shivirs SET archived_at = now() WHERE id = $1", [shivir]);
  assert.equal((await call("GET", path, parent)).statusCode, 200);
  assert.equal((await call("PATCH", path, parent, { displayName: "Too late" })).statusCode, 404);
  await client.query("UPDATE shivirs SET archived_at = NULL WHERE id = $1", [shivir]);
  assert.equal((await call("PATCH", `${base}/${child.id}/parent-phone`, staff, { parentPhone: phoneB, parentPhoneConfirmed: true })).statusCode, 204);
  assert.equal((await call("PATCH", path, parent, { displayName: "No longer" })).statusCode, 404);
  assert.equal((await call("PATCH", path, other, { displayName: "Now mine" })).statusCode, 200);
}));

test("a child's photo is a small JPEG without hidden details, for staff and the child's parent only", () => withApp(async ({ client, audit, call, staff, add, signIn, upload, history }) => {
  const { child } = (await add("Aarav Shah", phoneA)).json();
  await add("Other Child", phoneB);
  const parent = await signIn(phoneA);
  const other = await signIn(phoneB);
  const path = `${base}/${child.id}/photo`;
  assert.equal((await call("GET", path, parent)).statusCode, 404);

  const saved = await upload(path, parent, fromPhone);
  assert.equal(saved.statusCode, 200);
  for (const person of [parent, staff]) {
    const shown = await call("GET", path, person);
    assert.deepEqual([shown.statusCode, shown.headers["content-type"], shown.headers["x-content-type-options"], shown.headers["cache-control"]], [200, "image/jpeg", "nosniff", "no-store"]);
    assert.ok(shown.rawPayload.equals(clean), "only the picture is kept");
  }
  assert.equal((await call("GET", `/parent${base}/${child.id}/details`, parent)).json().child.photo, saved.json().photo);

  for (const response of [await call("GET", path, other), await upload(path, other, clean), await call("POST", `${path}/remove`, other)]) assert.equal(response.statusCode, 404);
  assert.equal((await call("GET", path, null)).statusCode, 401);
  for (const [why, content] of Object.entries({
    "not a picture": Buffer.from("hello"), "a PNG": Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), "cut off": clean.subarray(0, -2),
    "no picture inside": Buffer.concat([start, end]), "too many pixels": Buffer.concat([start, frame(1025), ...drawing.slice(3), end]),
    "a part that is longer than the file": Buffer.concat([start, Buffer.from([0xff, 0xdb, 0xff, 0xff, 1])]),
  })) assert.deepEqual((await upload(path, parent, content)).json(), { error: "invalid_photo" }, why);
  assert.equal((await upload(path, parent, Buffer.alloc(512 * 1024 + 1, 1))).statusCode, 413);
  assert.equal((await call("POST", path, parent, "x", { "content-type": "image/png" })).statusCode, 415);

  const replaced = (await upload(path, staff, clean)).json().photo;
  assert.notEqual(replaced, saved.json().photo);
  assert.equal((await call("POST", `${path}/remove`, parent)).statusCode, 204);
  assert.equal((await call("POST", `${path}/remove`, parent)).statusCode, 204);
  assert.equal((await call("GET", path, parent)).statusCode, 404);
  assert.deepEqual((await history(child.id)).map(({ changed_as, changes }) => [changed_as, changes.photo]), [
    ["parent", { old: null, new: saved.json().photo }], ["staff", { old: saved.json().photo, new: replaced }], ["parent", { old: replaced, new: null }],
  ]);
  await audit.flush();
  assert.equal((await client.query("SELECT 1 FROM audit_events WHERE subject_id = $1 AND action = 'child_photo' AND outcome = 'success'", [child.id])).rowCount, 4);

  await upload(path, parent, clean);
  await client.query("DELETE FROM children WHERE id = $1", [child.id]);
  for (const table of ["child_photos", "child_changes"]) assert.equal((await client.query(`SELECT 1 FROM ${table}`)).rowCount, 0, `${table} leaves with the child`);
}));
