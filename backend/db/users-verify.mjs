import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import pg from "pg";
import { buildApp } from "../dist/app.js";
import { createAttendance } from "../dist/attendance/service.js";
import { createAudit } from "../dist/audit/service.js";
import { createChildAccess } from "../dist/children/access.js";
import { createCompanion } from "../dist/companion/service.js";
import { createRosterExport } from "../dist/daily-roster/export.js";
import { createDashboard } from "../dist/dashboard/service.js";
import { createFeedback } from "../dist/feedback/service.js";
import { createLibrary } from "../dist/modules/library.js";
import { createLive } from "../dist/modules/live.js";
import { createNotices } from "../dist/modules/notices.js";
import { createQuizExport } from "../dist/modules/quiz-export.js";
import { createQuizzes } from "../dist/modules/quizzes.js";
import { createShivirAdmin } from "../dist/modules/shivirs.js";
import { createStandings } from "../dist/modules/standings.js";
import { createProgramme } from "../dist/programme/service.js";
import { createShivirSetup } from "../dist/shivir-setup/service.js";
import { createStaffAccess } from "../dist/staff-roles/service.js";
import { createTap } from "../dist/tap/service.js";
import { migrate, withDatabase } from "./operations.mjs";

const origin = "http://127.0.0.1:3000";
const names = ["Super Person", "Central Person", "Manager Person", "Asha Shah", "Bina Parent", "Quiz Person", "Library Person", "100% _Real_"];
const ids = names.map(() => randomUUID());
const [superAdmin, central, manager, asha, parent, quizAdmin, librarian, tricky] = ids;

const dayFrom = (days) => new Date(Date.now() + 5.5 * 3_600_000 + days * 86_400_000).toISOString().slice(0, 10);
const today = dayFrom(0);
const details = (name) => ({ name, place: null, startsOn: dayFrom(-1), endsOn: dayFrom(3) });
const quizDraft = (changes = {}) => ({
  mode: "scheduled", title: "Five vows", description: "", audience: "everyone",
  opensAt: new Date(Date.now() - 60_000).toISOString(), closesAt: new Date(Date.now() + 3_600_000).toISOString(),
  secondsPerQuestion: 10,
  questions: ["First", "Second"].map((prompt) => ({ prompt, options: ["One", "Two", "Three", "Four"], correctOption: 1, explanation: "Why" })),
  ...changes,
});
const notice = (shivirId) => ({ shivirId, kind: "info", title: "Pravachan at 8", body: "Main hall", eventAt: null, publishAt: null });
const video = (shivirId) => ({ shivirId, title: "Navkar meaning", language: "en", category: "lesson", link: "https://youtu.be/abcdefghijk" });

// Real sign-in is covered by the auth checks. Here the cookie names the account directly.
const auth = { mode: "local", getSession: async (token) => token ? { id: token, displayName: "Test" } : null };

// A schema of its own with people and no Shivir at all.
async function withUsers(run) {
  const schema = `shivir_users_${randomUUID().replaceAll("-", "")}`;
  await withDatabase(async (client) => {
    await client.query(`CREATE SCHEMA "${schema}"`);
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL || undefined, options: `-c search_path=${schema}` });
    const errors = [];
    const audit = createAudit(pool, (error) => errors.push(error));
    const app = buildApp({
      webOrigins: [origin], auth, childAccess: createChildAccess(pool), staffAccess: createStaffAccess(pool),
      attendance: createAttendance(pool), tap: createTap(pool), programme: createProgramme(pool), setup: createShivirSetup(pool),
      rosterExport: createRosterExport(pool), feedback: createFeedback(pool), companion: createCompanion(pool),
      modules: {
        shivirAdmin: createShivirAdmin(pool), library: createLibrary(pool), quizzes: createQuizzes(pool), quizExport: createQuizExport(pool),
        standings: createStandings(pool, 0), notices: createNotices(pool), live: createLive(pool, (error) => errors.push(error)),
        dashboard: createDashboard(pool, { logSchema: schema }), audit,
      },
    });
    try {
      await migrate(client, schema);
      await client.query("SELECT set_config('search_path', $1, false)", [schema]);
      await client.query("INSERT INTO accounts (id, display_name) SELECT * FROM unnest($1::uuid[], $2::text[])", [ids, names]);
      for (const [table, id] of [["super", superAdmin], ["central", central], ["quiz", quizAdmin], ["library", librarian]]) {
        await client.query(`INSERT INTO platform_${table}_admins (account_id) VALUES ($1)`, [id]);
      }
      await client.query("INSERT INTO auth_email_identities (email, account_id, verified_at) VALUES ('asha.shah@example.test', $1, now()), ('hidden@example.test', $2, NULL)", [asha, tricky]);
      await client.query("INSERT INTO auth_phone_identities (phone, account_id) VALUES ('+919876543210', $1)", [asha]);
      await client.query("INSERT INTO account_profiles (account_id, avatar) VALUES ($1, 'letter-home')", [asha]);

      const call = async (who, method, url, payload, status = 200) => {
        const response = await app.inject({ method, url, payload, headers: { origin, cookie: `shivir_session=${who}` } });
        assert.equal(response.statusCode, status, `${names[ids.indexOf(who)]}: ${method} ${url} -> ${response.statusCode} ${response.body.slice(0, 200)}`);
        return response.headers["content-type"]?.includes("json") ? response.json() : response.body;
      };
      const change = (who, target, role, action, status) => call(who, "POST", "/admin/platform-roles", { accountId: target, role, action }, status);
      const manage = (who, shivirId, target, action, status) => call(who, "POST", `/admin/shivirs/${shivirId}/staff-roles`, { accountId: target, role: "shivir_admin", action }, status);
      const users = (query = "", who = central, status) => call(who, "GET", `/admin/users${query && `?${new URLSearchParams(query)}`}`, undefined, status);
      const createShivir = async (who, name, managerId) => (await call(who, "POST", "/admin/shivir-details", { ...details(name), ...(managerId && { managerId }) }, 201)).id;
      await run({ call, change, manage, users, createShivir, client });
      await audit.flush();
      assert.deepEqual(errors, []);
    } finally {
      await app.close();
      await pool.end();
      await client.query(`DROP SCHEMA "${schema}" CASCADE`);
    }
  });
}

// Everything a Shivir's manager does there, start to finish.
async function runShivir(call, client, who, shivirId) {
  const at = `/shivirs/${shivirId}`;
  const { shivirs } = await call(who, "GET", "/shivirs");
  assert.ok(shivirs.some(({ id, roles }) => id === shivirId && roles.includes("shivir_admin")), "the organizer tools open for this Shivir");
  const phone = `+9198${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;
  const { child } = await call(who, "POST", `${at}/children`, { requestId: randomUUID(), displayName: `Child ${randomUUID().slice(0, 8)}`, parentPhone: phone, parentPhoneConfirmed: true }, 201);
  await call(who, "GET", `${at}/children`);
  await call(who, "GET", `${at}/children/${child.id}`);
  await call(who, "PATCH", `${at}/children/${child.id}/parent-phone`, { parentPhone: null }, 204);
  await call(who, "GET", `${at}/attendance/${today}`);
  await call(who, "PATCH", `${at}/attendance/${today}`, { marks: [{ childId: child.id, status: "present", expectedRevision: 0 }] });
  const { rows: [{ code }] } = await client.query("SELECT code FROM tap_types WHERE shivir_id IS NULL ORDER BY position LIMIT 1");
  await call(who, "GET", `${at}/tap/${today}`);
  await call(who, "PATCH", `${at}/tap/${today}`, { marks: [{ childId: child.id, status: code, expectedRevision: 0 }] });
  await call(who, "GET", `${at}/roster-export?from=${today}&to=${today}`);
  await call(who, "GET", `${at}/setup`);
  await call(who, "POST", `${at}/groups`, { name: `Group ${randomUUID().slice(0, 8)}` }, 201);
  const hour = String(Math.floor(Math.random() * 20)).padStart(2, "0");
  const item = await call(who, "POST", `${at}/programme`, { date: today, startsAt: `${hour}:${String(Math.floor(Math.random() * 60)).padStart(2, "0")}`, endsAt: null, title: `Puja ${randomUUID().slice(0, 8)}`, note: "" }, 201);
  await call(who, "POST", `/programme/${item.id}/remove`, undefined, 204);
  const posted = await call(who, "POST", "/notices", notice(shivirId), 201);
  await call(who, "POST", `/notices/${posted.id}/remove`, undefined, 204);
  await call(who, "GET", `/dashboard?shivirId=${shivirId}`);
  assert.ok((await call(who, "GET", "/library")).uploadScopes.some(({ id }) => id === shivirId));
  const book = await call(who, "POST", "/library/youtube", video(shivirId), 201);
  await call(who, "POST", `/library/${book.id}/publish`, { published: true }, 204);
  await call(who, "POST", `/library/${book.id}/remove`, undefined, 204);
  await call(who, "GET", `/admin/shivirs/${shivirId}/team`);
  await call(who, "PATCH", `/admin/shivir-details/${shivirId}`, details(`Renamed ${randomUUID().slice(0, 8)}`), 204);
  return child.id;
}

test("super admin and Central manager do everything in a Shivir they are not a member of", () => withUsers(async ({ call, manage, createShivir, client }) => {
  for (const who of [superAdmin, central]) {
    const shivirId = await createShivir(who, `Camp of ${names[ids.indexOf(who)]}`);
    await runShivir(call, client, who, shivirId);
    assert.equal((await client.query("SELECT 1 FROM memberships WHERE account_id = $1", [who])).rowCount, 0);
    assert.deepEqual(await manage(who, shivirId, manager, "grant"), { changed: true });
    assert.deepEqual(await manage(who, shivirId, manager, "revoke"), { changed: true });
    await call(who, "POST", "/notices", notice(null), 201);
    await call(who, "POST", `/admin/shivir-details/${shivirId}/archive`, { archived: true }, 204);
    // An archived Shivir is read only, also for them.
    await call(who, "POST", `/shivirs/${shivirId}/groups`, { name: "Late" }, 404);
    await call(who, "POST", `/admin/shivir-details/${shivirId}/archive`, { archived: false }, 204);
  }
}));

test("a Shivir manager does everything in their own Shivir and nothing anywhere else", () => withUsers(async ({ call, change, manage, createShivir, client }) => {
  const own = await createShivir(central, "Own", manager);
  const other = await createShivir(central, "Other");
  const theirs = await runShivir(call, client, central, other);
  await runShivir(call, client, manager, own);

  assert.deepEqual((await call(manager, "GET", "/shivirs")).shivirs.map(({ id }) => id), [own]);
  const at = `/shivirs/${other}`;
  const refused = [
    ["GET", `${at}/children`], ["GET", `${at}/children/${theirs}`], ["GET", `${at}/children/${theirs}/photo`],
    ["GET", `${at}/attendance/${today}`], ["PATCH", `${at}/attendance/${today}`, { marks: [{ childId: theirs, status: "absent", expectedRevision: 1 }] }],
    ["GET", `${at}/tap/${today}`], ["GET", `${at}/roster-export?from=${today}&to=${today}`], ["GET", `${at}/setup`], ["POST", `${at}/groups`, { name: "Mine" }],
    ["POST", `${at}/programme`, { date: today, startsAt: "06:00", endsAt: null, title: "Puja", note: "" }],
    ["POST", "/notices", notice(other)], ["POST", "/notices", notice(null)], ["GET", `/dashboard?shivirId=${other}`],
    ["POST", "/library/youtube", video(other)], ["GET", `/admin/shivirs/${other}/team`],
    ["PATCH", `/admin/shivir-details/${other}`, details("Mine")], ["POST", `/admin/shivir-details/${other}/archive`, { archived: true }],
    // Also not allowed anywhere: a new Shivir, a quiz, and archiving their own.
    ["POST", "/admin/shivir-details", details("New")], ["POST", "/quiz-admin", quizDraft()],
    ["POST", `/admin/shivir-details/${own}/archive`, { archived: true }],
  ];
  for (const [method, url, payload] of refused) await call(manager, method, url, payload, 404);
  assert.deepEqual(await call(manager, "GET", "/quiz-admin"), { modes: [], quizzes: [] });
  const list = await call(manager, "GET", "/admin/shivir-details");
  assert.deepEqual([list.canCreate, list.shivirs.map(({ id, canArchive }) => [id, canArchive])], [false, [[own, false]]]);

  // Managers are not theirs to choose, not even in their own Shivir.
  for (const shivirId of [own, other]) {
    await manage(manager, shivirId, asha, "grant", 404);
    await manage(manager, shivirId, manager, "revoke", 404);
  }
  await change(manager, asha, "quiz_admin", "grant", 403);
  assert.deepEqual((await call(manager, "GET", "/admin/shivirs")).shivirs.map(({ id, roles }) => [id, roles]), [[own, []]]);
  assert.deepEqual((await call(manager, "GET", `/admin/shivirs/${own}/team`)).people.map(({ id, removable }) => [id, removable]), [[manager, []]]);
  for (const url of ["/admin/users", "/admin/people?q=Asha", "/admin/activity"]) await call(manager, "GET", url, undefined, 404);
}));

test("super admin and Central manager create and run quizzes, live ones too", () => withUsers(async ({ call }) => {
  for (const who of [superAdmin, central]) {
    assert.deepEqual((await call(who, "GET", "/quiz-admin")).modes, ["scheduled", "live"]);
    // It opens later, so it can still be taken back.
    const later = { opensAt: new Date(Date.now() + 3_600_000).toISOString(), closesAt: new Date(Date.now() + 7_200_000).toISOString() };
    const { id } = await call(who, "POST", "/quiz-admin", quizDraft(later), 201);
    const saved = await call(who, "GET", `/quiz-admin/${id}`);
    await call(who, "PATCH", `/quiz-admin/${id}`, quizDraft({ ...later, title: "Changed", revision: saved.revision }));
    await call(who, "POST", `/quiz-admin/${id}/status`, { action: "publish" }, 204);
    await call(who, "GET", `/quiz-admin/${id}/results`);
    await call(who, "GET", `/quiz-admin/${id}/export`);
    await call(who, "POST", `/quiz-admin/${id}/status`, { action: "unpublish" }, 204);
    await call(who, "POST", `/quiz-admin/${id}/status`, { action: "cancel" }, 204);

    const live = await call(who, "POST", "/quiz-admin", quizDraft({ mode: "live", closesAt: null, title: "Live vows", shuffleOptions: false }), 201);
    await call(who, "POST", `/quiz-admin/${live.id}/status`, { action: "publish" }, 204);
    const room = await call(who, "POST", "/live", { quizId: live.id }, 201);
    assert.equal((await call(who, "GET", `/live/${room.id}`)).host, true);
    await call(who, "POST", `/live/${room.id}/control`, { action: "cancel", version: 1 }, 204);
    await call(who, "POST", "/quiz-admin/suggest", { locale: "en", topic: "", count: 1 });
  }
}));

test("who may give which role", () => withUsers(async ({ call, change, manage, createShivir, users }) => {
  const shivirId = await createShivir(superAdmin, "Camp");
  // A Central manager gives and takes quiz admin, library admin, and Shivir manager.
  for (const role of ["quiz_admin", "library_admin"]) {
    assert.deepEqual(await change(central, asha, role, "grant"), { changed: true });
    assert.deepEqual(await change(central, asha, role, "grant"), { changed: false });
    assert.deepEqual(await change(central, asha, role, "revoke"), { changed: true });
  }
  assert.deepEqual(await manage(central, shivirId, asha, "grant"), { changed: true });
  assert.deepEqual(await manage(central, shivirId, asha, "revoke"), { changed: true });

  // Only a super admin makes or removes a Central manager.
  assert.deepEqual(await change(central, asha, "central_admin", "grant", 403), { error: "forbidden" });
  await change(superAdmin, asha, "central_admin", "grant");
  await change(central, asha, "central_admin", "revoke", 403);
  assert.deepEqual(await change(asha, parent, "quiz_admin", "grant"), { changed: true });
  await change(superAdmin, asha, "central_admin", "revoke");
  await change(asha, parent, "quiz_admin", "revoke", 403);

  // Nobody changes their own roles or a super admin's.
  for (const role of ["quiz_admin", "library_admin"]) {
    assert.deepEqual(await change(central, central, role, "grant", 403), { error: "self_change" });
    assert.deepEqual(await change(central, superAdmin, role, "grant", 403), { error: "forbidden" });
  }
  assert.deepEqual(await manage(central, shivirId, central, "grant", 403), { error: "self_change" });
  assert.deepEqual(await manage(central, shivirId, superAdmin, "grant", 403), { error: "forbidden" });
  await call(central, "POST", "/admin/shivir-details", { ...details("No"), managerId: superAdmin }, 400);
  await change(superAdmin, superAdmin, "central_admin", "grant", 403);
  // These are not roles for the whole app.
  await change(superAdmin, asha, "super_admin", "grant", 400);
  await change(superAdmin, asha, "shivir_admin", "grant", 400);
  await change(superAdmin, randomUUID(), "quiz_admin", "grant", 404);

  for (const who of [asha, parent, quizAdmin, librarian, manager]) assert.deepEqual(await users("", who, 404), { error: "not_found" });
  await users("", superAdmin);
}));

test("the activity log and feedback are for super admins only", () => withUsers(async ({ call }) => {
  await call(superAdmin, "GET", "/admin/activity");
  await call(superAdmin, "GET", "/admin/feedback");
  assert.deepEqual(await call(superAdmin, "GET", "/feedback/access"), { canRead: true });
  for (const who of [central, manager, quizAdmin, librarian, asha]) {
    await call(who, "GET", "/admin/activity", undefined, 404);
    await call(who, "GET", "/admin/feedback", undefined, 404);
    assert.deepEqual(await call(who, "GET", "/feedback/access"), { canRead: false });
  }
}));

test("the user list: counts, filters, Shivirs managed, search, pages, and hidden addresses", () => withUsers(async ({ call, manage, createShivir, users, client }) => {
  const first = await createShivir(superAdmin, "Alpha", manager);
  const second = await createShivir(superAdmin, "Beta", manager);
  const counts = { total: 8, super: 1, central: 1, shivirAdmins: 1, quizAdmins: 1, libraryAdmins: 1, normal: 3 };
  const all = await users();
  assert.deepEqual([all.total, all.page, all.pageSize, all.counts], [8, 1, 12, counts], "one person with two Shivirs is one manager");
  assert.deepEqual(all.users.map(({ name }) => name), ["100% _Real_", "Asha Shah", "Bina Parent", "Central Person", "Library Person", "Manager Person", "Quiz Person", "Super Person"]);
  assert.deepEqual(all.users[1], {
    id: asha, name: "Asha Shah", self: false, superAdmin: false, shivirs: [], avatar: "letter-home", roles: [], email: "as***@example.test", phone: "+91***10",
  });
  assert.deepEqual(all.users[5].shivirs, [{ id: first, name: "Alpha", archived: false }, { id: second, name: "Beta", archived: false }]);
  assert.deepEqual(all.users.filter(({ self }) => self).map(({ id }) => id), [central]);
  assert.deepEqual(all.users.filter(({ superAdmin }) => superAdmin).map(({ id }) => id), [superAdmin]);
  assert.doesNotMatch(JSON.stringify(all), /9876543210|asha\.shah|hidden/);

  const found = async (q) => (await users({ q })).users.map(({ id }) => id);
  for (const q of ["asha", "  SHAH@EXAMPLE ", "98765 43210", "098765 43210", "+91 98765-43210", "3210"]) assert.deepEqual(await found(q), [asha], q);
  for (const q of ["321", "hidden@", "\\", "asha 3210", "x1234"]) assert.deepEqual(await found(q), [], q);
  for (const q of ["%", "_", "0% _r"]) assert.deepEqual(await found(q), [tricky], q);
  assert.deepEqual((await users({ q: "person", role: "normal" })).users.map(({ id }) => id), []);
  for (const [role, total] of [["super", 1], ["central_admin", 1], ["shivir_admin", 1], ["quiz_admin", 1], ["library_admin", 1], ["normal", 3], ["all", 8]]) {
    const page = await users({ role });
    assert.deepEqual([page.total, page.counts], [total, counts], `${role}: the counts stay those of the whole app`);
  }

  // An archived Shivir is still listed, so its manager can be taken off it.
  await call(central, "POST", `/admin/shivir-details/${second}/archive`, { archived: true }, 204);
  assert.deepEqual((await users({ role: "shivir_admin" })).users[0].shivirs.map(({ name, archived }) => [name, archived]), [["Alpha", false], ["Beta", true]]);
  assert.deepEqual(await manage(central, second, manager, "revoke"), { changed: true });
  assert.deepEqual((await users({ role: "shivir_admin" })).users[0].shivirs.map(({ name }) => name), ["Alpha"]);

  await client.query("INSERT INTO accounts (id, display_name) SELECT gen_random_uuid(), 'Zed ' || lpad(n::text, 2, '0') FROM generate_series(1, 20) n");
  const third = await users({ page: 3 });
  assert.deepEqual([third.total, third.page, third.users.map(({ name }) => name)], [28, 3, ["Zed 17", "Zed 18", "Zed 19", "Zed 20"]]);
  const past = await users({ page: 99 });
  assert.deepEqual([past.page, past.users.length], [3, 4], "a page past the end shows the last one");
  const wider = await users({ page: 2, pageSize: 24 });
  assert.deepEqual([wider.users.length, wider.pageSize], [4, 24]);
  assert.deepEqual([(await users({ pageSize: 48 })).users.length, (await users({ q: "nobody", page: 4 })).page], [28, 1]);
  for (const query of [{ pageSize: 10 }, { pageSize: 1000 }, { page: 0 }, { role: "parent" }, { q: "a".repeat(81) }]) await users(query, central, 400);

  // The one-person search keeps wildcards as typed text too.
  const people = async (q) => (await call(central, "GET", `/admin/people?${new URLSearchParams({ q })}`)).people.map(({ id }) => id);
  assert.deepEqual([await people("%%%"), await people("___"), await people("0% _")], [[], [], [tricky]]);
}));
