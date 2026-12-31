import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import pg from "pg";
import { buildApp } from "../dist/app.js";
import { createAttendance } from "../dist/attendance/service.js";
import { createChildAccess } from "../dist/children/access.js";
import { createLibrary } from "../dist/modules/library.js";
import { createLive } from "../dist/modules/live.js";
import { createQuizExport } from "../dist/modules/quiz-export.js";
import { createQuizzes } from "../dist/modules/quizzes.js";
import { createReminders } from "../dist/modules/reminders.js";
import { createShivirAdmin } from "../dist/modules/shivirs.js";
import { createCompanion } from "../dist/companion/service.js";
import { areaOf, auditActions, createAudit } from "../dist/audit/service.js";
import { fileType, youtubeId } from "../dist/modules/library.js";
import { createNotices } from "../dist/modules/notices.js";
import { createStandings, csvCell, rankStandings } from "../dist/modules/standings.js";
import { createParentLinks } from "../dist/parent-links/service.js";
import { createProfiles } from "../dist/profile/service.js";
import { createStaffAccess } from "../dist/staff-roles/service.js";
import { createTap } from "../dist/tap/service.js";
import { migrate, seed, withDatabase } from "./operations.mjs";

const origin = "http://127.0.0.1:3000";
const shivirId = "10000000-0000-4000-8000-000000000001";
const otherShivirId = "10000000-0000-4000-8000-000000000002";
const organizer = "20000000-0000-4000-8000-000000000001";
const parent = "20000000-0000-4000-8000-000000000002";
const childId = "30000000-0000-4000-8000-000000000001";
const [superAdmin, shivirAdminId, quizAdmin, liveHost, outsider, playerTwo, playerThree, central] = Array.from({ length: 8 }, () => randomUUID());

// Real sign-in is covered by the auth checks. Here the cookie names the account directly.
const auth = { mode: "local", getSession: async (token) => token ? { id: token, displayName: "Test" } : null };

async function withModules(run) {
  const schema = `shivir_modules_${randomUUID().replaceAll("-", "")}`;
  await withDatabase(async (client) => {
    await client.query(`CREATE SCHEMA "${schema}"`);
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL || undefined, options: `-c search_path=${schema}` });
    const sent = [];
    const errors = [];
    const reminders = createReminders(pool, "test-key", async (subscription, payload) => {
      if (subscription.endpoint.endsWith("/gone")) throw Object.assign(new Error("gone"), { statusCode: 410 });
      sent.push({ endpoint: subscription.endpoint, ...JSON.parse(payload) });
    });
    const audit = createAudit(pool, (error) => errors.push(error));
    const makeApp = () => buildApp({
      webOrigins: [origin], auth, childAccess: createChildAccess(pool), attendance: createAttendance(pool),
      staffAccess: createStaffAccess(pool), companion: createCompanion(pool), parentLinks: createParentLinks(pool), tap: createTap(pool), profiles: createProfiles(pool),
      modules: {
        shivirAdmin: createShivirAdmin(pool), library: createLibrary(pool), quizzes: createQuizzes(pool), quizExport: createQuizExport(pool),
        standings: createStandings(pool, 0), notices: createNotices(pool), audit,
        live: createLive(pool, (error) => errors.push(error)), reminders,
      },
    });
    const app = makeApp();
    const second = makeApp();
    try {
      await migrate(client, schema);
      await seed(client, schema);
      await client.query("SELECT set_config('search_path', $1, false)", [schema]);
      await client.query("INSERT INTO accounts (id, display_name) SELECT id, 'Person ' || n FROM unnest($1::uuid[]) WITH ORDINALITY AS t(id, n)",
        [[superAdmin, shivirAdminId, quizAdmin, liveHost, outsider, playerTwo, playerThree, central]]);
      await client.query("INSERT INTO platform_super_admins (account_id) VALUES ($1)", [superAdmin]);
      await client.query("INSERT INTO platform_central_admins (account_id) VALUES ($1)", [central]);
      await client.query(`INSERT INTO memberships (shivir_id, account_id, role) VALUES
        ($1, $2, 'shivir_admin'), ($1, $3, 'parent'), ($1, $4, 'parent')`,
      [shivirId, shivirAdminId, playerTwo, playerThree]);
      // Quiz power belongs to the whole app. A quiz admin makes and hosts both kinds.
      await client.query("INSERT INTO platform_quiz_admins (account_id) VALUES ($1), ($2)", [quizAdmin, liveHost]);

      const call = async (who, method, url, payload, { status, headers = {}, target = app } = {}) => {
        const response = await target.inject({ method, url, payload, headers: { origin, cookie: `shivir_session=${who}`, ...headers } });
        if (status) assert.equal(response.statusCode, status, `${method} ${url} -> ${response.statusCode} ${response.body.slice(0, 200)}`);
        const json = response.headers["content-type"]?.includes("json");
        return { status: response.statusCode, headers: response.headers, raw: response.rawPayload, data: json ? response.json() : null };
      };
      await run({ app, second, call, schema, client, pool, reminders, sent, errors });
      assert.deepEqual(errors, []);
    } finally {
      await Promise.all([app.close(), second.close()]);
      await pool.end();
      await client.query(`DROP SCHEMA "${schema}" CASCADE`);
    }
  });
}

const question = (prompt, correctOption = 1, options = ["One", "Two", "Three", "Four"]) =>
  ({ prompt, options, correctOption, explanation: `Why: ${prompt}` });
// Where this player sees an option. Each player has their own order.
const pick = ({ options }, text) => options.indexOf(text);
const draft = (changes = {}) => ({
  mode: "scheduled", title: "Five vows", description: "", audience: "everyone",
  opensAt: new Date(Date.now() - 60_000).toISOString(), closesAt: new Date(Date.now() + 3_600_000).toISOString(),
  secondsPerQuestion: 10, questions: [question("First"), question("Second")], ...changes,
});
const notice = (changes = {}) => ({ shivirId, kind: "info", title: "Pravachan at 8", body: "Main hall", eventAt: null, publishAt: null, ...changes });
const book = { shivirId, title: "Navkar meaning", language: "en", category: "lesson" };
const liveDraft = (changes = {}) => draft({ mode: "live", closesAt: null, title: "Live vows", shuffleOptions: false, ...changes });
// Publishes a quiz and lets people in with its code, the way they would type it.
const publish = async (call, staff, id, guests = []) => {
  await call(staff, "POST", `/quiz-admin/${id}/status`, { action: "publish" }, { status: 204 });
  const { joinCode } = (await call(staff, "GET", "/quiz-admin")).data.quizzes.find((quiz) => quiz.id === id);
  for (const who of guests) assert.deepEqual((await call(who, "POST", "/live/join", { code: joinCode }, { status: 200 })).data, { quizId: id });
  return joinCode;
};

// Every staff route against every kind of account. A route that is not yours answers exactly like one that does not exist.
test("roles: each staff route opens only for the roles that own it", () => withModules(async ({ call }) => {
  const people = { superAdmin, central, shivirAdmin: shivirAdminId, organizer, quizAdmin, liveHost, parent, outsider };
  // Central managers open everything here except the activity log.
  const top = ["superAdmin", "central"];
  const camps = [...top, "shivirAdmin", "organizer"];
  const quizStaff = [...top, "quizAdmin", "liveHost"];
  const { data: quiz } = await call(quizAdmin, "POST", "/quiz-admin", draft(), { status: 201 });
  const { data: live } = await call(liveHost, "POST", "/quiz-admin", liveDraft(), { status: 201 });
  const role = (name) => ({ email: "nobody@example.test", role: name, action: "revoke" });
  const camp = `/shivirs/${shivirId}`;
  const routes = [
    ["GET", `${camp}/children`, undefined, camps],
    ["GET", `${camp}/children/${childId}`, undefined, [...camps, "parent"]],
    ["GET", `${camp}/attendance/2026-12-09`, undefined, camps],
    ["GET", `/admin/shivirs/${shivirId}/team`, undefined, camps],
    ["GET", `/admin/shivirs/${otherShivirId}/team`, undefined, top],
    ["POST", `/admin/shivirs/${shivirId}/staff-roles`, role("shivir_admin"), top, "account_not_found"],
    ["POST", `/admin/shivirs/${otherShivirId}/staff-roles`, role("shivir_admin"), top, "account_not_found"],
    ["PATCH", `/admin/shivir-details/${shivirId}`, { name: "Camp", place: null, startsOn: null, endsOn: null }, camps],
    ["GET", `/quiz-admin/${quiz.id}`, undefined, quizStaff],
    ["GET", `/quiz-admin/${quiz.id}/results`, undefined, quizStaff],
    ["GET", `/quiz-admin/${quiz.id}/export`, undefined, quizStaff],
    ["GET", `/quiz-admin/${live.id}/export`, undefined, quizStaff],
    ["GET", "/admin/activity", undefined, ["superAdmin"]],
    ["POST", "/notices", notice(), camps],
    ["POST", "/notices", notice({ shivirId: null }), top],
    ["POST", "/notices", notice({ shivirId: otherShivirId }), top],
    ["POST", "/library/youtube", { ...book, link: "https://youtu.be/abcdefghijk" }, camps],
    ["GET", `/quiz-admin/${live.id}`, undefined, quizStaff],
    ["GET", `/quiz-admin/${live.id}/results`, undefined, quizStaff],
    ["POST", "/quiz-admin/suggest", { locale: "en", topic: "", count: 1 }, quizStaff],
    ["POST", "/live", { quizId: live.id }, []],
  ];
  for (const [method, url, payload, allowed, reached] of routes) {
    for (const [name, who] of Object.entries(people)) {
      const { status, data } = await call(who, method, url, payload);
      const open = status < 300 || Boolean(reached && data?.error === reached);
      assert.equal(open, allowed.includes(name), `${name} ${method} ${url} -> ${status} ${JSON.stringify(data)}`);
      if (!open) assert.deepEqual([status, data], [404, { error: "not_found" }], `${name} ${method} ${url}`);
    }
  }
  assert.deepEqual((await call(parent, "GET", "/quiz-admin")).data, { modes: [], quizzes: [] });
  assert.deepEqual((await call(parent, "GET", "/admin/shivirs")).data, { shivirs: [] });
}));

test("activity log: every change has a name and an area, refused attempts are kept, and typed text never is", () => withModules(async ({ app, call, client }) => {
  await app.ready();
  const routes = [];
  const parents = [];
  for (const line of app.printRoutes({ commonPrefix: false }).split("\n")) {
    const match = /^((?:│ {3}| {4})*)[├└]── (\S+) \(([^)]+)\)|^((?:│ {3}| {4})*)[├└]── (\S+)/.exec(line);
    if (!match) continue;
    const depth = (match[1] ?? match[4]).length / 4;
    parents[depth] = match[2] ?? match[5];
    const url = parents.slice(0, depth + 1).join("");
    for (const method of (match[3] ?? "").split(", ")) if (["POST", "PATCH", "DELETE", "PUT"].includes(method)) routes.push(`${method} ${url}`);
  }
  assert.ok(routes.length > 35, `${routes.length} routes`);
  const normal = (route) => route.replace(/:\w+/g, ":");
  const known = new Set(Object.keys(auditActions).map(normal));
  assert.deepEqual(routes.filter((route) => !known.has(normal(route))), [], "a route that changes something needs a name in auditActions");
  assert.deepEqual(Object.values(auditActions).filter((action) => action && action !== "activity_open" && areaOf(action) === "other"), [], "every action belongs to a part of the app");

  const log = async (query = "") => (await call(superAdmin, "GET", `/admin/activity${query}`, undefined, { status: 200 })).data;
  const shown = (events) => events.map(({ action, outcome, target }) => [action, outcome, target]);
  const { data: { id } } = await call(quizAdmin, "POST", "/quiz-admin", draft({ title: "Secret title" }), { status: 201 });
  await call(quizAdmin, "GET", `/quiz-admin/${id}/export`, undefined, { status: 200 });
  await call(outsider, "GET", `/quiz-admin/${id}/export`, undefined, { status: 404 });
  await call(outsider, "GET", `/quiz-admin/${id}/export`, undefined, { status: 404 });
  await call(superAdmin, "POST", "/notices", notice({ shivirId: null }), { status: 201 });
  await call(shivirAdminId, "GET", "/admin/activity", undefined, { status: 404 });
  const all = await log();
  assert.deepEqual(shown(all.events), [
    ["activity_open", "denied", null], ["notice_add", "success", "Pravachan at 8"], ["quiz_export", "denied", "Secret title"],
    ["quiz_export", "success", "Secret title"], ["quiz_add", "success", "Secret title"],
  ], "a repeated refused attempt is written once, and a new item is named");
  assert.deepEqual([all.total, all.page, all.pageSize], [5, 1, 25]);
  assert.ok(all.options.actions.some(({ code, area }) => code === "quiz_add" && area === "quizzes"));

  // Who was given which role. The address or number typed to find the person is never saved.
  await client.query("INSERT INTO auth_email_identities (email, account_id, verified_at) VALUES ('friend@example.test', $1, now())", [outsider]);
  await client.query("INSERT INTO auth_phone_identities (phone, account_id) VALUES ('+919812345678', $1)", [playerTwo]);
  await call(superAdmin, "POST", "/admin/platform-roles", { email: "Friend@Example.test", role: "library_admin", action: "grant" }, { status: 200 });
  await call(superAdmin, "POST", "/admin/platform-roles", { phone: "+919812345678", role: "library_admin", action: "grant" }, { status: 200 });
  await call(superAdmin, "POST", `/admin/shivirs/${shivirId}/staff-roles`, { accountId: playerThree, role: "shivir_admin", action: "grant" }, { status: 200 });
  const roleRows = (await log("?action=staff_change")).events;
  assert.deepEqual(roleRows.map(({ detail, target, area }) => [detail, target, area]),
    [["grant:shivir_admin", "Person 7", "people"], ["grant:library_admin", "Person 6", "people"], ["grant:library_admin", "Person 5", "people"]]);
  assert.equal(roleRows[0].shivirName !== null && roleRows[1].shivirName === null, true);

  const { data: posted } = await call(organizer, "POST", "/notices", notice(), { status: 201 });
  await call(organizer, "POST", `/notices/${posted.id}/remove`, undefined, { status: 204 });
  const [removed] = (await log("?pageSize=10")).events.filter(({ action }) => action === "notice_remove");
  assert.ok(removed.shivirName, "a deleted notice keeps its Shivir");

  await call(shivirAdminId, "GET", `/shivirs/${shivirId}/children/${childId}`, undefined, { status: 200 });
  const { rows: [{ display_name: childName }] } = await client.query("SELECT display_name FROM children WHERE id = $1", [childId]);
  assert.equal((await log(`?action=child_open&q=${encodeURIComponent(childName)}`)).events[0].target, childName, "a child is found by name");

  // Saving the same reminder again is not news. Turning it on and off is.
  const device = { endpoint: "https://fcm.googleapis.com/fcm/send/audit", p256dh: "key", auth: "secret", locale: "en" };
  for (let times = 0; times < 2; times++) await call(parent, "POST", "/reminders/subscribe", device, { status: 204 });
  for (let times = 0; times < 2; times++) await call(parent, "POST", "/reminders/unsubscribe", { endpoint: device.endpoint }, { status: 204 });
  assert.deepEqual((await log("?area=account")).events.map(({ action }) => action), ["reminder_unsubscribe", "reminder_subscribe"]);

  // Search, filters, and pages.
  const found = async (query) => (await log(query)).total;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  assert.equal(await found("?q=secret%20tit"), 3);
  assert.equal(await found("?q=friend%40example"), 2, "what that person did, and what was done to them");
  assert.equal(await found("?q=98123%2045678"), 1);
  assert.equal(await found("?q=%25"), 0, "a percent sign is only a percent sign");
  assert.ok(await found("?q=person%205&outcome=denied") >= 1);
  assert.equal(await found("?area=quizzes&outcome=denied"), 1);
  assert.equal(await found("?area=quizzes&action=notice_add"), 0);
  assert.equal(await found("?to=2020-01-01"), 0);
  assert.equal(await found(`?from=${today}&to=${today}`), await found(""));
  for (const bad of ["?pageSize=11", "?page=0", "?action=nothing", "?from=2026-02-30", "?from=2026-03-02&to=2026-03-01"]) {
    await call(superAdmin, "GET", `/admin/activity${bad}`, undefined, { status: 400 });
  }
  await client.query("INSERT INTO audit_events (action) SELECT 'sign_out' FROM generate_series(1, 25)");
  const first = await log("?pageSize=10");
  await client.query("INSERT INTO audit_events (action) VALUES ('sign_up')");
  const second = await log(`?pageSize=10&page=2&until=${first.until}`);
  assert.equal(second.total, first.total, "new entries do not move the pages");
  assert.ok(BigInt(second.events[0].id) < BigInt(first.events.at(-1).id));
  const last = await log(`?pageSize=10&page=999&until=${first.until}`);
  assert.equal(last.page, Math.ceil(first.total / 10));

  const { rows } = await client.query("SELECT * FROM audit_events");
  assert.doesNotMatch(JSON.stringify(rows), /Secret|Pravachan|@|9812345678|fcm\.googleapis/i);
}));

test("notices: scope, schedule, and removal", () => withModules(async ({ call }) => {
  const list = async (who) => (await call(who, "GET", "/notices", undefined, { status: 200 })).data;
  const later = (ms) => new Date(Date.now() + ms).toISOString();
  const { data: { id } } = await call(organizer, "POST", "/notices", notice(), { status: 201 });
  await call(organizer, "POST", "/notices", notice({ title: "Later", publishAt: later(3_600_000) }), { status: 201 });
  await call(superAdmin, "POST", "/notices", notice({ shivirId: null, title: "All", kind: "event", eventAt: later(7_200_000) }), { status: 201 });
  await call(organizer, "POST", "/notices", notice({ kind: "event" }), { status: 400 });
  await call(organizer, "POST", "/notices", notice({ kind: "event", eventAt: later(1_000), publishAt: later(5_000) }), { status: 400 });
  assert.deepEqual((await list(parent)).notices.map(({ title, canRemove }) => [title, canRemove]), [["All", false], ["Pravachan at 8", false]]);
  assert.deepEqual((await list(outsider)).notices.map(({ title }) => title), ["All"]);
  assert.deepEqual((await list(organizer)).notices.map(({ title, scheduled }) => [title, scheduled]), [["Later", true], ["All", false], ["Pravachan at 8", false]]);
  assert.deepEqual([(await list(parent)).scopes, (await list(organizer)).scopes.map((scope) => scope.id)], [[], [shivirId]]);
  await call(parent, "POST", `/notices/${id}/remove`, undefined, { status: 404 });
  await call(organizer, "POST", `/notices/${id}/remove`, undefined, { status: 204 });
}));

test("library videos: files are checked by content, read in parts, and YouTube links are reduced to an id", () => withModules(async ({ call }) => {
  for (const link of ["https://www.youtube.com/watch?v=abcdefghijk&t=4", "https://youtu.be/abcdefghijk?si=x", "https://youtube.com/shorts/abcdefghijk"]) assert.equal(youtubeId(link), "abcdefghijk");
  for (const link of ["http://youtu.be/abcdefghijk", "https://evil.test/watch?v=abcdefghijk", "https://youtube.com.evil.test/watch?v=abcdefghijk", "javascript:alert(1)", "https://youtu.be/a\"b"]) assert.equal(youtubeId(link), null);
  const video = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypmp42"), Buffer.alloc(3 * 1024 * 1024, 7), Buffer.from("tail")]);
  assert.equal(fileType(Buffer.from("<html>")), null);
  const query = new URLSearchParams({ ...book, category: "stavan" });
  const upload = (who, content, status) => call(who, "POST", `/library?${query}`, content, { status, headers: { "content-type": "video/mp4" } });
  await upload(organizer, Buffer.from("<script>alert(1)</script>"), 400);
  await upload(parent, video, 404);
  const { data: { id } } = await upload(organizer, video, 201);
  const url = `/library/${id}/file`;
  await call(parent, "GET", url, undefined, { status: 404 });
  await call(shivirAdminId, "POST", `/library/${id}/publish`, { published: true }, { status: 204 });
  const part = (range, status) => call(parent, "GET", url, undefined, { status, headers: { range } });
  const first = await part("bytes=0-", 206);
  assert.deepEqual([first.headers["content-range"], first.headers["content-type"], first.raw.length], [`bytes 0-2097151/${video.length}`, "video/mp4", 2 * 1024 * 1024]);
  assert.equal((await part("bytes=-4", 206)).raw.toString(), "tail");
  assert.ok((await part("bytes=4-11", 206)).raw.equals(Buffer.from("ftypmp42")));
  await part(`bytes=${video.length}-`, 416);
  assert.ok((await call(parent, "GET", url, undefined, { status: 200 })).raw.equals(video));
  await call(organizer, "POST", "/library/youtube", { ...book, link: "https://evil.test/x" }, { status: 400 });
  const { data: linked } = await call(organizer, "POST", "/library/youtube", { ...book, link: "https://youtu.be/abcdefghijk" }, { status: 201 });
  await call(organizer, "GET", `/library/${linked.id}/file`, undefined, { status: 404 });
  const { data: { documents } } = await call(organizer, "GET", "/library");
  assert.deepEqual(documents.map(({ kind, videoId }) => [kind, videoId]), [["youtube", "abcdefghijk"], ["video", null]]);
  assert.deepEqual((await call(outsider, "GET", "/notices")).data.fresh.map((item) => item.id), [id]);
}));

test("quiz options and standings: own question order, score on finish, pass mark, history, leaderboard, and export", () => withModules(async ({ call, client }) => {
  const questions = Array.from({ length: 8 }, (_, index) => question(`Question ${index}`));
  questions[0].prompt = "=HYPERLINK(1)";
  const { data: { id } } = await call(quizAdmin, "POST", "/quiz-admin", draft({ questions, audience: "code", passPercent: 50, shuffleQuestions: true, showScore: true }), { status: 201 });
  await publish(call, quizAdmin, id, [parent, playerTwo, playerThree]);
  const play = async (who, right) => {
    const order = [];
    let { data } = await call(who, "POST", `/quizzes/${id}/start`, undefined, { status: 200 });
    while (!data.finished) {
      order.push(data.question.prompt);
      assert.equal((await call(who, "GET", `/quizzes/${id}/attempt`)).data.question.id, data.question.id, "a refresh keeps the same question");
      ({ data } = await call(who, "POST", `/quizzes/${id}/answer`, { questionId: data.question.id, option: pick(data.question, order.length <= right ? "Two" : "One") }, { status: 200 }));
    }
    return { order, result: data.result };
  };
  const good = await play(parent, 6);
  const weak = await play(playerTwo, 2);
  assert.notDeepEqual(good.order, weak.order);
  assert.deepEqual([...good.order].sort(), questions.map(({ prompt }) => prompt).sort());
  assert.deepEqual([good.result.correct, good.result.passPercent, weak.result.correct], [6, 50, 2]);

  const board = async (who, period = "week") => (await call(who, "GET", `/leaderboard?period=${period}`, undefined, { status: 200 })).data;
  const mine = async (who) => (await call(who, "GET", "/quizzes/mine", undefined, { status: 200 })).data.quizzes;
  assert.deepEqual((await board(parent)).people, [], "nothing shows before the quiz closes");
  assert.deepEqual((await mine(parent)).map(({ released, score }) => [released, score]), [[false, null]]);
  await client.query("UPDATE quizzes SET opens_at = now() - interval '2 hours', closes_at = now() - interval '1 second' WHERE id = $1", [id]);
  const { people } = await board(parent, "month");
  assert.deepEqual(people.map(({ rank, me, correct }) => [rank, me, correct]), [[1, true, 6], [2, false, 2]]);
  assert.match(people[1].name, /^Person \d\.$/);
  assert.deepEqual(people.map(({ accuracy, questions }) => [accuracy, questions]), [[75, 8], [25, 8]]);
  assert.ok(people.every((person) => typeof person.seconds === "number" && !("id" in person)), "times are shown and account ids are not");
  const view = async (query) => (await call(parent, "GET", `/leaderboard?period=all&${query}`, undefined, { status: 200 })).data;
  assert.deepEqual([(await view("mode=live")).total, (await view("mode=scheduled")).total, (await view("sort=speed")).people[0].me], [0, 2, true]);
  const later = await view("size=5&page=9");
  assert.deepEqual([later.page, later.pages, later.own.rank], [1, 1, 1], "a page past the end shows the last one");
  await call(parent, "GET", "/leaderboard?sort=name", undefined, { status: 400 });
  const person = (id, points, correct, ms) => ({ id, points, quizzes: 1, correct, questions: 10, answered: 10, ms });
  const field = [person("a", 500, 5, 90_000), person("b", 500, 9, 40_000), person("c", 500, 9, 40_000), person("d", 40, 2, 5_000), person("e", 0, 0, 1_000)];
  const order = (sort) => rankStandings(field, sort).map(({ id, rank }) => id + rank).join(" ");
  assert.deepEqual([order("points"), order("accuracy"), order("speed")], ["b1 c1 a3 d4", "b1 c1 a3 d4", "b1 c1 a3"], "ties share a place, and fast wrong answers are not ranked by speed");
  await call(playerTwo, "POST", "/leaderboard/visibility", { visible: false }, { status: 204 });
  assert.equal((await board(parent, "all")).people[1].name, null);
  assert.deepEqual((await board(outsider, "all")).people, [], "a quiz with a code stays with the people who have it");
  const [played] = await mine(playerTwo);
  assert.deepEqual([played.released, played.correct, played.total, played.rank, played.players, played.passPercent], [true, 2, 8, 2, 2, 50]);

  const { raw, headers } = await call(quizAdmin, "GET", `/quiz-admin/${id}/export`, undefined, { status: 200 });
  const lines = raw.toString().split("\r\n");
  assert.match(headers["content-disposition"], /^attachment/);
  assert.equal(lines.length, 5);
  assert.match(lines[0], /^\ufeffRank,Name,Registered,Status,Score,Correct,Wrong,Not answered,Right %,Passed/);
  assert.match(lines[1], /^1,[^,]+,Yes,Finished,\d+,6,2,0,75,Yes/);
  assert.match(lines[2], /^2,[^,]+,Yes,Finished,\d+,2,6,0,25,No/);
  assert.match(lines[3], /^,[^,]+,Yes,Did not play,0,0,0,8,0,No/);
  assert.deepEqual([csvCell("=1+1"), csvCell('a"b,c'), csvCell(-5)], ["'=1+1", '"a""b,c"', "-5"]);
}));

test("team list: names and hidden addresses, removal by id only for that team, and every change is recorded", () => withModules(async ({ call, client }) => {
  await client.query("INSERT INTO auth_email_identities (account_id, email, verified_at) VALUES ($1, 'helper@example.test', now())", [playerThree]);
  // The super admin also belongs to this team, to try a change to their own role.
  await client.query("INSERT INTO memberships (shivir_id, account_id, role) VALUES ($1, $2, 'shivir_admin'), ($1, $3, 'shivir_admin')", [shivirId, playerThree, superAdmin]);
  const url = `/admin/shivirs/${shivirId}`;
  const change = (who, payload, status) => call(who, "POST", `${url}/staff-roles`, payload, { status });
  const platform = (who, payload, status) => call(who, "POST", "/admin/platform-roles", payload, { status });
  const { data: team } = await call(superAdmin, "GET", `${url}/team`, undefined, { status: 200 });
  const person = team.people.find(({ id }) => id === playerThree);
  assert.deepEqual([person.email, person.roles, person.removable], ["he***@example.test", ["shivir_admin"], ["shivir_admin"]]);
  assert.ok(!team.people.some(({ id }) => [parent, quizAdmin, liveHost].includes(id)), "parents and quiz admins are not listed as staff");
  const { data: seen } = await call(shivirAdminId, "GET", `${url}/team`, undefined, { status: 200 });
  assert.ok(seen.people.every(({ removable }) => !removable.length), "a Shivir manager sees the team and removes nobody");

  await change(superAdmin, { accountId: outsider, role: "shivir_admin", action: "revoke" }, 404);
  await change(superAdmin, { role: "shivir_admin", action: "revoke" }, 400);
  await change(superAdmin, { accountId: playerThree, email: "helper@example.test", role: "shivir_admin", action: "revoke" }, 400);

  // A Shivir manager changes nobody, here or in another Shivir, and gives no role.
  await change(shivirAdminId, { accountId: outsider, role: "shivir_admin", action: "grant" }, 404);
  await change(shivirAdminId, { accountId: playerThree, role: "shivir_admin", action: "revoke" }, 404);
  await call(shivirAdminId, "POST", `/admin/shivirs/${otherShivirId}/staff-roles`, { accountId: liveHost, role: "shivir_admin", action: "revoke" }, { status: 404 });
  await platform(shivirAdminId, { accountId: outsider, role: "quiz_admin", action: "grant" }, 403);
  for (const [who, action] of [[central, "grant"], [superAdmin, "revoke"]]) {
    assert.deepEqual((await change(who, { accountId: who, role: "shivir_admin", action }, 403)).data, { error: "self_change" });
  }
  assert.deepEqual((await change(central, { accountId: superAdmin, role: "shivir_admin", action: "revoke" }, 403)).data, { error: "forbidden" });
  await change(central, { accountId: playerThree, role: "shivir_admin", action: "revoke" }, 200);
  await call(playerThree, "GET", `${url}/team`, undefined, { status: 404 });
  await change(central, { email: "helper@example.test", role: "shivir_admin", action: "grant" }, 200);
  await call(playerThree, "GET", `${url}/team`, undefined, { status: 200 });
  const { data: { changes } } = await call(superAdmin, "GET", `${url}/team`);
  assert.deepEqual(changes.map(({ role, action, person: name, by }) => [role, action, name, by]),
    [["shivir_admin", "grant", "Person 7", "Person 8"], ["shivir_admin", "revoke", "Person 7", "Person 8"]]);

  await platform(superAdmin, { accountId: quizAdmin, role: "quiz_admin", action: "revoke" }, 200);
  await call(quizAdmin, "POST", "/quiz-admin", draft(), { status: 404 });
  await platform(superAdmin, { accountId: quizAdmin, role: "quiz_admin", action: "grant" }, 200);
  await call(quizAdmin, "POST", "/quiz-admin", liveDraft(), { status: 201 });
  assert.deepEqual((await client.query("SELECT role, action FROM platform_role_changes ORDER BY id")).rows,
    [{ role: "quiz_admin", action: "revoke" }, { role: "quiz_admin", action: "grant" }]);
  const { data: log } = await call(superAdmin, "GET", "/admin/activity?action=staff_change", undefined, { status: 200 });
  const by = (who) => log.events.filter(({ name }) => name === who).map(({ outcome, detail, target }) => [outcome, detail, target]).reverse();
  assert.deepEqual(by("Person 2"), [
    ["denied", "grant:shivir_admin", "Person 5"], ["denied", "revoke:shivir_admin", "Person 7"],
    ["denied", "revoke:shivir_admin", "Person 4"], ["denied", "grant:quiz_admin", "Person 5"],
  ], "refused changes are kept");
  assert.deepEqual(by("Person 8").filter(([outcome]) => outcome === "success"),
    [["success", "revoke:shivir_admin", "Person 7"], ["success", "grant:shivir_admin", "Person 7"]], "a person found by email is named");
}));

test("languages, registration, and fair play", () => withModules(async ({ call, client }) => {
  const hindi = { prompt: "पहला", options: ["एक", "दो", "तीन", "चार"], explanation: "गुप्त कारण" };
  const questions = [
    { ...question("First"), translations: { hi: hindi, en: hindi, hinglish: { ...hindi, options: ["Ek", "", "", ""] } } }, question("Second"),
  ];
  await call(quizAdmin, "POST", "/quiz-admin", draft({ questions: [{ ...questions[0], translations: { hi: { ...hindi, options: ["एक", "दो"] } } }] }), { status: 400 });
  const { data: { id } } = await call(quizAdmin, "POST", "/quiz-admin", draft({
    questions, audience: "code", language: "en", translations: { hi: { title: "पाँच व्रत", description: "" }, hinglish: { title: " ", description: "" } },
  }), { status: 201 });
  const { data: saved } = await call(quizAdmin, "GET", `/quiz-admin/${id}`);
  assert.deepEqual([saved.language, saved.translations], ["en", { hi: { title: "पाँच व्रत", description: "" } }]);
  assert.deepEqual(Object.keys(saved.questions[0].translations).sort(), ["hi", "hinglish"], "unfinished work is kept for staff");

  const register = (who, registered, status) => call(who, "POST", `/quizzes/${id}/register`, { registered }, { status });
  await register(parent, true, 404);
  await publish(call, quizAdmin, id, [parent, playerTwo]);
  await register(outsider, true, 404);
  await register(parent, true, 204);
  await register(parent, true, 204);
  await register(playerTwo, true, 204);
  await register(playerTwo, false, 204);
  const { data: { quizzes: [listed] } } = await call(parent, "GET", "/quizzes");
  assert.deepEqual([listed.registered, listed.registeredCount, listed.translations.hi.title, listed.joinCode], [true, 1, "पाँच व्रत", null]);
  assert.ok(listed.publishedAt);
  assert.equal((await call(playerTwo, "GET", "/quizzes")).data.quizzes.length, 0, "whoever steps back needs the code again");

  const { data: first } = await call(parent, "POST", `/quizzes/${id}/start`, undefined, { status: 200 });
  const authored = questions[0].options;
  assert.deepEqual(first.question.translations, { hi: { prompt: "पहला", options: first.question.options.map((text) => hindi.options[authored.indexOf(text)]) } },
    "finished languages only, in the same order as the original, and no explanation");
  assert.deepEqual([...first.question.options].sort(), [...authored].sort());
  assert.equal(first.question.order, undefined, "the author's order is not revealed");
  assert.deepEqual((await call(parent, "GET", `/quizzes/${id}/attempt`)).data.question.options, first.question.options, "a reload keeps the order");
  await call(parent, "POST", `/quizzes/${id}/answer`, { questionId: first.question.id, option: pick(first.question, "Two") }, { status: 200 });
  const { data: results } = await call(quizAdmin, "GET", `/quiz-admin/${id}/results`);
  assert.deepEqual([results.registered, results.players[0].tooFast, results.players[0].score], [1, 1, 150], "an instant answer is flagged, not punished");

  await client.query("UPDATE quizzes SET closes_at = now() - interval '1 second' WHERE id = $1", [id]);
  await register(playerThree, true, 404);
  await call(quizAdmin, "POST", `/quiz-admin/${id}/status`, { action: "cancel" }, { status: 409 });
  assert.equal((await call(parent, "GET", `/quizzes/${id}/review`)).data.questions[0].translations.hi.explanation, "गुप्त कारण");

  // Live: registered people get the code in the lobby, and a removed player stays out.
  const { data: live } = await call(liveHost, "POST", "/quiz-admin", liveDraft({ questions }), { status: 201 });
  await call(liveHost, "POST", `/quiz-admin/${live.id}/status`, { action: "publish" }, { status: 204 });
  await call(parent, "POST", `/quizzes/${live.id}/register`, { registered: true }, { status: 204 });
  let { data: room } = await call(liveHost, "POST", "/live", { quizId: live.id }, { status: 201 });
  const codeFor = async (who) => (await call(who, "GET", "/quizzes")).data.quizzes.find((item) => item.id === live.id).joinCode;
  // Closing a lobby leaves the quiz listed and open for registration, and it can be opened again.
  await call(liveHost, "POST", `/live/${room.id}/control`, { action: "cancel", version: 1 }, { status: 204 });
  assert.equal(await codeFor(parent), null);
  await call(playerThree, "POST", `/quizzes/${live.id}/register`, { registered: true }, { status: 204 });
  room = (await call(liveHost, "POST", "/live", { quizId: live.id }, { status: 201 })).data;

  // Another host of this Shivir takes over only when they say so.
  await client.query("INSERT INTO platform_quiz_admins (account_id) VALUES ($1)", [organizer]);
  await call(organizer, "POST", "/live", { quizId: live.id }, { status: 409 });
  assert.equal((await call(organizer, "POST", "/live", { quizId: live.id, takeOver: true }, { status: 201 })).data.id, room.id);
  await call(liveHost, "GET", `/live/${room.id}`, undefined, { status: 404 });
  await call(shivirAdminId, "POST", "/live", { quizId: live.id, takeOver: true }, { status: 404 });
  await call(liveHost, "POST", "/live", { quizId: live.id, takeOver: true }, { status: 201 });

  // A host who loses the role also loses the room and the names in it.
  await client.query("DELETE FROM platform_quiz_admins WHERE account_id = $1", [liveHost]);
  for (const path of ["", "/events", "/recap"]) await call(liveHost, "GET", `/live/${room.id}${path}`, undefined, { status: 404 });
  await client.query("INSERT INTO platform_quiz_admins (account_id) VALUES ($1)", [liveHost]);
  assert.equal((await call(liveHost, "GET", `/live/${room.id}`, undefined, { status: 200 })).data.host, true);

  const code = await codeFor(parent);
  assert.match(code, /^[2-9A-HJKMNP-Z]{6}$/);
  assert.equal(await codeFor(playerTwo), code, "an open quiz is joined with one tap");
  const join = (who, status) => call(who, "POST", "/live/join", { code }, { status });
  await join(parent, 200);
  await join(playerTwo, 200);
  assert.deepEqual((await call(parent, "GET", `/live/${room.id}`)).data.players, []);
  const { data: { players } } = await call(liveHost, "GET", `/live/${room.id}`);
  const rude = players.find((player) => player.id === playerTwo);
  await call(parent, "POST", `/live/${room.id}/remove`, { playerId: rude.id }, { status: 404 });
  await call(liveHost, "POST", `/live/${room.id}/remove`, { playerId: rude.id }, { status: 204 });
  await call(playerTwo, "GET", `/live/${room.id}`, undefined, { status: 404 });
  await join(playerTwo, 403);
  const { version } = (await call(liveHost, "GET", `/live/${room.id}`)).data;
  await call(liveHost, "POST", `/live/${room.id}/control`, { action: "start", version }, { status: 204 });
  assert.equal(await codeFor(parent), code, "a player who closed the app can go back in");
  assert.equal(await codeFor(playerThree), null);
  await call(playerTwo, "POST", `/quizzes/${live.id}/register`, { registered: true }, { status: 404 });
  const { data: asked } = await call(parent, "GET", `/live/${room.id}`);
  assert.doesNotMatch(JSON.stringify(asked), /गुप्त|Why|correctOption/);
  await call(liveHost, "POST", `/live/${room.id}/remove`, { playerId: parent }, { status: 404 });

  // Guessing codes is slowed down per account, so one busy phone never blocks the camp.
  const guesses = await Promise.all(Array.from({ length: 14 }, () => call(playerThree, "POST", "/live/join", { code: "999999" })));
  assert.deepEqual([...new Set(guesses.map(({ status }) => status))].sort(), [404, 429]);
  await call(parent, "GET", "/quizzes", undefined, { status: 200 });
}));

test("Shivir lifecycle: create, edit, archive, and restore stay in scope, and an archive is read-only", () => withModules(async ({ call, client, pool }) => {
  const details = { name: "  Paryushan   Shivir ", place: "Jodhpur", startsOn: "2027-05-01", endsOn: "2027-05-07" };
  for (const who of [organizer, shivirAdminId, quizAdmin, liveHost, parent]) {
    await call(who, "POST", "/admin/shivir-details", details, { status: 404 });
  }
  const { data: { id } } = await call(superAdmin, "POST", "/admin/shivir-details", details, { status: 201 });
  const { data: all } = await call(superAdmin, "GET", "/admin/shivir-details", undefined, { status: 200 });
  assert.equal(all.canCreate, true);
  assert.equal(all.shivirs.length, 3);
  assert.equal(all.shivirs.find((item) => item.id === id).name, "Paryushan Shivir");
  await call(superAdmin, "POST", "/admin/shivir-details", { ...details, endsOn: "2027-04-01" }, { status: 400 });
  assert.equal((await call(superAdmin, "POST", "/admin/shivir-details", { ...details, startsOn: "2027-02-31" })).status, 400, "impossible date");

  const { data: own } = await call(shivirAdminId, "GET", "/admin/shivir-details", undefined, { status: 200 });
  assert.equal(own.canCreate, false);
  assert.deepEqual(own.shivirs.map((item) => item.id), [shivirId]);
  await call(shivirAdminId, "PATCH", `/admin/shivir-details/${shivirId}`, details, { status: 204 });
  await call(shivirAdminId, "PATCH", `/admin/shivir-details/${otherShivirId}`, details, { status: 404 });
  await call(quizAdmin, "PATCH", `/admin/shivir-details/${shivirId}`, details, { status: 404 });
  await call(shivirAdminId, "POST", `/admin/shivir-details/${shivirId}/archive`, { archived: true }, { status: 404 });

  const attendance = `/shivirs/${shivirId}/attendance/2026-12-09`;
  const marks = (expectedRevision, status) => ({ marks: [{ childId, status, expectedRevision }] });
  await call(organizer, "PATCH", attendance, marks(0, "present"), { status: 200 });
  await call(superAdmin, "POST", `/admin/shivir-details/${shivirId}/archive`, { archived: true }, { status: 204 });
  await call(organizer, "PATCH", attendance, marks(1, "absent"), { status: 404 });
  await call(organizer, "POST", `/shivirs/${shivirId}/children`, { displayName: "New", requestId: randomUUID(), parentPhone: "+12025550140", parentPhoneConfirmed: true }, { status: 404 });
  // Quiz admins belong to the whole app, so an archived Shivir does not stop them.
  await call(quizAdmin, "POST", "/quiz-admin", draft(), { status: 201 });
  await call(organizer, "PATCH", `/shivirs/${shivirId}/children/${childId}/parent-phone`, { parentPhone: "+12025550140", parentPhoneConfirmed: true }, { status: 404 });
  assert.equal((await call(organizer, "GET", attendance)).data.children[0].status, "present", "history stays readable");
  await call(superAdmin, "POST", `/admin/shivir-details/${shivirId}/archive`, { archived: false }, { status: 204 });
  await call(organizer, "PATCH", attendance, marks(1, "absent"), { status: 200 });
  const { rows } = await client.query("SELECT action FROM shivir_changes WHERE shivir_id = $1 ORDER BY id", [shivirId]);
  assert.deepEqual(rows.map(({ action }) => action), ["edit", "archive", "restore"]);
}));

// The smallest header a cover needs: its size, and the end of a JPEG.
const jpeg = (width, height, bytes = 40) => {
  const picture = Buffer.alloc(bytes);
  Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, height >> 8, height & 255, width >> 8, width & 255]).copy(picture);
  picture.writeUInt16BE(0xffd9, bytes - 2);
  return picture;
};

test("library covers: small upright JPEGs only, set by whoever manages the book, and seen only by those who may open it", () => withModules(async ({ call }) => {
  const url = `/library?${new URLSearchParams({ shivirId, title: "Book", language: "hi", category: "lesson" })}`;
  const { data: { id } } = await call(organizer, "POST", url, Buffer.from("%PDF-1.4\nsample"), { headers: { "content-type": "application/pdf" }, status: 201 });
  const cover = `/library/${id}/cover`;
  const put = (who, picture, status) => call(who, "POST", cover, picture, { headers: { "content-type": "image/jpeg" }, status });
  const listed = async (who) => (await call(who, "GET", "/library")).data.documents.find((document) => document.id === id);

  await call(organizer, "GET", cover, undefined, { status: 404 });
  assert.equal((await listed(organizer)).cover, null);
  for (const wrong of [Buffer.from("<svg onload=alert(1)>"), Buffer.from("%PDF-1.4"), jpeg(540, 360), jpeg(3000, 4500), jpeg(40, 60), jpeg(360, 540).subarray(0, 30)]) await put(organizer, wrong, 400);
  await put(organizer, jpeg(360, 540, 120 * 1024 + 1), 413);
  for (const who of [parent, quizAdmin, outsider]) await put(who, jpeg(360, 540), 404);
  await put(organizer, jpeg(360, 540), 200);
  const { cover: first } = await listed(organizer);
  assert.ok(first);

  // A draft's cover is as private as the draft.
  await call(parent, "GET", cover, undefined, { status: 404 });
  await call(organizer, "GET", cover, undefined, { status: 200 });
  await call(shivirAdminId, "POST", `/library/${id}/publish`, { published: true }, { status: 204 });
  const shown = await call(parent, "GET", cover, undefined, { status: 200 });
  assert.equal(shown.headers["content-type"], "image/jpeg");
  assert.equal(shown.headers["cache-control"], "private, no-cache");
  await call(parent, "GET", cover, undefined, { status: 304, headers: { "if-none-match": shown.headers.etag } });

  // Only an admin of the book can change an approved look.
  await put(quizAdmin, jpeg(360, 540), 404);
  await put(shivirAdminId, jpeg(300, 450), 200);
  assert.notEqual((await listed(parent)).cover, first);
  await call(shivirAdminId, "POST", `/library/${id}/publish`, { published: false }, { status: 204 });
  await call(parent, "GET", cover, undefined, { status: 404, headers: { "if-none-match": shown.headers.etag } });
}));

test("library: a phone learns which kept books are still allowed", () => withModules(async ({ call }) => {
  const add = async (title) => (await call(organizer, "POST", `/library?${new URLSearchParams({ shivirId, title, language: "hi", category: "lesson" })}`,
    Buffer.from("%PDF-1.4\nsample"), { headers: { "content-type": "application/pdf" }, status: 201 })).data.id;
  const [open, hidden, removed] = [await add("Open"), await add("Hidden"), await add("Removed")];
  const publish = (id, published) => call(shivirAdminId, "POST", `/library/${id}/publish`, { published }, { status: 204 });
  for (const id of [open, hidden, removed]) await publish(id, true);
  const ask = async (who) => (await call(who, "GET", `/library/open?ids=${[open, hidden, removed].join(",")}`, undefined, { status: 200 })).data.ids.sort();
  assert.deepEqual(await ask(parent), [open, hidden, removed].sort());
  await publish(hidden, false);
  await call(shivirAdminId, "POST", `/library/${removed}/remove`, undefined, { status: 204 });
  assert.deepEqual(await ask(parent), [open]);
  assert.deepEqual(await ask(shivirAdminId), [open, hidden].sort());
  await call(parent, "GET", "/library/open?ids=everything", undefined, { status: 400 });
  await call(parent, "GET", "/library/open", undefined, { status: 400 });
}));

test("library: only real PDFs are stored, drafts stay private, and an admin publishes", () => withModules(async ({ call }) => {
  const pdf = Buffer.from("%PDF-1.4\nsample");
  const url = `/library?${new URLSearchParams({ shivirId, title: "नवकार मंत्र", language: "hi", category: "sutra" })}`;
  const headers = { "content-type": "application/pdf" };
  await call(organizer, "POST", url, Buffer.from("<html>not a pdf"), { headers, status: 400 });
  for (const who of [parent, quizAdmin, liveHost, outsider]) await call(who, "POST", url, pdf, { headers, status: 404 });
  const { data: { id } } = await call(organizer, "POST", url, pdf, { headers, status: 201 });
  const tooLarge = Buffer.alloc(15 * 1024 * 1024 + 1);
  pdf.copy(tooLarge);
  assert.equal((await call(organizer, "POST", url, tooLarge, { headers })).status, 400);

  assert.equal((await call(parent, "GET", "/library")).data.documents.length, 0);
  await call(parent, "GET", `/library/${id}/file`, undefined, { status: 404 });
  await call(organizer, "GET", `/library/${id}/file`, undefined, { status: 200 });
  await call(quizAdmin, "POST", `/library/${id}/publish`, { published: true }, { status: 404 });
  await call(shivirAdminId, "POST", `/library/${id}/publish`, { published: true }, { status: 204 });
  const { data: { documents: [document] } } = await call(parent, "GET", "/library", undefined, { status: 200 });
  assert.equal(document.title, "नवकार मंत्र");
  assert.deepEqual([document.canPublish, document.canRemove], [false, false]);
  const file = await call(parent, "GET", `/library/${id}/file`, undefined, { status: 200 });
  assert.deepEqual(file.raw, pdf);
  assert.equal(file.headers["content-type"], "application/pdf");
  assert.equal(file.headers["x-content-type-options"], "nosniff");
  await call(quizAdmin, "POST", `/library/${id}/remove`, undefined, { status: 404 });
  await call(shivirAdminId, "POST", `/library/${id}/remove`, undefined, { status: 204 });
  await call(parent, "GET", `/library/${id}/file`, undefined, { status: 404 });
}));

test("scheduled quiz: only quiz staff make them, answers stay secret, and the server owns time and score", () => withModules(async ({ call, client }) => {
  for (const who of [organizer, shivirAdminId, parent]) await call(who, "POST", "/quiz-admin", draft(), { status: 404 });
  await call(quizAdmin, "GET", `/shivirs/${shivirId}/children`, undefined, { status: 404 });
  await call(quizAdmin, "POST", "/quiz-admin", draft({ closesAt: "2020-01-01T00:00:00Z" }), { status: 400 });
  await call(quizAdmin, "POST", "/quiz-admin", draft({ questions: [question("Same", 0, ["A", "A"])] }), { status: 400 });

  const { data: { id, revision } } = await call(quizAdmin, "POST", "/quiz-admin", draft({ questions: [], audience: "code" }), { status: 201 });
  await call(quizAdmin, "POST", `/quiz-admin/${id}/status`, { action: "publish" }, { status: 409 });
  const body = draft({ audience: "code" });
  await call(quizAdmin, "PATCH", `/quiz-admin/${id}`, { ...body, revision }, { status: 200 });
  await call(quizAdmin, "PATCH", `/quiz-admin/${id}`, { ...body, revision }, { status: 409 });
  await call(shivirAdminId, "GET", `/quiz-admin/${id}`, undefined, { status: 404 });
  await call(parent, "POST", `/quizzes/${id}/start`, undefined, { status: 404 });
  await publish(call, quizAdmin, id, [parent, playerTwo, playerThree]);
  await call(quizAdmin, "PATCH", `/quiz-admin/${id}`, { ...body, revision: revision + 2 }, { status: 409 });

  assert.equal((await call(outsider, "GET", "/quizzes")).data.quizzes.length, 0);
  await call(outsider, "POST", `/quizzes/${id}/start`, undefined, { status: 404 });
  assert.equal((await call(parent, "GET", "/quizzes")).data.quizzes[0].attempt, "new");
  await call(parent, "GET", `/quizzes/${id}/attempt`, undefined, { status: 404 });
  const { data: first } = await call(parent, "POST", `/quizzes/${id}/start`, undefined, { status: 200 });
  assert.doesNotMatch(JSON.stringify(first), /correct|explanation|Why/i);
  assert.equal(first.question.prompt, "First");
  const answer = (who, questionId, option) => call(who, "POST", `/quizzes/${id}/answer`, { questionId, option }, { status: 200 });

  const [a, b] = await Promise.all([answer(parent, first.question.id, pick(first.question, "Two")), answer(parent, first.question.id, pick(first.question, "One"))]);
  assert.deepEqual([a.data.position, b.data.position], [1, 1]);
  assert.equal((await client.query("SELECT 1 FROM quiz_answers WHERE quiz_id = $1", [id])).rowCount, 1, "only one answer counts");
  const secondQuestion = a.data.question;
  assert.equal((await answer(parent, secondQuestion.id, pick(secondQuestion, "Four"))).data.finished, true);
  assert.equal((await call(parent, "POST", `/quizzes/${id}/start`)).data.finished, true, "no second attempt");
  await call(parent, "GET", `/quizzes/${id}/review`, undefined, { status: 409 });

  // A late answer is refused and the question is lost.
  await call(playerTwo, "POST", `/quizzes/${id}/start`, undefined, { status: 200 });
  await client.query("UPDATE quiz_attempts SET question_started_at = now() - interval '12 seconds' WHERE account_id = $1", [playerTwo]);
  const late = await answer(playerTwo, first.question.id, 1);
  assert.equal(late.data.question.id, secondQuestion.id);
  assert.equal((await client.query("SELECT 1 FROM quiz_answers WHERE account_id = $1", [playerTwo])).rowCount, 0);
  await answer(playerTwo, secondQuestion.id, pick(late.data.question, "Two"));

  await call(parent, "GET", `/quiz-admin/${id}/results`, undefined, { status: 404 });
  const { data: results } = await call(quizAdmin, "GET", `/quiz-admin/${id}/results`, undefined, { status: 200 });
  assert.deepEqual(results.players.map(({ correct }) => correct), [1, 1]);
  assert.ok(results.players.every(({ score }) => score === 0 || (score >= 100 && score <= 150)));

  await client.query("UPDATE quizzes SET closes_at = now() - interval '1 second' WHERE id = $1", [id]);
  await call(playerThree, "POST", `/quizzes/${id}/start`, undefined, { status: 409 });
  const { data: review } = await call(parent, "GET", `/quizzes/${id}/review`, undefined, { status: 200 });
  assert.equal(review.players, 2);
  assert.deepEqual(review.questions.map(({ correctOption, myOption }) => [correctOption, myOption]).slice(1), [[1, 3]]);
  await call(playerThree, "GET", `/quizzes/${id}/review`, undefined, { status: 404 });
}));

test("live quiz: elimination, a question nobody knew, reconnecting, and two API instances agree", () => withModules(async ({ app, second, call, client, pool, errors }) => {
  await call(shivirAdminId, "POST", "/quiz-admin", liveDraft(), { status: 404 });
  await client.query("UPDATE accounts SET display_name = CASE id WHEN $1 THEN 'Asha Shah' ELSE 'Veer Jain' END WHERE id IN ($1, $2)", [parent, playerTwo]);
  const { data: quiz } = await call(liveHost, "POST", "/quiz-admin", liveDraft({
    secondsPerQuestion: 5, elimination: "wrong", questions: [question("L1"), question("L2"), question("L3")],
  }), { status: 201 });
  await call(liveHost, "POST", "/live", { quizId: quiz.id }, { status: 404 });
  await call(liveHost, "POST", `/quiz-admin/${quiz.id}/status`, { action: "publish" }, { status: 204 });
  await call(shivirAdminId, "POST", "/live", { quizId: quiz.id }, { status: 404 });
  const { data: { id } } = await call(liveHost, "POST", "/live", { quizId: quiz.id }, { status: 201 });
  assert.equal((await call(liveHost, "POST", "/live", { quizId: quiz.id })).data.id, id, "opening twice keeps one room");
  const view = async (who, target) => (await call(who, "GET", `/live/${id}`, undefined, { status: 200, target })).data;
  const { code } = await view(liveHost);
  const join = (who, status) => call(who, "POST", "/live/join", { code }, { status });
  await call(outsider, "POST", "/live/join", { code: "ZZZZZZ" }, { status: 404 });
  await Promise.all([join(parent, 200), join(playerTwo, 200)]);
  await join(parent, 200);
  assert.equal((await view(parent)).me.alias, "Asha S.", "the name comes from the profile");
  await call(outsider, "GET", `/live/${id}`, undefined, { status: 404 });

  // One player watches through each instance, the way phones would behind a load balancer.
  const listen = async (target, who) => {
    if (!target.server.listening) await target.listen({ host: "127.0.0.1", port: 0 });
    const base = `http://127.0.0.1:${target.server.address().port}`;
    const abort = new AbortController();
    const response = await fetch(`${base}/live/${id}/events`, { headers: { cookie: `shivir_session=${who}` }, signal: abort.signal });
    assert.equal(response.status, 200);
    const states = [];
    void (async () => {
      let buffer = "";
      for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
        buffer += chunk;
        const parts = buffer.split("\n\n");
        buffer = parts.pop();
        for (const part of parts) if (part.startsWith("data: ")) states.push(JSON.parse(part.slice(6)));
      }
    })().catch(() => {});
    const until = async (label, check, ms = 9_000) => {
      for (const end = Date.now() + ms; Date.now() < end; await sleep(25)) {
        const state = states.at(-1);
        if (state && check(state)) return state;
      }
      assert.fail(`${label}: last state ${JSON.stringify(states.at(-1))}`);
    };
    return { until, states, stop: () => abort.abort() };
  };
  const one = await listen(app, parent);
  const two = await listen(second, playerTwo);
  try {
    const control = async (action, status = 204, who = liveHost) =>
      call(who, "POST", `/live/${id}/control`, { action, version: (await view(liveHost)).version }, { status });
    const answer = (who, questionId, option, status = 200) => call(who, "POST", `/live/${id}/answer`, { questionId, option }, { status });
    await control("start", 404, parent);
    await control("start");
    const asked = await two.until("question reaches the other instance", ({ status }) => status === "question");
    assert.equal(asked.reveal, null);
    assert.equal(asked.me.correct, null);
    assert.doesNotMatch(JSON.stringify(asked), /correctOption|Why/);
    await join(playerThree, 409);
    await call(liveHost, "POST", `/live/${id}/control`, { action: "next", version: asked.version - 1 }, { status: 409 });

    // Three seconds to read before answers open.
    assert.ok(Date.parse(asked.startsAt) > Date.parse(asked.serverNow) && Date.parse(asked.endsAt) > Date.parse(asked.startsAt));
    await answer(parent, asked.question.id, 1, 409);
    const reading = () => sleep(3_100);
    await reading();

    // Tie rule: everyone wrong means nobody goes out. Both answering closes the round early.
    assert.equal((await answer(parent, asked.question.id, 0)).data.option, 0);
    assert.equal((await answer(parent, asked.question.id, 1)).data.option, 0, "the first answer stands");
    await answer(playerTwo, asked.question.id, 2);
    const spared = await one.until("early close", ({ status }) => status === "reveal", 4_000);
    assert.deepEqual([spared.reveal.roundSpared, spared.aliveCount, spared.reveal.correctOption], [true, 2, 1]);
    await answer(parent, asked.question.id, 1).then(({ data }) => assert.equal(data.option, 0));

    assert.deepEqual([spared.reveal.missed, spared.leaders.map(({ mine }) => mine)], [0, [true, false]]);

    await control("next");
    const next = await one.until("second question", ({ status, position }) => status === "question" && position === 1);
    await reading();
    await answer(parent, next.question.id, 1);

    // The second player stays silent, so the saved deadline closes the round, even when the database is away at that moment.
    const connect = pool.connect;
    const away = new Error("The database is away.");
    pool.connect = (done) => done ? void done(away) : Promise.reject(away);
    setTimeout(() => { pool.connect = connect; }, 6_800);
    const closed = await two.until("deadline close", ({ status, position }) => status === "reveal" && position === 1);
    assert.ok(errors.length > 0 && errors.splice(0).every((error) => error === away));
    assert.deepEqual([closed.me.outAt, closed.aliveCount, closed.reveal.outCount], [1, 1, 1]);
    assert.equal(closed.reveal.missed, 1, "someone who goes out without answering still counts as no answer");
    await answer(playerTwo, next.question.id, 1, 409);
    two.stop();
    const again = await listen(second, playerTwo);
    const back = await again.until("reconnect", () => true);
    assert.deepEqual([back.question.prompt, back.me.outAt, back.me.kept], ["L2", null, true], "a phone that had silently lost its connection is let back in once");
    again.stop();
    await client.query("UPDATE live_players SET eliminated_position = 1 WHERE account_id = $1", [playerTwo]);
    assert.equal((await view(parent)).last, true, "one person is left, so there is nothing more to ask");
    await control("next", 409);
    await control("finish");
    const done = await one.until("finished", ({ status }) => status === "finished");
    assert.deepEqual(done.leaders.map(({ alias, rank }) => [alias, rank]), [["Asha S.", 1], ["Veer J.", 2]]);
    const recap = (await call(parent, "GET", `/live/${id}/recap`)).data.questions;
    assert.deepEqual(recap.map(({ right, answered, myOption }) => [right, answered, myOption]), [[0, 2, 0], [1, 1, 1]], "every asked question comes back");
    assert.equal((await call(liveHost, "GET", `/live/${id}/recap`)).data.questions[1].myOption, null);
    await call(outsider, "GET", `/live/${id}/recap`, undefined, { status: 404 });
    assert.deepEqual(recap.map(({ out }) => out), [0, 1]);
    assert.deepEqual([done.me.streak, done.me.correctCount, done.me.previousRank], [1, 1, 1], "a missed first question starts the streak again");
    assert.deepEqual([spared.me.previousRank, spared.me.gained, spared.me.streak, closed.me.previousRank, closed.me.streak], [null, 0, 0, 1, 0]);
    assert.equal(done.leaders[0].gained, done.me.gained);
    assert.ok(done.me.gained > 0);
    assert.ok(one.states.filter(({ status }) => status === "question").every(({ reveal }) => reveal === null));
    assert.doesNotMatch(JSON.stringify(done), new RegExp(`${parent}|${playerTwo}`));
    assert.equal((await client.query("SELECT 1 FROM live_answers WHERE session_id = $1", [id])).rowCount, 3);
    assert.deepEqual([done.me.behind, closed.me.behind > 0], [null, true], "points to the next place");

    // The host can show the answer before the time is up, and two people with one name get different ones.
    const { data: rerun } = await call(liveHost, "POST", "/live", { quizId: quiz.id }, { status: 201 });
    const see = async (who) => (await call(who, "GET", `/live/${rerun.id}`)).data;
    const { code: newCode } = await see(liveHost);
    await client.query("UPDATE accounts SET display_name = 'Asha Sanghvi' WHERE id = $1", [playerTwo]);
    for (const who of [parent, playerTwo]) await call(who, "POST", "/live/join", { code: newCode }, { status: 200 });
    assert.deepEqual([(await see(parent)).me.alias, (await see(playerTwo)).me.alias], ["Asha S.", "Asha S. 2"]);
    const steer = async (who, action, status) => call(who, "POST", `/live/${rerun.id}/control`, { action, version: (await see(liveHost)).version }, { status });
    await steer(liveHost, "reveal", 409);
    await steer(liveHost, "start", 204);
    await steer(parent, "reveal", 404);
    await steer(liveHost, "reveal", 204);
    const shown = await see(parent);
    assert.deepEqual([shown.status, shown.reveal.roundSpared, shown.reveal.missed, shown.startsAt], ["reveal", true, 2, null]);
    await steer(liveHost, "cancel", 204);
  } finally {
    one.stop();
    two.stop();
  }
}));

test("scheduled quiz options: answers one by one, equal points, own time for a question, and the best of several attempts", () => withModules(async ({ call, client }) => {
  const make = async (changes) => {
    const { data: { id } } = await call(quizAdmin, "POST", "/quiz-admin", draft({ audience: "everyone", ...changes }), { status: 201 });
    await call(quizAdmin, "POST", `/quiz-admin/${id}/status`, { action: "publish" }, { status: 204 });
    const play = (who, path, payload) => call(who, "POST", `/quizzes/${id}/${path}`, payload, { status: 200 }).then(({ data }) => data);
    const see = async (who) => (await call(who, "GET", "/quizzes")).data.quizzes.find((quiz) => quiz.id === id);
    return { id, play, see };
  };
  await call(quizAdmin, "POST", "/quiz-admin", draft({ revealAnswers: "each", maxAttempts: 2 }), { status: 400 });
  await call(quizAdmin, "POST", "/quiz-admin", draft({ maxAttempts: 4 }), { status: 400 });
  await call(quizAdmin, "POST", "/quiz-admin", draft({ questions: [{ ...question("Fast"), seconds: 3 }] }), { status: 400 });

  const each = await make({ revealAnswers: "each", pointsMode: "equal", questions: [question("First"), { ...question("Second"), seconds: 40 }] });
  const { data: kept } = await call(quizAdmin, "GET", `/quiz-admin/${each.id}`);
  assert.deepEqual([kept.revealAnswers, kept.pointsMode, kept.questions.map(({ seconds }) => seconds)], ["each", "equal", [null, 40]]);
  const listed = await each.see(parent);
  assert.deepEqual([listed.secondsPerQuestion, listed.longestSeconds, listed.mixedSeconds, listed.answersReady], [10, 40, true, false]);
  const first = await each.play(parent, "start");
  assert.equal(first.feedback, null);
  assert.doesNotMatch(JSON.stringify(first), /correct|Why/i);
  assert.equal((await each.play(parent, "next", { questionId: first.question.id })).position, 0, "nobody skips a question by asking for the next one");
  const told = await each.play(parent, "answer", { questionId: first.question.id, option: pick(first.question, "One") });
  assert.deepEqual([told.position, told.feedback.option, told.feedback.correctOption, told.feedback.explanation],
    [0, pick(first.question, "One"), pick(first.question, "Two"), "Why: First"]);
  const changed = await each.play(parent, "answer", { questionId: first.question.id, option: pick(first.question, "Two") });
  assert.equal(changed.feedback.option, told.feedback.option, "an answer cannot be changed after seeing the right one");
  assert.deepEqual((await call(parent, "GET", `/quizzes/${each.id}/attempt`)).data.feedback, told.feedback, "a refresh keeps the answer on screen");
  const second = await each.play(parent, "next", { questionId: first.question.id });
  assert.equal((await each.play(parent, "next", { questionId: first.question.id })).position, 1, "a double tap moves on once");
  assert.deepEqual([second.question.prompt, second.secondsPerQuestion, second.feedback], ["Second", 40, null]);
  const wait = (seconds) => client.query("UPDATE quiz_attempts SET question_started_at = clock_timestamp() - make_interval(secs => $2) WHERE quiz_id = $1", [each.id, seconds]);
  await wait(30);
  const right = await each.play(parent, "answer", { questionId: second.question.id, option: pick(second.question, "Two") });
  assert.equal(right.feedback.option, right.feedback.correctOption, "this question has more time than the others");
  const ended = await each.play(parent, "next", { questionId: second.question.id });
  assert.deepEqual([ended.finished, ended.answersReady, ended.attemptsLeft, ended.result.score, ended.result.correct], [true, true, 0, 100, 1], "every correct answer is worth the same");
  const { data: early } = await call(parent, "GET", `/quizzes/${each.id}/review`, undefined, { status: 200 });
  assert.deepEqual([early.score, early.rank, early.players, early.questions.length], [100, null, null, 2], "places wait for the close");
  const slow = await each.play(playerTwo, "start");
  await wait(20);
  const { data: missed } = await call(playerTwo, "GET", `/quizzes/${each.id}/attempt`);
  assert.deepEqual([missed.position, missed.question.id, missed.feedback.option], [0, slow.question.id, null], "a missed question also shows its answer");
  await call(playerTwo, "GET", `/quizzes/${each.id}/review`, undefined, { status: 409 });

  const again = await make({ revealAnswers: "finished", maxAttempts: 2, passPercent: 50 });
  const run = async (who, right, path = "start") => {
    let state = await again.play(who, path);
    for (let index = 0; !state.finished; index++) {
      assert.equal(state.feedback, null);
      state = await again.play(who, "answer", { questionId: state.question.id, option: pick(state.question, index < right ? "Two" : "One") });
    }
    return state;
  };
  const counted = async (name) => {
    const { data } = await call(quizAdmin, "GET", `/quiz-admin/${again.id}/results`, undefined, { status: 200 });
    const { correct, attempts } = data.players.find((player) => player.name === name);
    return [correct, attempts];
  };
  const { rows: people } = await client.query("SELECT id, display_name AS name FROM accounts WHERE id = ANY($1::uuid[])", [[parent, playerTwo]]);
  const nameOf = (who) => people.find(({ id }) => id === who).name;
  const weak = await run(parent, 0);
  assert.deepEqual([weak.number, weak.attemptsLeft, weak.answersReady, weak.result], [1, 1, false, null], "the answers stay closed while an attempt is left");
  await call(parent, "GET", `/quizzes/${again.id}/review`, undefined, { status: 409 });
  assert.equal((await again.play(parent, "start")).finished, true, "opening the quiz does not use up an attempt");
  const [one, two] = await Promise.all([again.play(parent, "start?again=true"), again.play(parent, "start?again=true")]);
  assert.deepEqual([one.finished, two.finished, one.question.id], [false, false, two.question.id], "two taps start one attempt");
  assert.deepEqual([(await again.see(parent)).attempt, (await counted(nameOf(parent)))], ["started", [0, 2]], "an attempt that is still running changes nothing");
  const better = await run(parent, 2);
  assert.deepEqual([better.number, better.attemptsLeft, better.answersReady, better.result.correct, better.result.best === better.result.score], [2, 0, true, 2, true]);
  assert.deepEqual(await counted(nameOf(parent)), [2, 2]);
  assert.equal((await again.play(parent, "start?again=true")).finished, true, "there is no third attempt");
  assert.deepEqual((await call(parent, "GET", `/quizzes/${again.id}/review`, undefined, { status: 200 })).data.questions.map(({ myOption }) => myOption), [1, 1], "the counted attempt is the one shown");
  await run(playerTwo, 2);
  const worse = await run(playerTwo, 0, "start?again=true");
  assert.deepEqual([worse.result.correct, worse.result.score, worse.result.best > 200], [0, 0, true]);
  assert.deepEqual(await counted(nameOf(playerTwo)), [2, 2], "a worse attempt never replaces a better one");
  const { data: mine } = await call(parent, "GET", "/quizzes/mine");
  assert.deepEqual(mine.quizzes.filter(({ id }) => id === again.id).map(({ released, answersReady }) => [released, answersReady]), [[false, true]]);
  await client.query("UPDATE quizzes SET closes_at = now() - interval '1 second' WHERE id = $1", [again.id]);
  const board = (await call(parent, "GET", "/leaderboard?period=all")).data.people;
  assert.deepEqual(board.map(({ quizzes, correct }) => [quizzes, correct]), [[1, 2], [1, 2]], "each person is counted once");
  const { raw } = await call(quizAdmin, "GET", `/quiz-admin/${again.id}/export`, undefined, { status: 200 });
  const [header, ...lines] = raw.toString().trim().split("\r\n");
  assert.match(header, /Passed,Attempts \(best one shown\),Answer time/);
  assert.equal(lines.length, 2);
  assert.ok(lines.every((line) => /,2,0,0,100,Yes,2,/.test(line)), lines.join(" | "));

  const { data: live } = await call(liveHost, "POST", "/quiz-admin", liveDraft({ revealAnswers: "each", maxAttempts: 1, autoNextSeconds: 15 }), { status: 201 });
  const { data: stored } = await call(liveHost, "GET", `/quiz-admin/${live.id}`);
  assert.deepEqual([stored.revealAnswers, stored.elimination, stored.autoNextSeconds], ["closed", "off", 15], "rules for the other kind of quiz are not kept");
}));

test("live quiz options: nobody goes out, late guests, moving on by itself, and holding", () => withModules(async ({ app, call, client }) => {
  const make = async (changes) => {
    const { data: quiz } = await call(liveHost, "POST", "/quiz-admin", liveDraft({ secondsPerQuestion: 5, ...changes }), { status: 201 });
    await call(liveHost, "POST", `/quiz-admin/${quiz.id}/status`, { action: "publish" }, { status: 204 });
    const { data: { id } } = await call(liveHost, "POST", "/live", { quizId: quiz.id }, { status: 201 });
    const view = async (who) => (await call(who, "GET", `/live/${id}`, undefined, { status: 200 })).data;
    const { code } = await view(liveHost);
    return {
      id, view, quizId: quiz.id,
      join: (who, status) => call(who, "POST", "/live/join", { code }, { status }),
      control: async (action, status = 204) => call(liveHost, "POST", `/live/${id}/control`, { action, version: (await view(liveHost)).version }, { status }),
      answer: async (who, option) => call(who, "POST", `/live/${id}/answer`, { questionId: (await view(who)).question.id, option }, { status: 200 }),
    };
  };
  const listed = async (who, id) => (await call(who, "GET", "/quizzes")).data.quizzes.find((quiz) => quiz.id === id);

  // When a wrong answer can put people out, the door closes with the first question.
  const strict = await make({ lateJoin: true, elimination: "wrong" });
  // The host's screen is open. Without it the quiz would go on by itself.
  await client.query("UPDATE live_sessions SET host_left_at = NULL");
  await strict.join(parent, 200);
  await strict.control("start");
  assert.equal((await strict.view(parent)).lateOpen, true);
  await strict.join(playerTwo, 200);
  await strict.control("reveal");
  await strict.join(playerThree, 409);
  assert.equal((await strict.view(parent)).nextAt, null, "without the option, only the host moves on");
  await strict.control("cancel");

  const room = await make({ lateJoin: true, autoNextSeconds: 5, pointsMode: "equal", questions: [question("L1"), question("L2"), { ...question("L3"), seconds: 25 }] });
  await client.query("UPDATE live_sessions SET host_left_at = NULL");
  await call(playerThree, "POST", `/quizzes/${room.quizId}/register`, { registered: true }, { status: 204 });
  await room.join(parent, 200);
  await room.join(playerTwo, 200);
  if (!app.server.listening) await app.listen({ host: "127.0.0.1", port: 0 });
  const abort = new AbortController();
  // The timers run while at least one phone is watching.
  const stream = await fetch(`http://127.0.0.1:${app.server.address().port}/live/${room.id}/events`, { headers: { cookie: `shivir_session=${parent}` }, signal: abort.signal });
  assert.equal(stream.status, 200);
  try {
    await room.control("start");
    await sleep(3_100);
    await room.answer(parent, 1);
    await room.answer(playerTwo, 0);
    const until = async (check) => {
      for (const end = Date.now() + 9_000; Date.now() < end; await sleep(50)) {
        const state = await room.view(parent);
        if (check(state)) return state;
      }
      assert.fail(JSON.stringify(await room.view(parent)));
    };
    const shown = await until(({ status }) => status === "reveal");
    assert.deepEqual([shown.aliveCount, shown.reveal.roundSpared, shown.me.score, (await room.view(playerTwo)).me.outAt], [2, false, 100, null], "a wrong answer costs nothing but points");
    assert.equal(Date.parse(shown.nextAt) - Date.parse(shown.serverNow) <= 5_000, true);
    assert.deepEqual([(await listed(playerThree, room.quizId)).liveOpen, /^[2-9A-HJKMNP-Z]{6}$/.test((await listed(playerThree, room.quizId)).joinCode)], [true, true]);
    await room.join(playerThree, 200);
    await room.control("hold");
    assert.equal((await room.view(parent)).nextAt, null);
    await sleep(5_300);
    assert.equal((await room.view(parent)).status, "reveal", "the host asked it to wait");
    await room.control("next");
    await room.control("reveal");
    const asked = await until(({ status, position }) => status === "question" && position === 2);
    assert.deepEqual([asked.secondsPerQuestion, Math.round((Date.parse(asked.endsAt) - Date.parse(asked.startsAt)) / 1_000)], [25, 25]);
    await room.control("reveal");
    const last = await room.view(liveHost);
    assert.deepEqual([last.last, Boolean(last.nextAt), last.lateOpen, last.playerCount], [true, true, false, 3], "the end comes by itself too, unless the host holds it");
    await room.join(shivirAdminId, 409);
    await room.control("hold");
    await room.control("finish");
  } finally {
    abort.abort();
  }
}));

test("reminders: opt-in, eligible people only, once each, and dead devices are removed", () => withModules(async ({ call, client, reminders, sent }) => {
  const endpoint = (name) => `https://fcm.googleapis.com/fcm/send/${name}`;
  const subscribe = (who, address, status = 204) =>
    call(who, "POST", "/reminders/subscribe", { endpoint: address, p256dh: "key", auth: "auth", locale: "hi" }, { status });
  for (const bad of ["http://fcm.googleapis.com/x", "https://127.0.0.1/x", "https://fcm.googleapis.com.evil.test/x", "https://fcm.googleapis.com:8443/x"]) {
    await subscribe(parent, bad, 400);
  }
  await subscribe(parent, endpoint("parent"));
  await subscribe(playerTwo, endpoint("gone"));
  await subscribe(outsider, endpoint("outsider"));
  await subscribe(playerThree, endpoint("left"));
  await call(playerThree, "POST", "/reminders/unsubscribe", { endpoint: endpoint("left") }, { status: 204 });
  const { data: { id } } = await call(quizAdmin, "POST", "/quiz-admin", draft({ opensAt: new Date(Date.now() + 300_000).toISOString() }), { status: 201 });
  // An older quiz that still belongs to a Shivir.
  await client.query("UPDATE quizzes SET shivir_id = $2, audience = 'shivir' WHERE id = $1", [id, shivirId]);
  assert.equal(await reminders.sendDue(), 0, "drafts send nothing");
  await call(quizAdmin, "POST", `/quiz-admin/${id}/status`, { action: "publish" }, { status: 204 });
  await Promise.all([reminders.sendDue(), reminders.sendDue()]);
  await reminders.sendDue();
  assert.deepEqual(sent.map((item) => item.endpoint), [endpoint("parent")]);
  assert.match(sent[0].body, /नई प्रश्नोत्तरी/, "everyone eligible hears about a new quiz once");
  assert.equal(sent[0].path, "/#quizzes", "a notification opens the app in the person's language");
  await call(parent, "POST", `/quizzes/${id}/register`, { registered: true }, { status: 204 });
  await reminders.sendDue();
  await reminders.sendDue();
  assert.equal(sent.length, 2);
  assert.match(sent[1].body, /जल्द शुरू/, "only registered people are told it opens soon");
  const { rows } = await client.query("SELECT endpoint FROM push_subscriptions ORDER BY endpoint");
  assert.deepEqual(rows.map((row) => row.endpoint), [endpoint("outsider"), endpoint("parent")]);

  // A reminder people set for themselves arrives once a day, at their own time.
  const personal = (body, status = 204) => call(parent, "POST", "/reminders/personal", { kind: "samayik", timezone: "Asia/Kolkata", ...body }, { status });
  const { rows: [{ minute }] } = await client.query("SELECT (extract(hour FROM t) * 60 + extract(minute FROM t))::int AS minute FROM (SELECT (now() AT TIME ZONE 'Asia/Kolkata')::time AS t) AS local");
  await personal({ minute, timezone: "Mars/Base" }, 400);
  await personal({ minute });
  await personal({ kind: "navkar", minute: (minute + 60) % 1440 });
  sent.length = 0;
  await Promise.all([reminders.sendDue(), reminders.sendDue()]);
  await reminders.sendDue();
  assert.deepEqual(sent.map(({ title, path }) => [title, path]), [["सामायिक", "/#home"]]);
  await personal({ minute: null });
  assert.deepEqual((await call(parent, "GET", "/reminders/personal")).data.reminders.map(({ kind }) => kind), ["navkar"]);

  // A notice reaches only the people it is for.
  await call(organizer, "POST", "/notices", notice(), { status: 201 });
  sent.length = 0;
  await reminders.sendDue();
  await reminders.sendDue();
  assert.deepEqual(sent.map((item) => [item.endpoint, item.title, item.body, item.path]), [[endpoint("parent"), "Pravachan at 8", "Main hall", "/#notices"]]);

  // One round sends at most 500, and the next one continues with the rest.
  await client.query("DELETE FROM notices");
  await client.query(`INSERT INTO push_subscriptions (endpoint, account_id, p256dh, auth, locale)
    SELECT $2 || n, $1, 'key', 'auth', 'en' FROM generate_series(1, 700) AS n`, [playerTwo, endpoint("many-")]);
  for (let round = 0; round < 3; round++) await reminders.sendDue();
  const many = sent.filter((item) => item.endpoint.includes("/many-"));
  assert.deepEqual([many.length, new Set(many.map((item) => item.endpoint)).size], [700, 700]);
}));

test("who may do what: a quiz belongs to its maker and colleagues, a code lets people in, and only staff see results", () => withModules(async ({ call, client }) => {
  const mate = randomUUID(), stranger = randomUUID();
  await client.query("INSERT INTO accounts (id, display_name) VALUES ($1, 'Mate One'), ($2, 'Stranger Two')", [mate, stranger]);
  // The stranger runs another Shivir, which gives no say over quizzes.
  await client.query("INSERT INTO platform_quiz_admins (account_id) VALUES ($1)", [mate]);
  await client.query("INSERT INTO memberships (shivir_id, account_id, role) VALUES ($1, $2, 'shivir_admin')", [otherShivirId, stranger]);
  const { data: { id } } = await call(quizAdmin, "POST", "/quiz-admin", draft({ audience: "code" }), { status: 201 });
  assert.equal((await client.query("SELECT shivir_id FROM quizzes WHERE id = $1", [id])).rows[0].shivir_id, null);
  assert.deepEqual((await call(quizAdmin, "GET", "/quiz-admin")).data.modes, ["scheduled", "live"]);
  const code = await publish(call, quizAdmin, id);
  for (const [who, status] of [[quizAdmin, 200], [mate, 200], [superAdmin, 200], [stranger, 404], [organizer, 404], [shivirAdminId, 404], [parent, 404]]) {
    for (const path of ["results", "export", "export?format=xlsx"]) await call(who, "GET", `/quiz-admin/${id}/${path}`, undefined, { status });
    assert.equal((await call(who, "GET", "/quiz-admin")).data.quizzes.some((quiz) => quiz.id === id), status === 200);
  }
  // Nobody finds it without the code. With it, in any spelling, they can play.
  await call(outsider, "POST", `/quizzes/${id}/start`, undefined, { status: 404 });
  await call(outsider, "GET", `/quizzes/${id}/lobby`, undefined, { status: 404 });
  await call(outsider, "POST", `/quizzes/${id}/register`, { registered: true }, { status: 404 });
  const typed = ` ${code.slice(0, 3).toLowerCase()}-${code.slice(3).toLowerCase()} `;
  assert.deepEqual((await call(outsider, "POST", "/live/join", { code: typed }, { status: 200 })).data, { quizId: id });
  const { data: lobby } = await call(outsider, "GET", `/quizzes/${id}/lobby`, undefined, { status: 200 });
  assert.deepEqual([lobby.count, lobby.registered, lobby.joinCode], [1, true, null]);
  await call(outsider, "POST", `/quizzes/${id}/start`, undefined, { status: 200 });
  // An archived Shivir takes away neither a quiz admin's work nor the results.
  await client.query("UPDATE shivirs SET archived_at = now() WHERE id = $1", [shivirId]);
  await call(quizAdmin, "POST", "/quiz-admin", draft(), { status: 201 });
  await call(quizAdmin, "GET", `/quiz-admin/${id}/results`, undefined, { status: 200 });
  await client.query("UPDATE quizzes SET closes_at = now() - interval '1 second' WHERE id = $1", [id]);
  assert.deepEqual((await call(playerTwo, "POST", "/live/join", { code }, { status: 410 })).data, { error: "ended" });
  // A quiz from before belongs to its Shivir, for players and for staff.
  await client.query("UPDATE quizzes SET shivir_id = $2, audience = 'shivir', closes_at = now() + interval '1 hour' WHERE id = $1", [id, shivirId]);
  await call(parent, "POST", `/quizzes/${id}/start`, undefined, { status: 200 });
  await call(stranger, "POST", `/quizzes/${id}/start`, undefined, { status: 404 });
  await call(mate, "GET", `/quiz-admin/${id}/results`, undefined, { status: 200 });
  await call(stranger, "GET", `/quiz-admin/${id}/results`, undefined, { status: 404 });
}));

test("quiz settings that work against each other are refused", () => withModules(async ({ call }) => {
  const refused = async (who, quiz) => call(who, "POST", "/quiz-admin", quiz, { status: 400 });
  for (const changes of [{ elimination: "wrong" }, { totalSeconds: 600 }, { together: true }, { lateJoin: true }, { autoNextSeconds: 10 }, { joinMinutes: 120 }, { wrongPoints: -5 }, { audience: "shivir" }]) await refused(quizAdmin, draft(changes));
  for (const changes of [{ together: true, elimination: "wrong" }, { totalSeconds: 600, pointsMode: "equal" }, { joinMinutes: 5 }, { maxAttempts: 2 }, { shuffleQuestions: true }]) await refused(liveHost, liveDraft(changes));
  const { data: { id } } = await call(liveHost, "POST", "/quiz-admin", liveDraft({ elimination: "lowest", roundQuestions: 2 }), { status: 201 });
  await call(liveHost, "POST", `/quiz-admin/${id}/status`, { action: "publish" }, { status: 409 });
}));

test("timed quiz: one clock for everything, late joining, points off, a double last question, and places only as chosen", () => withModules(async ({ call, client }) => {
  const make = async (changes) => {
    const { data: { id } } = await call(quizAdmin, "POST", "/quiz-admin", draft(changes), { status: 201 });
    await publish(call, quizAdmin, id);
    return { id, play: (who, path, payload, status = 200) => call(who, "POST", `/quizzes/${id}/${path}`, payload, { status }).then(({ data }) => data) };
  };
  const whole = await make({ totalSeconds: 60, pointsMode: "equal", showScore: true, questions: [question("A"), question("B"), question("C")] });
  const started = await whole.play(parent, "start");
  assert.deepEqual([started.wholeQuiz, started.secondsPerQuestion], [true, 60]);
  const skipped = await whole.play(parent, "next", { questionId: started.question.id });
  assert.deepEqual([skipped.position, skipped.endsAt], [1, started.endsAt], "a question can be skipped, and the clock runs on");
  await whole.play(parent, "answer", { questionId: skipped.question.id, option: pick(skipped.question, "Two") });
  await client.query("UPDATE quiz_attempts SET started_at = started_at - interval '70 seconds' WHERE quiz_id = $1", [whole.id]);
  const { data: over } = await call(parent, "GET", `/quizzes/${whole.id}/attempt`);
  assert.deepEqual([over.finished, over.result.correct, over.result.wrong, over.result.score, over.result.streak], [true, 1, 0, 100, 1]);

  const late = await make({ joinMinutes: 5, opensAt: new Date(Date.now() - 600_000).toISOString() });
  assert.deepEqual(await late.play(parent, "start", undefined, 409), { error: "late" });
  const early = await make({ opensAt: new Date(Date.now() + 600_000).toISOString() });
  assert.deepEqual(await early.play(parent, "start", undefined, 409), { error: "early" });

  const minus = await make({ pointsMode: "equal", wrongPoints: 50, finalDouble: true, showScore: true, leaderboard: "top", questions: ["A", "B", "C", "D"].map((name) => question(name)) });
  const run = async (who, answers) => {
    let state = await minus.play(who, "start");
    for (const text of answers) state = await minus.play(who, "answer", { questionId: state.question.id, option: pick(state.question, text) });
    return state.result;
  };
  assert.deepEqual(await run(parent, ["One", "Two", "One", "Two"]).then(({ score, correct, wrong, streak }) => [score, correct, wrong, streak]), [250, 2, 2, 1], "nothing to lose at first, then 100 - 50 + 200");
  assert.equal((await run(playerTwo, ["Two", "Two", "Two", "Two"])).score, 500);
  await run(playerThree, ["Two", "Two", "Two", "One"]);
  await run(outsider, ["One", "One", "One", "One"]);
  await client.query("UPDATE quizzes SET closes_at = now() - interval '1 second' WHERE id = $1", [minus.id]);
  const review = async (who) => (await call(who, "GET", `/quizzes/${minus.id}/review`, undefined, { status: 200 })).data;
  const [best, last] = [await review(playerTwo), await review(outsider)];
  assert.deepEqual([best.rank, best.players, last.rank, last.score], [1, 4, null, 0], "only the first three places are told");
  assert.deepEqual(best.questions.map(({ right, answered }) => [right, answered]), [[2, 4], [3, 4], [2, 4], [2, 4]]);
  assert.deepEqual((await call(outsider, "GET", "/leaderboard?period=all")).data.people, [], "a quiz without a full ranking is not in the big one");
  const { data: results } = await call(quizAdmin, "GET", `/quiz-admin/${minus.id}/results`);
  assert.deepEqual([results.average, results.spread, results.asked[0].counts], [56, [1, 0, 1, 1, 1], [2, 2, 0, 0]]);
}));

test("quiz lobby: it opens and starts by itself, also around midnight in India, and carries on without a host", () => withModules(async ({ app, call, client, pool, errors }) => {
  const live = createLive(pool, (error) => errors.push(error), 2);
  const make = async (changes = {}) => {
    const { data: { id } } = await call(liveHost, "POST", "/quiz-admin", liveDraft({ autoNextSeconds: null, ...changes }), { status: 201 });
    return { id, code: await publish(call, liveHost, id) };
  };
  try {
    // 00:05 in India is still the day before in UTC. Only the moment itself counts.
    const night = await make({ opensAt: "2031-03-01T00:05:00+05:30" });
    await live.tick();
    const roomOf = async (quiz) => (await client.query("SELECT id, status, starts_at, version, host_id FROM live_sessions WHERE quiz_id = $1 ORDER BY created_at DESC LIMIT 1", [quiz.id])).rows[0];
    assert.equal(await roomOf(night), undefined, "not yet");
    assert.equal((await call(liveHost, "GET", `/quiz-admin/${night.id}`)).data.opensAt, "2031-02-28T18:35:00.000Z");
    await call(parent, "POST", "/live/join", { code: night.code }, { status: 200 });

    const soon = await make({ opensAt: new Date(Date.now() + 10 * 60_000).toISOString() });
    await Promise.all([live.tick(), live.tick()]);
    let room = await roomOf(soon);
    assert.deepEqual([room.status, room.host_id], ["lobby", liveHost]);
    assert.equal((await client.query("SELECT 1 FROM live_sessions")).rowCount, 1);
    // A room that is full says so. The limit is two here.
    assert.equal((await live.join(parent, soon.code)).kind, "joined");
    assert.equal((await live.join(playerTwo, soon.code)).kind, "joined");
    assert.equal((await live.join(playerThree, soon.code)).kind, "full");
    const view = async (who) => (await call(who, "GET", `/live/${room.id}`, undefined, { status: 200 })).data;
    const before = await view(liveHost);
    assert.equal(before.beginsAt, room.starts_at.toJSON());
    await call(liveHost, "POST", `/live/${room.id}/control`, { action: "delay", version: before.version }, { status: 204 });
    assert.equal(Date.parse((await view(parent)).beginsAt) - Date.parse(before.beginsAt), 300_000);
    // The time comes while no phone is connected.
    await client.query("UPDATE live_sessions SET starts_at = now() - interval '3 seconds' WHERE id = $1", [room.id]);
    await Promise.all([live.tick(), live.tick()]);
    const asked = await view(parent);
    assert.deepEqual([asked.status, asked.position], ["question", 0]);
    await client.query("UPDATE live_sessions SET phase_started_at = now() - interval '20 seconds', phase_ends_at = now() - interval '6 seconds' WHERE id = $1", [room.id]);
    await live.tick();
    assert.equal((await view(parent)).status, "reveal");
    // The maker wanted to go on by hand, but has been away for a while.
    const wait = () => client.query("UPDATE live_sessions SET phase_started_at = now() - interval '14 seconds' WHERE id = $1", [room.id]);
    await client.query("UPDATE live_sessions SET host_left_at = NULL WHERE id = $1", [room.id]);
    await wait();
    await live.tick();
    assert.equal((await view(parent)).status, "reveal", "a host who is there decides");
    await client.query("UPDATE live_sessions SET host_left_at = now() - interval '21 seconds' WHERE id = $1", [room.id]);
    await live.tick();
    assert.deepEqual([(await view(parent)).status, (await view(parent)).position], ["question", 1]);

    // Nobody came: the start moves on, and after half an hour the quiz is called off.
    const empty = await make({ opensAt: new Date(Date.now() - 60_000).toISOString() });
    await live.tick();
    room = await roomOf(empty);
    await live.tick();
    room = await roomOf(empty);
    assert.deepEqual([room.status, room.starts_at > new Date()], ["lobby", true]);
    await client.query("UPDATE quizzes SET opens_at = now() - interval '31 minutes' WHERE id = $1", [empty.id]);
    await client.query("UPDATE live_sessions SET created_at = now() - interval '31 minutes', starts_at = now() - interval '3 seconds' WHERE id = $1", [room.id]);
    await live.tick();
    assert.equal((await roomOf(empty)).status, "cancelled");
  } finally { live.close(); }
}));

test("live quiz: a lost connection is forgiven once, options are mixed for the room, and people who are out see no places they should not", () => withModules(async ({ call, client }) => {
  const { data: { id: quizId } } = await call(liveHost, "POST", "/quiz-admin", liveDraft({ elimination: "wrong", shuffleOptions: true, wrongPoints: 50, leaderboard: "off", questions: ["A", "B", "C", "D"].map((name) => question(name)) }), { status: 201 });
  const code = await publish(call, liveHost, quizId);
  const { data: { id } } = await call(liveHost, "POST", "/live", { quizId }, { status: 201 });
  const guests = [parent, playerTwo, playerThree, outsider];
  for (const who of guests) await call(who, "POST", "/live/join", { code }, { status: 200 });
  const view = async (who) => (await call(who, "GET", `/live/${id}`, undefined, { status: 200 })).data;
  const control = async (action) => call(liveHost, "POST", `/live/${id}/control`, { action, version: (await view(liveHost)).version }, { status: 204 });
  const round = async (action, answers, gone = []) => {
    await control(action);
    await client.query("UPDATE live_sessions SET phase_started_at = now() - interval '2 seconds' WHERE id = $1", [id]);
    for (const who of gone) await client.query("UPDATE live_players SET left_at = now() WHERE session_id = $1 AND account_id = $2", [id, who]);
    const { question: asked } = await view(liveHost);
    for (const [who, text] of answers) {
      const { data } = await call(who, "POST", `/live/${id}/answer`, { questionId: asked.id, option: pick(asked, text) }, { status: 200 });
      assert.equal(data.option, pick(asked, text));
      assert.equal((await view(who)).me.option, pick(asked, text));
    }
    await control("reveal");
    const state = await view(liveHost);
    assert.equal(asked.options[state.reveal.correctOption], "Two");
    assert.equal(state.reveal.counts[state.reveal.correctOption], answers.filter(([, text]) => text === "Two").length);
    return state;
  };
  const first = await round("start", [[parent, "Two"], [playerTwo, "Two"], [playerThree, "Two"]], [outsider]);
  assert.deepEqual([first.aliveCount, first.reveal.outCount, (await view(outsider)).me.kept], [4, 0, true]);
  const second = await round("next", [[parent, "Two"], [playerTwo, "Two"], [playerThree, "One"]], [outsider]);
  assert.deepEqual([second.aliveCount, second.reveal.outCount], [2, 2], "the second time it counts");
  const out = await view(playerThree);
  assert.deepEqual([out.me.outAt, out.me.rank, out.leaders], [1, null, []]);
  assert.ok(out.me.score > 0 && out.me.score < 100, "a wrong answer took points away");
  assert.equal(second.leaders.length, 4, "the host still sees the ranking");
  const { question: third } = (await control("next"), await view(playerThree));
  await client.query("UPDATE live_sessions SET phase_started_at = now() - interval '2 seconds' WHERE id = $1", [id]);
  await call(playerThree, "POST", `/live/${id}/answer`, { questionId: third.id, option: 0 }, { status: 409 });
  await control("cancel");
}));

test("quiz export: one quiz or a period in India, as CSV and Excel, without formulas or private details, and in the activity log", () => withModules(async ({ call, client }) => {
  await client.query("UPDATE accounts SET display_name = '=HYPERLINK(\"http://x\")' WHERE id = $1", [parent]);
  const { data: { id } } = await call(quizAdmin, "POST", "/quiz-admin", draft({ title: "Night / quiz" }), { status: 201 });
  await publish(call, quizAdmin, id);
  await call(parent, "POST", `/quizzes/${id}/start`, undefined, { status: 200 });
  // 00:10 on the 5th in India, which is still the 4th in UTC.
  await client.query("UPDATE quizzes SET opens_at = '2026-01-04T18:40:00Z', closes_at = '2026-01-04T19:40:00Z' WHERE id = $1", [id]);
  const period = (who, from, to, status, more = "") => call(who, "GET", `/quiz-admin/export?from=${from}&to=${to}${more}`, undefined, { status });
  const { raw } = await period(quizAdmin, "2026-01-05", "2026-01-05", 200);
  const [head, line] = raw.toString().split("\r\n");
  assert.match(head, /^\ufeffQuiz,Kind,Start \(IST\),Rank,Name,/);
  assert.match(line, /^Night \/ quiz,Timed quiz,2026-01-05 00:10:00,1,"'=HYPERLINK\(""http:\/\/x""\)",/);
  assert.doesNotMatch(raw.toString(), /\+1202555|birth|phone/i);
  await period(quizAdmin, "2026-01-04", "2026-01-04", 409);
  await period(parent, "2026-01-05", "2026-01-05", 409);
  await period(quizAdmin, "2026-01-01", "2026-06-01", 400);
  await period(quizAdmin, "2026-02-30", "2026-03-01", 400);
  const book = await period(superAdmin, "2026-01-01", "2026-01-31", 200, "&format=xlsx&locale=hi");
  assert.equal(book.raw.subarray(0, 4).toString("latin1"), "PK\x03\x04");
  const one = await call(quizAdmin, "GET", `/quiz-admin/${id}/export?format=xlsx`, undefined, { status: 200 });
  assert.match(one.headers["content-disposition"], /quiz-results\.xlsx"; filename\*=UTF-8''Night%20%20%20quiz\.xlsx/);
  const { data: log } = await call(superAdmin, "GET", "/admin/activity");
  assert.equal(log.events.filter(({ action }) => action === "quiz_export").length >= 3, true);
}));
