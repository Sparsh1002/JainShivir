import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import pg from "pg";
import { buildApp } from "../dist/app.js";
import { createAuthService } from "../dist/auth/service.js";
import { createChildAccess } from "../dist/children/access.js";
import { createProfiles, maxPhotoBytes } from "../dist/profile/service.js";
import { migrate, seed, withDatabase } from "./operations.mjs";

const origin = "http://127.0.0.1:3000";
const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from("sample")]);
const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from("sample")]);
const details = {
  displayName: "  Asha   Jain ", about: "Loves stavan", birthDate: "1990-04-12", state: "MH", city: "Pune", contactEmail: null, contactPhone: "+919876543210",
};

async function withProfiles(run) {
  const schema = `shivir_profile_${randomUUID().replaceAll("-", "")}`;
  await withDatabase(async (client) => {
    await client.query(`CREATE SCHEMA "${schema}"`);
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL || undefined, options: `-c search_path=${schema}` });
    const deliver = async () => {};
    const app = buildApp({
      webOrigins: [origin], auth: createAuthService(pool, deliver, { fixedDemoOtp: true, deliverPhone: deliver }),
      childAccess: createChildAccess(pool), profiles: createProfiles(pool),
    });
    const call = async (cookie, method, url, payload, status, headers = {}) => {
      const response = await app.inject({ method, url, payload, headers: { origin, ...(cookie && { cookie }), ...headers } });
      assert.equal(response.statusCode, status, `${method} ${url} -> ${response.statusCode} ${response.body.slice(0, 200)}`);
      return response;
    };
    const signIn = async (email) => {
      const { challengeId } = (await call(null, "POST", "/auth/otp/start", { email }, 202)).json();
      const response = await call(null, "POST", "/auth/otp/verify", { challengeId, code: "000000" }, 204);
      return [response.headers["set-cookie"]].flat().find((item) => item.startsWith("shivir_session=")).split(";")[0];
    };
    try {
      await migrate(client, schema);
      await seed(client, schema);
      await run({ schema, pool, call, signIn });
    } finally {
      await app.close();
      await pool.end();
      await client.query(`DROP SCHEMA "${schema}" CASCADE`);
    }
  });
}

test("people can edit only their own profile, photo, and devices", () => withProfiles(async ({ pool, call, signIn }) => {
  const phone = await signIn("organizer@example.test");
  const parent = await signIn("parent@example.test");

  await call(null, "GET", "/profile", undefined, 401);
  const before = (await call(phone, "GET", "/profile", undefined, 200)).json();
  assert.equal(before.email, "organizer@example.test");
  assert.equal(before.quizzesFinished, 0);
  assert.deepEqual([before.about, before.photo, before.avatar, before.city, before.otherSessions], ["", null, null, null, 0]);

  // A verified number wins over a typed one.
  assert.equal(before.phone, "+12025550114");
  assert.equal((await call(phone, "POST", "/profile", details, 200)).json().contactPhone, null);
  await pool.query("DELETE FROM auth_phone_identities WHERE phone = $1", [before.phone]);
  const saved = (await call(phone, "POST", "/profile", details, 200)).json();
  assert.equal(saved.displayName, "Asha Jain");
  assert.deepEqual([saved.birthDate, saved.state, saved.city, saved.contactPhone], ["1990-04-12", "MH", "Pune", "+919876543210"]);
  assert.equal((await call(phone, "GET", "/auth/session", undefined, 200)).json().user.displayName, "Asha Jain");
  assert.notEqual((await call(parent, "GET", "/profile", undefined, 200)).json().displayName, "Asha Jain");
  assert.equal((await call(phone, "GET", "/profile", undefined, 200)).json().phone, null, "a contact number must not become a way to sign in");

  // The email is already verified here, so an unverified one is not kept beside it.
  const other = (await call(phone, "POST", "/profile", { ...details, contactPhone: null, contactEmail: "other@example.com" }, 200)).json();
  assert.deepEqual([other.contactEmail, other.contactPhone, other.email], [null, null, "organizer@example.test"]);

  for (const [change, error] of [
    [{ displayName: "   " }, "invalid_name"], [{ about: "x".repeat(161) }, "invalid_about"],
    [{ birthDate: "2020-01-01" }, "invalid_birth_date"], [{ birthDate: "1990-02-31" }, "invalid_birth_date"],
    [{ city: "Jaipur" }, "invalid_location"], [{ city: null }, "invalid_location"], [{ contactPhone: "12" }, "invalid_phone"],
    [{ contactEmail: "nope" }, "invalid_email"], [{ displayName: null }, "bad_request"], [{ about: undefined }, "bad_request"],
  ]) {
    assert.equal((await call(phone, "POST", "/profile", { ...details, ...change }, 400)).json().error, error);
  }
  const cleared = (await call(phone, "POST", "/profile",
    { ...details, about: "", birthDate: null, state: null, city: null, contactPhone: null }, 200)).json();
  assert.deepEqual([cleared.about, cleared.birthDate, cleared.state, cleared.city], ["", null, null, null]);

  const upload = (cookie, content, status, type = "image/jpeg") => call(cookie, "POST", "/profile/photo", content, status, { "content-type": type });
  await call(phone, "GET", "/profile/photo", undefined, 404);
  const first = (await upload(phone, jpeg, 200)).json().photo;
  const shown = await call(phone, "GET", "/profile/photo", undefined, 200);
  assert.deepEqual(shown.rawPayload, jpeg);
  assert.deepEqual([shown.headers["content-type"], shown.headers["x-content-type-options"], shown.headers["cache-control"]], ["image/jpeg", "nosniff", "no-store"]);
  await call(parent, "GET", "/profile/photo", undefined, 404);
  assert.notEqual((await upload(phone, png, 200)).json().photo, first);
  assert.equal((await call(phone, "GET", "/profile/photo", undefined, 200)).headers["content-type"], "image/png");
  await upload(phone, Buffer.from("<svg onload=alert(1)>"), 400);
  await upload(phone, Buffer.concat([jpeg, Buffer.alloc(maxPhotoBytes)]), 413);
  await upload(phone, jpeg, 415, "image/svg+xml");
  await call(phone, "POST", "/profile/photo", jpeg, 403, { "content-type": "image/jpeg", origin: "https://elsewhere.test" });

  await call(phone, "POST", "/profile/avatar", { avatar: "woman-family-2-swastik-plain" }, 204);
  const drawn = (await call(phone, "GET", "/profile", undefined, 200)).json();
  assert.deepEqual([drawn.avatar, drawn.photo], ["woman-family-2-swastik-plain", null]);
  for (const avatar of ["swan-family", "letter-unknown", "woman-family", "woman-family-5-white-plain", "man-home-1-white-plain-x"]) await call(phone, "POST", "/profile/avatar", { avatar }, 400);
  await upload(phone, jpeg, 200);
  await call(phone, "POST", "/profile/photo/remove", undefined, 204);
  assert.equal((await call(phone, "GET", "/profile", undefined, 200)).json().avatar, "woman-family-2-swastik-plain");

  await pool.query("DELETE FROM auth_otp_challenges");
  const laptop = await signIn("organizer@example.test");
  assert.equal((await call(laptop, "GET", "/profile", undefined, 200)).json().otherSessions, 1);
  await call(null, "POST", "/auth/sign-out-others", undefined, 401);
  assert.deepEqual((await call(laptop, "POST", "/auth/sign-out-others", undefined, 200)).json(), { signedOut: 1 });
  await call(phone, "GET", "/profile", undefined, 401);
  await call(laptop, "GET", "/profile", undefined, 200);
  await call(parent, "GET", "/profile", undefined, 200);
}));

test("deleting an account removes the person everywhere and keeps what the Shivir needs", () => withProfiles(async ({ schema, pool, call, signIn }) => {
  const shivirId = "10000000-0000-4000-8000-000000000001";
  const childId = "30000000-0000-4000-8000-000000000001";
  const organizer = "20000000-0000-4000-8000-000000000001";
  const parent = "20000000-0000-4000-8000-000000000002";
  const [quiz, asked, room, document] = Array.from({ length: 4 }, () => randomUUID());
  const add = (table, row) => {
    const keys = Object.keys(row);
    return pool.query(`INSERT INTO ${table} (${keys.join(", ")}) VALUES (${keys.map((_, index) => `$${index + 1}`).join(", ")})`, Object.values(row));
  };
  // Every table that can point at a person gets a row, including tables added later.
  const { rows: links } = await pool.query(
    `SELECT DISTINCT conrelid::regclass::text AS name FROM pg_constraint WHERE contype = 'f' AND confrelid = 'accounts'::regclass`);
  const now = new Date();
  const day = "2026-12-09";
  const mark = { shivir_id: shivirId, event_date: day, child_id: childId, revision: 1 };
  await add("quizzes", { id: quiz, shivir_id: shivirId, mode: "live", title: "Vows", audience: "shivir", status: "published", opens_at: now, seconds_per_question: 10, created_by: organizer });
  await add("quiz_questions", { id: asked, quiz_id: quiz, position: 0, prompt: "First", options: ["A", "B"], correct_option: 0 });
  await add("live_sessions", { id: room, quiz_id: quiz, code: "123456", host_id: organizer, status: "finished", position: 0 });
  await add("library_documents", { id: document, shivir_id: shivirId, title: "Book", language: "en", category: "lesson", file_size: 1, uploaded_by: organizer, published_by: organizer });
  await add("notices", { shivir_id: shivirId, kind: "info", title: "Hello", created_by: organizer });
  await add("programme_items", { shivir_id: shivirId, event_date: day, starts_at: "09:00", title: "Pravachan", created_by: organizer });
  for (const [record, status] of [["attendance", "present"], ["tap", "upvas"]]) {
    await add(`${record}_marks`, { ...mark, status, updated_by: organizer, updated_at: now });
    await add(`${record}_changes`, { ...mark, status, changed_by: organizer, changed_at: now });
  }
  await add("child_parent_phone_access", { shivir_id: shivirId, child_id: childId, phone: "+12025550115", recorded_by: organizer, parent_account_id: parent });
  await add("staff_role_changes", { shivir_id: shivirId, assigned_to: parent, changed_by: organizer, role: "quiz_admin", action: "grant" });
  await add("staff_role_changes", { shivir_id: shivirId, assigned_to: organizer, changed_by: parent, role: "quiz_admin", action: "grant" });
  await add("child_changes", { shivir_id: shivirId, child_id: childId, changed_by: parent, changed_as: "parent", changes: '{"city": {"old": null, "new": "Pune"}}' });
  await add("shivir_changes", { shivir_id: shivirId, changed_by: organizer, action: "edit", details: "{}" });
  for (const account_id of [organizer, parent]) {
    const mine = { account_id };
    for (const table of ["platform_central_admins", "platform_quiz_admins", "platform_library_admins"]) await add(table, mine);
    await add("quiz_attempts", { ...mine, quiz_id: quiz });
    await add("quiz_answers", { ...mine, quiz_id: quiz, question_id: asked, option: 0, correct: true, points: 100 });
    await add("quiz_registrations", { ...mine, quiz_id: quiz });
    await add("live_players", { ...mine, session_id: room, alias: "Asha" });
    await add("live_answers", { ...mine, session_id: room, question_id: asked, option: 0, correct: true, points: 100 });
    await add("live_removals", { ...mine, session_id: room });
    await add("push_subscriptions", { ...mine, endpoint: `https://push.test/${account_id}`, p256dh: "key", auth: "auth", locale: "en" });
    await add("reminder_deliveries", { kind: "live", subject_id: quiz, endpoint: `https://push.test/${account_id}` });
    await add("personal_reminders", { ...mine, kind: "samayik", minute: 1, timezone: "Asia/Kolkata" });
    await add("companion_days", { ...mine, day });
    await add("companion_usage", { ...mine, kind: "chat", used: 1 });
    await add("companion_memory", { ...mine, topics: ["karma"], last_topic: "karma", call_name: "Remembered name" });
    await add("account_signup_acknowledgements", { ...mine, notice_version: "test" });
    await add("account_profiles", { ...mine, about: "Loves stavan" });
    await add("account_practice", { ...mine, sadhana_days: 0, jaap_days: 0 });
    await add("account_preferences", { ...mine, preferences: "{}", language: "en", theme: "light" });
    await add("account_photos", { ...mine, content_type: "image/jpeg", content: jpeg });
    await add("audit_events", { ...mine, shivir_id: shivirId, action: "quiz_add" });
    await add("usage_events", { ...mine, at: day, event: "page_opened", props: {} });
    await add("refused_child_links", { ...mine, shivir_id: shivirId, child_id: childId });
    await add("technical_records", { ...mine, at: day, source: "server", kind: "refused", fault: "0123456789abcdef" });
  }
  for (const account of [organizer, parent]) {
    await add("feedback", { account_id: account, client_id: randomUUID(), category: "idea", message: "Something personal", version: "dev", page: "home", device: "web", locale: "en", theme: "light" });
  }
  await add("platform_super_admins", { account_id: organizer });
  await add("parent_invitations", { code_hash: Buffer.alloc(32, 1), shivir_id: shivirId, child_id: childId, parent_email: "parent@example.test" });

  const remove = (cookie, status, body = { confirm: true }) => call(cookie, "POST", "/profile/delete", body, status);
  const cookies = { [organizer]: await signIn("organizer@example.test"), [parent]: await signIn("parent@example.test") };
  await call(cookies[parent], "POST", "/auth/phone/link/start", { phone: "+12025550199" }, 202);
  await remove(null, 401);
  for (const body of [{}, { confirm: false }, { confirm: "true" }]) await remove(cookies[parent], 400, body);
  assert.deepEqual((await remove(cookies[organizer], 409)).json(), { error: "last_super_admin" });
  await call(cookies[organizer], "GET", "/profile", undefined, 200);

  // A sign-in from eleven minutes ago is too old. A new code is enough.
  await pool.query("UPDATE auth_sessions SET expires_at = expires_at - interval '11 minutes' WHERE account_id = $1", [parent]);
  assert.deepEqual((await remove(cookies[parent], 403)).json(), { error: "reauth_required" });
  await pool.query("DELETE FROM auth_otp_challenges WHERE destination = 'parent@example.test'");
  const fresh = await signIn("parent@example.test");

  // Reads whole rows, so an id, address, or number left in any column of any table is found.
  const { rows: tables } = await pool.query("SELECT tablename AS name FROM pg_tables WHERE schemaname = $1", [schema]);
  const traces = async (...values) => {
    const found = [];
    for (const { name } of tables) {
      const { rowCount } = await pool.query(`SELECT 1 FROM "${name}" AS t WHERE t::text LIKE ANY($1)`, [values.map((value) => `%${value}%`)]);
      if (rowCount) found.push(name);
    }
    return found.sort();
  };
  const count = async (table) => (await pool.query(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n;
  const seen = await traces(organizer, parent);
  assert.deepEqual(links.map(({ name }) => name).filter((name) => !seen.includes(name)), [], "a table that points at accounts needs a row in this test");

  const gone = await remove(fresh, 204);
  assert.match([gone.headers["set-cookie"]].flat().join(), /shivir_session=;.*(Max-Age=0|Expires=Thu, 01 Jan 1970)/);
  for (const cookie of [fresh, cookies[parent]]) await call(cookie, "GET", "/profile", undefined, 401);
  assert.deepEqual(await traces(parent, "parent@example.test", "+12025550115", "+12025550199"), []);
  assert.equal(await count("children"), 2, "children belong to the Shivir");
  assert.deepEqual([await count("live_players"), await count("quiz_answers"), await count("audit_events")], [1, 1, 2], "other people's results stay");

  // With another super admin in place the first one can leave too, and shared work stays without a name.
  const next = randomUUID();
  await add("accounts", { id: next, display_name: "Next Admin" });
  await add("platform_super_admins", { account_id: next });
  await pool.query("UPDATE live_sessions SET status = 'reveal' WHERE id = $1", [room]);
  await remove(cookies[organizer], 204);
  assert.equal((await pool.query("SELECT status FROM live_sessions WHERE id = $1", [room])).rows[0].status, "reveal", "a live quiz goes on by itself without its host");
  assert.deepEqual(await traces(organizer, "organizer@example.test", "+12025550114"), []);
  for (const table of ["quizzes", "live_sessions", "library_documents", "notices", "attendance_marks", "attendance_changes", "tap_marks", "tap_changes", "shivir_changes"]) {
    assert.equal(await count(table), 1, table);
  }
  assert.deepEqual((await pool.query("SELECT assigned_to, changed_by FROM staff_role_changes")).rows, Array(2).fill({ assigned_to: null, changed_by: null }));
}));

test("two super admins cannot both leave at the same moment", () => withProfiles(async ({ pool }) => {
  const admins = [randomUUID(), randomUUID()];
  await pool.query("INSERT INTO accounts (id, display_name) SELECT id, 'Admin' FROM unnest($1::uuid[]) AS id", [admins]);
  await pool.query("INSERT INTO platform_super_admins (account_id) SELECT unnest($1::uuid[])", [admins]);
  const profiles = createProfiles(pool);
  assert.deepEqual((await Promise.all(admins.map((id) => profiles.remove(id)))).sort(), [false, true]);
}));
