// Live quiz rehearsal: node db/live-load.mjs [players] [answer window in ms]
// Uses a temporary schema. Players and server share this machine, so results describe this machine only.
import assert from "node:assert/strict";
import { fork } from "node:child_process";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { fileURLToPath } from "node:url";
import { setTimeout as sleep } from "node:timers/promises";
import pg from "pg";
import { migrate, seed, withDatabase } from "./operations.mjs";

const origin = "http://127.0.0.1:3000";

if (process.env.LOAD_SCHEMA) await serve(process.env.LOAD_SCHEMA);
else await rehearse(Number(process.argv[2] ?? 200), Number(process.argv[3] ?? 2_000));

async function serve(schema) {
  const [{ buildApp }, { createAuthService }, { createChildAccess }, { createLibrary }, { createLive }, { createQuizzes }, { createShivirAdmin }] =
    await Promise.all(["app", "auth/service", "children/access", "modules/library", "modules/live", "modules/quizzes", "modules/shivirs"]
      .map((name) => import(`../dist/${name}.js`)));
  // The same limits as src/database.ts.
  const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL || undefined, options: `-c search_path=${schema}`, connectionTimeoutMillis: 2_500, query_timeout: 2_500,
  });
  const app = buildApp({
    webOrigins: [origin], auth: createAuthService(pool, async () => {}), childAccess: createChildAccess(pool),
    modules: {
      shivirAdmin: createShivirAdmin(pool), library: createLibrary(pool), quizzes: createQuizzes(pool),
      // Rehearsal may exceed the production room cap (500). Pass an explicit limit for this run only.
      live: createLive(pool, (error) => process.send({ error: String(error) }), Number(process.env.LOAD_PLAYERS || 5_500)),
    },
  });
  await app.listen({ host: "127.0.0.1", port: 0, backlog: 4_096 });
  process.send({ port: app.server.address().port });
  process.on("message", async () => {
    process.send({ memoryMb: Math.round(process.memoryUsage().rss / 1_048_576) });
    await app.close();
    await pool.end();
    process.disconnect();
  });
}

function summary(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const at = (share) => Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? NaN);
  return `median ${at(0.5)} ms, 95% ${at(0.95)} ms, 99% ${at(0.99)} ms, slowest ${at(1)} ms`;
}

async function rehearse(count, answerWindow) {
  const schema = `shivir_load_${randomUUID().replaceAll("-", "")}`;
  await withDatabase(async (client) => {
    await client.query(`CREATE SCHEMA "${schema}"`);
    let server;
    const players = [];
    const serverErrors = [];
    try {
      await migrate(client, schema);
      await seed(client, schema);
      await client.query("SELECT set_config('search_path', $1, false)", [schema]);
      const people = Array.from({ length: count + 1 }, () => ({ id: randomUUID(), token: randomBytes(32).toString("base64url") }));
      await client.query("INSERT INTO accounts (id, display_name) SELECT id, 'Load player' FROM unnest($1::uuid[]) AS id", [people.map(({ id }) => id)]);
      await client.query(`INSERT INTO auth_sessions (token_hash, account_id, expires_at)
        SELECT decode(hash, 'hex'), id, now() + interval '1 hour' FROM unnest($1::text[], $2::uuid[]) AS t (hash, id)`,
      [people.map(({ token }) => createHash("sha256").update(token).digest("hex")), people.map(({ id }) => id)]);
      await client.query("ANALYZE");
      const [host, ...guests] = people;
      await client.query("INSERT INTO platform_quiz_admins (account_id) VALUES ($1)", [host.id]);

      server = fork(fileURLToPath(import.meta.url), { env: { ...process.env, LOAD_SCHEMA: schema, LOAD_PLAYERS: String(count + 50) } });
      let memoryMb;
      const port = await new Promise((resolve, reject) => {
        server.on("message", (message) => {
          if (message.port) resolve(message.port);
          if (message.error) serverErrors.push(message.error);
          if (message.memoryMb) memoryMb = message.memoryMb;
        });
        server.once("exit", (code) => reject(new Error(`Server stopped with ${code}`)));
      });
      const agent = new http.Agent({ keepAlive: true, maxSockets: Infinity });
      const failures = {};
      const call = (person, method, path, body) => new Promise((resolve) => {
        const started = performance.now();
        const done = (status, data) => {
          if (status >= 500 || status === 0) failures[`${path.split("/").at(-1)} ${status || data}`] = (failures[`${path.split("/").at(-1)} ${status || data}`] ?? 0) + 1;
          resolve({ status, data, ms: performance.now() - started });
        };
        const request = http.request({ agent, host: "127.0.0.1", port, path, method, timeout: 15_000,
          headers: { origin, cookie: `shivir_session=${person.token}`, ...(body && { "content-type": "application/json" }) } }, (response) => {
          let text = "";
          response.setEncoding("utf8").on("data", (chunk) => { text += chunk; })
            .on("end", () => done(response.statusCode, response.headers["content-type"]?.includes("json") ? JSON.parse(text) : null))
            .on("error", (error) => done(0, error.code));
        });
        request.on("timeout", () => request.destroy(Object.assign(new Error("timeout"), { code: "timeout" })));
        request.on("error", (error) => done(0, error.code));
        request.end(body && JSON.stringify(body));
      });

      const question = (position) => ({ prompt: `Question ${position}`, options: ["A", "B", "C", "D"], correctOption: 1, explanation: "" });
      const { data: quiz } = await call(host, "POST", "/quiz-admin", {
        mode: "live", title: "Rehearsal", description: "", audience: "everyone",
        opensAt: new Date().toISOString(), closesAt: null, secondsPerQuestion: 10, elimination: "wrong", questions: [0, 1, 2].map(question),
      });
      await call(host, "POST", `/quiz-admin/${quiz.id}/status`, { action: "publish" });
      const { data: { id } } = await call(host, "POST", "/live", { quizId: quiz.id });
      const { data: { code } } = await call(host, "GET", `/live/${id}`);

      const watch = (player) => new Promise((resolve) => {
        player.buffer = "";
        player.request = http.request({ agent: false, host: "127.0.0.1", port, path: `/live/${id}/events`, headers: { cookie: `shivir_session=${player.token}` } }, (response) => {
          if (response.statusCode !== 200) failures[`events ${response.statusCode}`] = (failures[`events ${response.statusCode}`] ?? 0) + 1;
          response.setEncoding("utf8").on("data", (chunk) => {
            player.buffer += chunk;
            const parts = player.buffer.split("\n\n");
            player.buffer = parts.pop();
            for (const part of parts) {
              if (!part.startsWith("data: ")) continue;
              const state = JSON.parse(part.slice(6));
              const key = `${state.status}:${state.position}`;
              player.seen[key] ??= performance.now();
              if (state.status === "question" && state.reveal) player.leaked = true;
              player.state = state;
              resolve();
            }
          }).on("error", () => {});
        });
        player.request.on("error", (error) => { if (!player.dropping) failures[`events ${error.code}`] = (failures[`events ${error.code}`] ?? 0) + 1; resolve(); });
        player.request.end();
      });
      const until = async (label, check, ms = 25_000) => {
        for (const end = Date.now() + ms; Date.now() < end; await sleep(20)) if (check()) return;
        throw new Error(`${label} did not finish. ${players.filter((p) => p.state).length} connected. ${JSON.stringify({ failures, serverErrors: serverErrors.slice(0, 3) })}`);
      };

      console.log(`\n${count} players on one machine, answers within ${answerWindow} ms`);
      const joins = await Promise.all(guests.map((guest) => call(guest, "POST", "/live/join", { code })));
      console.log(`Join all at once      ${summary(joins.map(({ ms }) => ms))}`);
      assert.equal(joins.filter(({ status }) => status === 200).length, count, `joins failed: ${JSON.stringify(failures)}`);
      for (const guest of guests) players.push(Object.assign(guest, { seen: {}, playing: true }));
      const connecting = performance.now();
      await Promise.all(players.map(watch));
      console.log(`Connect all at once   ${Math.round(performance.now() - connecting)} ms until everyone has the lobby`);

      const control = async (action) => {
        const { data: { version } } = await call(host, "GET", `/live/${id}`);
        const started = performance.now();
        const { status } = await call(host, "POST", `/live/${id}/control`, { action, version });
        assert.equal(status, 204, `${action} returned ${status}`);
        return started;
      };
      const survive = [0.9, 0.7, 0.5];
      for (const position of [0, 1, 2]) {
        const started = await control(position ? "next" : "start");
        await until(`Question ${position + 1}`, () => players.every(({ seen }) => seen[`question:${position}`]));
        console.log(`Question ${position + 1} arrives    ${summary(players.map(({ seen }) => seen[`question:${position}`] - started))}`);
        const alive = players.filter(({ playing }) => playing);
        const answers = await Promise.all(alive.map(async (player, index) => {
          const correct = index / alive.length < survive[position];
          // Answers open after the time to read.
          await sleep(Date.parse(player.state.startsAt) - Date.parse(player.state.serverNow) + 100 + Math.random() * answerWindow);
          const result = await call(player, "POST", `/live/${id}/answer`, { questionId: player.state.question.id, option: player.state.question.options.indexOf(correct ? "B" : "A") });
          player.playing = correct;
          player.score = (player.score ?? 0) + (correct ? 1 : 0);
          return result;
        }));
        console.log(`  Answers saved       ${summary(answers.map(({ ms }) => ms))}`);
        assert.equal(answers.filter(({ status }) => status === 200).length, alive.length, `answers failed: ${JSON.stringify(failures)}`);
        await until(`Reveal ${position + 1}`, () => players.every(({ seen }) => seen[`reveal:${position}`]));
        const wrong = players.filter((player) => (player.state.me.outAt === null) !== player.playing).length;
        assert.equal(wrong, 0, `${wrong} players are wrongly in or out after question ${position + 1}`);

        if (position === 0) {
          const dropped = players.slice(0, Math.ceil(count / 3));
          for (const player of dropped) { player.dropping = true; player.request.destroy(); }
          await sleep(200);
          const back = performance.now();
          await Promise.all(dropped.map((player) => { player.dropping = false; return watch(player); }));
          console.log(`${dropped.length} phones reconnect  ${Math.round(performance.now() - back)} ms until all are back`);
        }
      }
      await control("finish");
      await until("Finish", () => players.every(({ seen }) => seen["finished:2"]));
      const { rows } = await client.query("SELECT p.account_id AS id, p.eliminated_position IS NULL AS playing, p.score, count(a.*) FILTER (WHERE a.correct)::int AS correct FROM live_players p LEFT JOIN live_answers a USING (session_id, account_id) GROUP BY p.session_id, p.account_id");
      const byId = new Map(rows.map((row) => [row.id, row]));
      const mismatched = players.filter(({ id: who, playing, score }) => byId.get(who).playing !== playing || byId.get(who).correct !== score).length;
      assert.equal(mismatched, 0, `${mismatched} players have a wrong stored result`);
      assert.ok(players.every(({ leaked }) => !leaked), "an answer key was sent early");
      server.send("stop");
      await until("Server stop", () => memoryMb);
      console.log(`Result                all ${count} results correct, ${Object.values(failures).reduce((a, b) => a + b, 0)} failed requests, ${serverErrors.length} server errors, ${memoryMb} MB server memory`);
      if (Object.keys(failures).length || serverErrors.length) console.log(JSON.stringify({ failures, serverErrors: serverErrors.slice(0, 3) }));
    } finally {
      for (const player of players) { player.dropping = true; player.request?.destroy(); }
      if (server?.connected) {
        server.kill();
        await sleep(300);
      }
      await client.query(`DROP SCHEMA "${schema}" CASCADE`);
    }
  });
  process.exit();
}
