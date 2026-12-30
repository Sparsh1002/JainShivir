// Sample players for trying live quizzes on your own computer: npm run demo:live
// Run it after demo.sql and leave it running. It does two things:
//   1. When anyone opens a live lobby, sample players join it and answer like people do.
//   2. It keeps a self-running live quiz open, so one person can play without needing a host.
import { setTimeout as sleep } from "node:timers/promises";
import pg from "pg";
import { createLive } from "../dist/modules/live.js";
import { optionOrder } from "../dist/modules/quizzes.js";

const shivir = "10000000-0000-4000-8000-000000000001";
const source = "40000000-0000-4000-8000-000000000001";
const autoQuiz = "40000000-0000-4000-8000-000000000005";
const autoHost = "20000000-0000-4000-8000-000000000112";
const players = Array.from({ length: 11 }, (_, index) => ({
  id: `20000000-0000-4000-8000-0000000001${String(index + 1).padStart(2, "0")}`, skill: 0.95 - index * 0.05, pace: 0.15 + (index * 7 % 11) * 0.05,
}));
const wait = { lobby: 20_000, reveal: 17_000, between: 15_000 };

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL || undefined });
const { rows: [{ name, near }] } = await pool.query("SELECT current_database() AS name, inet_server_addr() IS NULL OR inet_server_addr() << '127.0.0.0/8' OR inet_server_addr() = '::1' AS near");
if (!name.startsWith("shivir_demo") || !near) {
  console.error("live-demo.mjs only runs on a shivir_demo database on this computer");
  process.exit(1);
}
const live = createLive(pool, (error) => console.error(String(error)));

async function prepare() {
  const translations = {
    en: { title: "Live demo: play now", description: "Runs by itself with sample players. Join, and it starts 20 seconds later." },
    hinglish: { title: "Live demo: abhi khelein", description: "Sample khiladiyon ke saath apne aap chalta hai. Judein, 20 second mein shuru hoga." },
  };
  await pool.query("INSERT INTO memberships (shivir_id, account_id, role) VALUES ($1, $2, 'live_host') ON CONFLICT DO NOTHING", [shivir, autoHost]);
  await pool.query(`
    INSERT INTO quizzes (id, shivir_id, mode, title, description, audience, status, opens_at, seconds_per_question, elimination, join_code, language, translations, created_by)
    VALUES ($1, $2, 'live', 'लाइव डेमो: अभी खेलें', 'नमूना खिलाड़ियों के साथ अपने आप चलता है। जुड़ें, 20 सेकंड में शुरू होगा।', 'everyone', 'published', now() - interval '1 hour', 15, 'wrong', 'DEMA22', 'hi', $3, $4)
    ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, description = EXCLUDED.description, translations = EXCLUDED.translations, opens_at = EXCLUDED.opens_at, join_code = EXCLUDED.join_code
  `, [autoQuiz, shivir, translations, autoHost]);
  await pool.query(`
    INSERT INTO quiz_questions (quiz_id, position, prompt, options, correct_option, explanation, translations)
    SELECT $1, position, prompt, options, correct_option, explanation, translations FROM quiz_questions WHERE quiz_id = $2 ON CONFLICT DO NOTHING
  `, [autoQuiz, source]);
  // Everyone who can really sign in is registered already, so the card shows "Join now" straight away.
  await pool.query(`
    INSERT INTO quiz_registrations (quiz_id, account_id) SELECT $1, id FROM accounts WHERE NOT (id = ANY($2::uuid[])) AND id <> $3 ON CONFLICT DO NOTHING
  `, [autoQuiz, players.map(({ id }) => id), autoHost]);
}

const joined = new Set();
const answered = new Set();

async function join(session) {
  for (const [index, { id }] of players.entries()) {
    const { rows: [account] } = await pool.query("SELECT display_name AS name FROM accounts WHERE id = $1", [id]);
    if (account) await live.join(id, session.code);
    await sleep(index < 3 ? 900 : 450);
  }
}

async function answer(session) {
  await Promise.all(players.map(async ({ id, skill, pace }) => {
    // Answers open three seconds after the question appears.
    await sleep(3_100 + (pace + Math.random() * 0.25) * session.seconds * 1_000);
    const right = Math.random() < skill;
    const wrong = Array.from({ length: session.options }, (_, option) => option).filter((option) => option !== session.correct);
    const chosen = right ? session.correct : wrong[Math.floor(Math.random() * wrong.length)];
    await live.answer(id, session.id, session.question, session.mixed ? optionOrder(session.id, session.question, session.options).indexOf(chosen) : chosen);
  }));
}

async function runAuto() {
  for (;;) {
    const opened = await live.open(autoHost, autoQuiz, true);
    if (opened?.kind !== "opened") throw new Error("The demo quiz could not be opened. Load demo.sql first.");
    const read = () => live.view(autoHost, opened.id);
    let state = await read();
    // A match left over from an earlier run is closed, and a new one is opened.
    if (state.status !== "lobby") {
      await live.control(autoHost, opened.id, "cancel", state.version);
      continue;
    }
    console.log(`Self-running quiz is open. Join it from Quizzes, or with code ${state.code}`);
    const people = async () => (await pool.query("SELECT 1 FROM live_players WHERE session_id = $1 AND NOT (account_id = ANY($2::uuid[]))", [opened.id, players.map(({ id }) => id)])).rowCount;
    while (!await people()) await sleep(1_000);
    console.log("Someone joined. Starting in 20 seconds.");
    await sleep(wait.lobby);
    await live.control(autoHost, opened.id, "start", (await read()).version);
    for (;;) {
      state = await read();
      if (state.status === "question") {
        if (Date.parse(state.endsAt) + 3_000 < Date.now()) await closeLate(opened.id);
        await sleep(500);
        continue;
      }
      if (state.status !== "reveal") break;
      await sleep(wait.reveal);
      const more = !state.last;
      await live.control(autoHost, opened.id, more ? "next" : "finish", state.version);
    }
    console.log("Quiz finished. A new one opens shortly.");
    await sleep(wait.between);
  }
}

// The API closes a round for the people connected to it. If everyone has left, a short visit here does the same.
async function closeLate(id) {
  const leave = await live.subscribe(autoHost, id, () => {});
  await sleep(2_500);
  leave?.();
}

async function follow() {
  for (;;) {
    const { rows } = await pool.query(`
      SELECT s.id, s.code, s.status, q.shuffle_options AS mixed, s.quiz_id AS quiz, q.seconds_per_question AS seconds, n.id AS question, cardinality(n.options) AS options, n.correct_option AS correct
      FROM live_sessions s JOIN quizzes q ON q.id = s.quiz_id LEFT JOIN quiz_questions n ON n.quiz_id = q.id AND n.position = s.position
      WHERE s.status IN ('lobby', 'question')
    `);
    for (const session of rows) {
      const round = `${session.id} ${session.question}`;
      if (session.status === "lobby" && !joined.has(session.id)) {
        joined.add(session.id);
        if (session.quiz !== autoQuiz) console.log(`Lobby ${session.code} is open. Sample players are joining.`);
        void join(session).catch(report);
      } else if (session.status === "question" && !answered.has(round)) {
        answered.add(round);
        void answer(session).catch(report);
      }
    }
    await sleep(700);
  }
}

const report = (error) => console.error(String(error));
async function always(task) {
  for (;;) {
    await task().catch(report);
    await sleep(3_000);
  }
}

await prepare();
console.log("Sample players are ready. Press Ctrl+C to stop.");
await Promise.all([always(follow), always(runAuto)]);
