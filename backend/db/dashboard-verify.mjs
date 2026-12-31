import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import pg from "pg";
import { buildApp } from "../dist/app.js";
import { createAudit } from "../dist/audit/service.js";
import { createChildAccess } from "../dist/children/access.js";
import { createDashboard } from "../dist/dashboard/service.js";
import { createLive } from "../dist/modules/live.js";
import { migrate, seed, withDatabase } from "./operations.mjs";

const origin = "http://127.0.0.1:3000";
const names = ["superAdmin", "shivirAdmin", "organizer", "both", "quizAdmin", "liveHost", "parent", "nobody", "elsewhere", "formerly", "central"];
const people = Object.fromEntries(names.map((name) => [name, randomUUID()]));
const [camp, second, later, past, archived] = Array.from({ length: 5 }, () => randomUUID());
const dayFrom = (days) => new Date(Date.now() + 5.5 * 3_600_000 + days * 86_400_000).toISOString().slice(0, 10);
const today = dayFrom(0);

const auth = { mode: "local", getSession: async (token) => token ? { id: token, displayName: "Test" } : null };

async function withDashboard(run) {
  const schema = `shivir_dashboard_${randomUUID().replaceAll("-", "")}`;
  await withDatabase(async (client) => {
    await client.query(`CREATE SCHEMA "${schema}"`);
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL || undefined, options: `-c search_path=${schema}` });
    const errors = [];
    const audit = createAudit(pool, (error) => errors.push(error));
    const app = buildApp({
      webOrigins: [origin], auth, childAccess: createChildAccess(pool),
      modules: { audit, live: createLive(pool), dashboard: createDashboard(pool, { logSchema: schema }) },
    });
    try {
      await migrate(client, schema);
      await seed(client, schema);
      await client.query("SELECT set_config('search_path', $1, false)", [schema]);
      await client.query("INSERT INTO accounts (id, display_name) SELECT id, 'Person ' || n FROM unnest($1::uuid[]) WITH ORDINALITY AS t(id, n)", [Object.values(people)]);
      await client.query("INSERT INTO platform_super_admins (account_id) VALUES ($1)", [people.superAdmin]);
      await client.query("INSERT INTO platform_central_admins (account_id) VALUES ($1)", [people.central]);
      await client.query(`INSERT INTO shivirs (id, slug, name, starts_on, ends_on, archived_at) VALUES
        ($1, 'camp', 'Camp', $6::date - 3, $6::date + 3, NULL), ($2, 'second', 'Second', $6::date - 1, $6::date + 1, NULL),
        ($3, 'later', 'Later', $6::date + 5, $6::date + 9, NULL), ($4, 'past', 'Past', $6::date - 20, $6::date - 10, NULL),
        ($5, 'archived', 'Archived', $6::date - 3, $6::date + 3, now())`, [camp, second, later, past, archived, today]);
      const role = (account, shivir, name) => client.query("INSERT INTO memberships (shivir_id, account_id, role) VALUES ($1, $2, $3)", [shivir, people[account], name]);
      await role("shivirAdmin", camp, "shivir_admin");
      await role("organizer", camp, "shivir_admin");
      await role("both", camp, "shivir_admin");
      await role("both", second, "shivir_admin");
      await client.query("INSERT INTO platform_quiz_admins (account_id) VALUES ($1), ($2)", [people.quizAdmin, people.liveHost]);
      await role("parent", camp, "parent");
      await role("elsewhere", second, "shivir_admin");
      await role("elsewhere", later, "shivir_admin");
      await role("elsewhere", past, "shivir_admin");
      await role("formerly", archived, "shivir_admin");
      const look = async (who, query = "", status = 200) => {
        const response = await app.inject({ url: `/dashboard${query}`, headers: { origin, ...(who && { cookie: `shivir_session=${people[who]}` }) } });
        assert.equal(response.statusCode, status, `${who} ${query} -> ${response.statusCode} ${response.body.slice(0, 300)}`);
        return { ...response.json(), text: response.body };
      };
      // Children of one Shivir, named "<group> 1", "<group> 2", and so on. Returns their ids.
      const register = async (shivirId, count, group, name = group ?? "Alone") => {
        const groupId = group && (await client.query("INSERT INTO child_groups (shivir_id, name) VALUES ($1, $2) RETURNING id", [shivirId, group])).rows[0].id;
        const { rows } = await client.query(`INSERT INTO children (shivir_id, display_name, group_id, created_at)
          SELECT $1, $3 || ' ' || n, $4, now() - interval '40 days' FROM generate_series(1, $2::int) n RETURNING id, display_name`, [shivirId, count, name, groupId]);
        return rows.sort((a, b) => a.display_name.localeCompare(b.display_name, "en", { numeric: true })).map(({ id }) => id);
      };
      const mark = (shivirId, date, children, status) => client.query(`INSERT INTO attendance_marks (shivir_id, event_date, child_id, status, revision, updated_at)
        SELECT $1, $2, unnest($3::uuid[]), $4, 1, now()`, [shivirId, date, children, status]);
      await run({ look, client, audit, register, mark });
      assert.deepEqual(errors, []);
    } finally {
      await app.close();
      await pool.end();
      await client.query(`DROP SCHEMA "${schema}" CASCADE`);
    }
  });
}

test("only the people who run a Shivir open its dashboard, and only for their own Shivirs", () => withDashboard(async ({ look, client, audit, register, mark }) => {
  const children = await register(camp, 6, null);
  await mark(camp, dayFrom(-1), children.slice(0, 1), "absent");
  await mark(camp, today, children.slice(0, 1), "absent");
  await look(null, "", 401);
  for (const who of ["quizAdmin", "liveHost", "parent", "nobody", "formerly"]) {
    await look(who, "", 404);
    await look(who, `?shivirId=${camp}`, 404);
  }
  const seen = async (who) => (await look(who)).shivirs.map(({ name }) => name).sort();
  assert.deepEqual(await seen("organizer"), ["Camp"]);
  assert.deepEqual(await seen("shivirAdmin"), ["Camp"]);
  assert.deepEqual(await seen("both"), ["Camp", "Second"]);
  assert.deepEqual(await seen("superAdmin"), ["Camp", "Demo Shivir One", "Later", "Past", "Second", "डेमो शिविर दो"].sort(), "an archived Shivir is closed for everyone");
  await look("organizer", `?shivirId=${second}`, 404);
  await look("shivirAdmin", `?shivirId=${second}`, 404);
  await look("superAdmin", `?shivirId=${archived}`, 404);
  await look("superAdmin", `?shivirId=${randomUUID()}`, 404);
  await look("superAdmin", "?period=year", 400);
  await look("superAdmin", "?shivirId=x", 400);
  assert.equal((await look("both")).now.children, 6, "the overview adds up only the person's own Shivirs");

  // Names are for the people who manage the Shivir, and super admins and Central managers manage all of them.
  const names = async (who, query) => { const { absent } = await look(who, query); return [absent.count, absent.unnamed, absent.children.map(({ name }) => name)]; };
  for (const who of ["organizer", "shivirAdmin"]) assert.deepEqual(await names(who), [1, 0, ["Alone 1"]]);
  for (const who of ["superAdmin", "central"]) assert.deepEqual(await names(who, `?shivirId=${camp}`), [1, 0, ["Alone 1"]]);
  assert.deepEqual(await seen("central"), await seen("superAdmin"));

  // What the whole app does is only for the people who run it.
  assert.equal((await look("organizer")).app.usage, null);
  assert.equal((await look("shivirAdmin")).app.usage, null);
  for (const who of ["superAdmin", "central"]) assert.equal((await look(who)).app.usage.length, 6);

  await client.query("DELETE FROM memberships WHERE account_id = $1", [people.organizer]);
  await look("organizer", "", 404);

  await audit.flush();
  const { rows } = await client.query("SELECT shivir_id FROM audit_events WHERE action = 'dashboard_open' AND account_id = $1", [people.both]);
  assert.deepEqual(rows, [{ shivir_id: null }], "looking again within ten minutes is one entry");
  const { events } = await audit.list(people.superAdmin, { action: "dashboard_open" });
  assert.ok(events.some(({ outcome }) => outcome === "success") && events.some(({ outcome }) => outcome === "denied"), "looks and refused looks are both in the log");
}));

test("today's numbers, the days, the groups, and the caring list are counted from the saved marks", () => withDashboard(async ({ look, client, register, mark }) => {
  const [red, blue, tiny] = [await register(camp, 10, "Red"), await register(camp, 6, "Blue"), await register(camp, 3, "Tiny")];
  const alone = await register(camp, 1, null);
  const everyone = [...red, ...blue, ...tiny, ...alone];
  await mark(camp, dayFrom(-3), everyone, "present");
  await mark(camp, dayFrom(-2), everyone.slice(2), "present");
  await mark(camp, dayFrom(-2), red.slice(0, 2), "absent");
  await mark(camp, dayFrom(-1), [...red.slice(1), ...tiny], "present");
  await mark(camp, dayFrom(-1), red.slice(0, 1), "absent");
  await mark(camp, today, red.slice(3), "present");
  await mark(camp, today, red.slice(0, 3), "absent");
  await mark(camp, today, blue.slice(0, 2), "present");
  // A mark that was taken back, and one before the seven days.
  await mark(camp, today, blue.slice(2, 3), null);
  await mark(camp, dayFrom(-9), red, "absent");

  const week = await look("organizer");
  assert.equal(week.period, "week");
  assert.equal(week.chosen, camp);
  assert.deepEqual([week.now.children, week.now.present, week.now.marked], [20, 9, 12]);
  assert.deepEqual(week.now.parts.map(({ name, children, marked }) => [name, children, marked]), [["Blue", 6, 2], ["Red", 10, 10], ["Tiny", 3, 0], [null, 1, 0]]);
  assert.deepEqual(week.attendance.days, [
    { date: dayFrom(-3), present: 20, marked: 20 }, { date: dayFrom(-2), present: 18, marked: 20 }, { date: dayFrom(-1), present: 12, marked: 13 }, { date: today, present: 9, marked: 12 },
  ]);
  assert.deepEqual([week.attendance.present, week.attendance.marked, week.attendance.dayCount], [59, 65, 4]);
  // Three and one children are too few to be shown alone, also together, so the next smallest group joins them.
  assert.deepEqual(week.attendance.groups.map(({ names, children }) => [names, children]), [[["Red"], 10], [["Tiny", null, "Blue"], 10]]);
  assert.equal(week.attendance.groups.reduce((total, { marked }) => total + marked, 0), 65);

  // The first child was away three days in a row, the second came yesterday, and the third was away only today.
  assert.deepEqual(week.absent.children.map(({ name, group, days, since, childId }) => [name, group, days, since, childId]), [["Red 1", "Red", 3, dayFrom(-2), red[0]]]);
  assert.equal(week.tasks.noGroup, 1);

  const only = await look("organizer", "?period=today");
  assert.deepEqual(only.attendance.days, [{ date: today, present: 9, marked: 12 }]);
  assert.equal(only.absent.count, 1, "the list does not depend on the chosen time");
  const all = await look("organizer", "?period=all");
  assert.equal(all.attendance.dayCount, 5);

  // Nobody needs a call about a Shivir that is over, or about marks from last week.
  await client.query("UPDATE shivirs SET ends_on = $2::date - 1 WHERE id = $1", [camp, today]);
  const over = await look("organizer");
  assert.deepEqual([over.shivirs[0].phase, over.period, over.absent.count], ["after", "all", 0]);
}));

test("parents, registrations, and Tap are totals, on India's days", () => withDashboard(async ({ look, client, register }) => {
  const children = await register(camp, 8, null);
  const joined = await register(second, 2, null);
  await client.query("INSERT INTO auth_phone_identities (phone, account_id) VALUES ('+919800001111', $1)", [people.nobody]);
  const number = (shivirId, childId, phone) => client.query("INSERT INTO child_parent_phone_access (shivir_id, child_id, phone, recorded_by, parent_account_id) VALUES ($1, $2, $3, $4, $5)",
    [shivirId, childId, phone, people.organizer, phone === "+919800001111" ? people.nobody : null]);
  await number(camp, children[0], "+919800001111");
  await number(camp, children[1], "+919800001111");
  await number(camp, children[2], "+919800002222");
  // Two parents of one child are still one child.
  await client.query("INSERT INTO memberships (shivir_id, account_id, role) VALUES ($1, $2, 'parent')", [camp, people.elsewhere]);
  await client.query("INSERT INTO parent_child_links (shivir_id, child_id, parent_account_id) VALUES ($1, $2, $3), ($1, $2, $4)", [camp, children[3], people.parent, people.elsewhere]);
  await number(second, joined[0], "+919800001111");
  const one = await look("both", `?shivirId=${camp}`);
  assert.deepEqual(one.parents, { joined: 3, waiting: 1, noNumber: 4 });
  assert.equal(one.tasks.noNumber, 4);
  assert.deepEqual(one.tasks.unnumbered.map(({ name }) => name), ["Alone 5", "Alone 6", "Alone 7", "Alone 8"]);
  assert.equal((await look("superAdmin", `?shivirId=${camp}`)).tasks.unnumbered.length, 4, "a super admin manages every Shivir");
  const both = await look("both");
  assert.deepEqual(both.parents, { joined: 4, waiting: 1, noNumber: 5 });
  assert.equal(both.chosen, null);
  assert.deepEqual(both.now.parts.map(({ name, children: count }) => [name, count]).sort(), [["Camp", 8], ["Second", 2]]);

  // Ten minutes after midnight in India is still yesterday in London.
  await client.query(`INSERT INTO children (shivir_id, display_name, created_at) VALUES ($1, 'Late', ($2::date + time '00:10') AT TIME ZONE 'Asia/Kolkata')`, [camp, today]);
  await client.query(`INSERT INTO children (shivir_id, display_name, created_at) VALUES ($1, 'Early', ($2::date - 1 + time '23:50') AT TIME ZONE 'Asia/Kolkata')`, [camp, today]);
  assert.equal((await look("organizer", "?period=today")).registrations.added, 1);
  const { registrations } = await look("organizer", "?period=week");
  assert.deepEqual([registrations.added, registrations.step, registrations.points.length], [2, "day", 7]);
  assert.deepEqual(registrations.points.slice(-2).map(({ count }) => count), [1, 1]);
  const all = (await look("organizer", "?period=all")).registrations;
  assert.deepEqual([all.added, all.step, all.points.reduce((total, { count }) => total + count, 0)], [10, "week", 10]);

  const tap = (childId, date, status) => client.query("INSERT INTO tap_marks (shivir_id, event_date, child_id, status, revision, updated_at) VALUES ($1, $2, $3, $4, 1, now())", [camp, date, childId, status]);
  const { rows: types } = await client.query("SELECT code FROM tap_types WHERE shivir_id IS NULL ORDER BY position LIMIT 2");
  await tap(children[0], today, types[1].code);
  await tap(children[1], today, types[1].code);
  await tap(children[0], dayFrom(-1), types[0].code);
  await tap(children[2], dayFrom(-30), types[0].code);
  const { tap: totals } = await look("organizer");
  assert.deepEqual([totals.entries, totals.children, totals.days, totals.types.map(({ code, count }) => [code, count])], [3, 2, 2, [[types[1].code, 2], [types[0].code, 1]]]);
  assert.ok(totals.types[0].labels.hi && totals.types[0].labels.hinglish);
}));

test("quizzes show what was hard, never who answered, and nothing from a quiz that is still open", () => withDashboard(async ({ look, client }) => {
  const takers = Array.from({ length: 6 }, () => randomUUID());
  await client.query("INSERT INTO accounts (id, display_name) SELECT unnest($1::uuid[]), 'Taker'", [takers]);
  const quiz = async (title, closes) => {
    const { rows: [{ id }] } = await client.query(`INSERT INTO quizzes (shivir_id, mode, title, audience, status, opens_at, closes_at, seconds_per_question, language, translations)
      VALUES ($1, 'scheduled', $2, 'shivir', 'published', now() - interval '3 hours', now() + $3::interval, 20, 'en', '{"hi": {"title": "प्रश्न", "description": ""}}') RETURNING id`, [camp, title, closes]);
    const { rows } = await client.query(`INSERT INTO quiz_questions (quiz_id, position, prompt, options, correct_option, translations) VALUES
      ($1, 0, $2 || ' easy', '{A,B}', 0, '{}'), ($1, 1, $2 || ' hard', '{A,B}', 1, '{"hi": {"prompt": "कठिन", "options": ["क", "ख"], "explanation": ""}}') RETURNING id`, [id, title]);
    return { id, questions: rows.map((row) => row.id) };
  };
  const take = async ({ id, questions }, account, right) => {
    await client.query("INSERT INTO quiz_attempts (quiz_id, account_id, finished_at) VALUES ($1, $2, now())", [id, account]);
    for (const [index, correct] of right.entries()) await client.query(
      "INSERT INTO quiz_answers (quiz_id, account_id, question_id, option, correct, points) VALUES ($1, $2, $3, 0, $4, 0)", [id, account, questions[index], correct]);
  };
  const closed = await quiz("Closed", "-1 minute");
  for (const taker of takers.slice(0, 4)) await take(closed, taker, [true, false]);
  const few = await look("organizer");
  assert.deepEqual([few.quizzes.quizzes, few.quizzes.people, few.quizzes.average, few.quizzes.hard], [1, 4, null, []], "four people are too few for an average");
  await take(closed, takers[4], [true, true]);
  const enough = await look("organizer");
  assert.equal(enough.quizzes.average, 60);
  assert.deepEqual(enough.quizzes.hard, [{ quiz: "Closed", quizTexts: { hi: "प्रश्न" }, prompt: "Closed hard", answer: "B", answers: 5, wrong: 4, texts: { hi: { prompt: "कठिन", answer: "ख" } } }]);
  const open = await quiz("Open", "1 hour");
  for (const taker of takers) await take(open, taker, [false, false]);
  const later = await look("organizer");
  assert.equal(later.quizzes.quizzes, 2);
  assert.ok(!later.text.includes("Open hard"));
  for (const taker of takers) assert.ok(!later.text.includes(taker));

  // A quiz without a Shivir counts where its maker does quizzes. A quiz admin does them everywhere.
  const before = (await look("superAdmin")).quizzes.quizzes;
  const free = await quiz("Free", "-1 minute");
  await client.query("UPDATE quizzes SET shivir_id = NULL, audience = 'everyone', created_by = $2 WHERE id = $1", [free.id, people.quizAdmin]);
  for (const taker of takers) await take(free, taker, [true, false]);
  assert.equal((await look("organizer")).quizzes.quizzes, 3);
  assert.equal((await look("elsewhere")).quizzes.quizzes, 1);
  assert.equal((await look("superAdmin")).quizzes.quizzes, before + 1);
  assert.equal((await look("superAdmin", `?shivirId=${second}`)).quizzes.quizzes, 1);
  await client.query("UPDATE quizzes SET created_by = NULL WHERE id = $1", [free.id]);
  assert.equal((await look("organizer")).quizzes.quizzes, 2);
  assert.equal((await look("superAdmin")).quizzes.quizzes, before + 1);
}));

test("before a Shivir, without any data, and when something failed", () => withDashboard(async ({ look, client }) => {
  const empty = await look("organizer");
  assert.deepEqual([empty.now.children, empty.attendance.days, empty.attendance.groups, empty.registrations.points, empty.tap.types, empty.quizzes.average], [0, [], [], [], [], null]);
  assert.equal(empty.app.healthy, true);
  assert.deepEqual((await look("elsewhere", `?shivirId=${later}`)).shivirs.map(({ name, phase }) => [name, phase]).sort(), [["Later", "before"], ["Past", "after"], ["Second", "during"]]);
  assert.equal((await look("elsewhere", `?shivirId=${later}`)).period, "all");

  const problem = (at, source, kind = "error") => client.query("INSERT INTO technical_records (at, source, kind, fault, message, stack) VALUES (now() - $1::interval, $2, $3, substr(md5(random()::text), 1, 16), 'Secret words', '')", [at, source, kind]);
  await problem("26 hours", "server");
  await problem("0", "browser");
  await problem("0", "server", "slow");
  assert.equal((await look("organizer")).app.healthy, true);
  await problem("0", "server");
  const failed = await look("superAdmin");
  assert.equal(failed.app.healthy, false);
  assert.ok(!failed.text.includes("Secret words"));

  await client.query("INSERT INTO usage_daily (day, event, props, count) VALUES ($1, 'app_opened', '{\"as\":\"browser\"}', 40), ($1, 'app_opened', '{\"as\":\"installed\"}', 2), ($1, 'book_opened', '{}', 4), ($1, 'look_changed', '{}', 90)", [today]);
  assert.deepEqual((await look("superAdmin", "?period=today")).app.usage.slice(0, 3), [{ event: "app_opened", count: 42 }, { event: "book_opened", count: null }, { event: "quiz_finished", count: 0 }]);
}));
