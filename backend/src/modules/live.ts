import { randomUUID } from "node:crypto";
import type { Redis } from "ioredis";
import type { Pool, PoolClient } from "pg";
import { redisSetEx, releaseLivePresence } from "../redis.js";
import { transaction } from "../transaction.js";
import { finishedText, playerText, type Locale, type QuestionText, type QuizText, type Translations } from "./languages.js";
import { answerGraceSeconds, answerMsSql, earnedSql, eligible, lateOpen, makeCode, optionOrder, pointsSql, staffScope } from "./quizzes.js";
import { shortName } from "./standings.js";

export type LiveAction = "start" | "delay" | "reveal" | "next" | "hold" | "finish" | "cancel";
type Status = "lobby" | "question" | "reveal" | "finished" | "cancelled";
type SessionRow = {
  id: string; quizId: string; code: string; hostId: string | null; status: Status; position: number; startedAt: Date; endsAt: Date | null;
  startsAt: Date | null; hostLeftAt: Date | null;
  roundSpared: boolean; version: number; title: string; secondsPerQuestion: number; total: number; now: Date;
  elimination: "off" | "wrong" | "lowest"; roundQuestions: number; leaderboard: "all" | "top" | "off"; pointsMode: string; wrongPoints: number; finalDouble: boolean; together: boolean; shuffleOptions: boolean;
  autoNext: number | null; held: boolean; lateOpen: boolean;
  language: Locale; translations: Translations<QuizText>;
  question: QuestionText & { id: string; correctOption: number; translations: Translations<QuestionText> } | null;
};
type PlayerRow = {
  accountId: string; alias: string; avatar: string | null; score: number; eliminatedPosition: number | null; kept: boolean;
  option: number | null; correct: boolean | null; rank: number; previousRank: number; gained: number;
};
type Subscriber = { accountId: string; connectionId: string; send: (snapshot: object) => void };
type Room = { subscribers: Set<Subscriber>; waiting: Set<Subscriber>; everyone?: boolean; deadline?: NodeJS.Timeout; counts?: NodeJS.Timeout; retry?: NodeJS.Timeout; loading?: Promise<void>; again?: boolean };

export const liveChannel = "shivir_live";
// Time to read the question before the clock starts and answers open.
const readingSeconds = 3;
const activeStatuses = "('lobby', 'question', 'reveal')";
// The host, as long as they still have the role. An archived Shivir keeps its host, who can still read the results.
const currentHost = `(SELECT s.host_id WHERE EXISTS (
  SELECT 1 FROM platform_quiz_admins WHERE account_id = s.host_id
) OR EXISTS (SELECT 1 FROM platform_super_admins WHERE account_id = s.host_id)
  OR EXISTS (SELECT 1 FROM platform_central_admins WHERE account_id = s.host_id))`;
// The lobby opens by itself this long before the start.
const lobbyMinutes = 15;
// A quiz without its host goes on after this long, with this much time for each result.
const awaySeconds = 20;
const awayPace = 10;
// Nobody came: the start moves on a minute at a time, and after this long the quiz is called off.
const emptyMinutes = 30;
const mostPlayers = 500;

// When the next question, or the end, comes by itself. A host who is there can hold it. A host who is gone holds nobody up.
function movesOnAt({ status, autoNext, held, startedAt, hostId, hostLeftAt }: SessionRow) {
  if (status !== "reveal") return null;
  const after = (from: Date, seconds: number) => from.getTime() + seconds * 1_000;
  if (autoNext !== null && !held) return new Date(after(startedAt, autoNext));
  if (hostId && !hostLeftAt) return null;
  return new Date(Math.max(after(startedAt, autoNext ?? awayPace), hostLeftAt ? after(hostLeftAt, awaySeconds) : 0));
}
const movesOnSql = `((q.auto_next_seconds IS NOT NULL AND NOT s.held) OR ${currentHost} IS NULL OR s.host_left_at <= clock_timestamp() - make_interval(secs => ${awaySeconds}))`;
// Nothing left to ask, or only one person is still in.
const over = (position: number, total: number, elimination: string, alive: number, players: number) =>
  position + 1 >= total || alive === 0 || (elimination !== "off" && alive === 1 && players > 1);

type Playing = { id: string; score: number; correct: boolean; lostConnection: boolean };
// Who goes out after a question. "kept" would have gone, but had lost the connection. That is forgiven once per person.
export function whoLeaves(playing: Playing[], { elimination, roundQuestions, outPercent, position, total }: { elimination: string; roundQuestions: number; outPercent: number; position: number; total: number }) {
  const nobody = { out: [] as string[], kept: [] as string[], spared: false };
  let leaving: Playing[] = [];
  if (elimination === "wrong") {
    leaving = playing.filter(({ correct }) => !correct);
    // Nobody still in was right, so the question was too hard and nobody goes.
    if (leaving.length === playing.length) return { ...nobody, spared: playing.length > 0 };
  } else if (elimination === "lowest" && (position + 1) % roundQuestions === 0 && position + 1 < total && playing.length > 1) {
    const scores = playing.map(({ score }) => score).sort((a, b) => b - a);
    const leave = Math.max(1, Math.floor(playing.length * outPercent / 100));
    // Everyone with the same score as the last person who stays, stays too.
    const edge = scores[playing.length - leave - 1];
    leaving = playing.filter(({ score }) => score < edge);
  }
  const ids = (lost: boolean) => leaving.filter(({ lostConnection }) => lostConnection === lost).map(({ id }) => id);
  return { ...nobody, out: ids(false), kept: ids(true) };
}

export function createLive(database: Pool, onError: (error: unknown) => void = () => {}, limit = mostPlayers, redis?: Redis) {
  const rooms = new Map<string, Room>();
  let listener: PoolClient | null = null;
  let connecting: Promise<void> | null = null;
  let closed = false;
  const presenceKey = (sessionId: string, accountId: string) => `live:presence:${sessionId}:${accountId}`;

  const notify = (client: Pick<PoolClient, "query">, sessionId: string, kind: "phase" | "count") =>
    client.query("SELECT pg_notify($1, $2)", [liveChannel, `${kind}:${sessionId}`]);

  // One listening connection per API instance keeps every instance's players on the same phase.
  function listen() {
    if (listener || connecting || closed) return connecting ?? Promise.resolve();
    connecting = (async () => {
      const client = await database.connect();
      let released = false;
      const drop = () => {
        if (!released) client.release(true);
        released = true;
      };
      client.on("notification", ({ payload = "" }) => {
        const [kind, sessionId] = payload.split(":");
        if (!rooms.has(sessionId)) return;
        if (kind === "phase") void refresh(sessionId);
        else queueCounts(sessionId);
      });
      client.on("error", (error) => {
        onError(error);
        if (listener === client) listener = null;
        drop();
        relisten();
      });
      try {
        await client.query(`LISTEN ${liveChannel}`);
        listener = client;
      } catch (error) {
        drop();
        throw error;
      }
    })().finally(() => { connecting = null; });
    return connecting;
  }

  // Keeps trying until the database is back, then brings every open room up to date.
  function relisten() {
    if (closed) return;
    setTimeout(() => void listen().then(() => { for (const id of rooms.keys()) void refresh(id); }, (error) => {
      onError(error);
      relisten();
    }), 1_000).unref();
  }

  async function load(sessionId: string) {
    const { rows: [session] } = await database.query<SessionRow>(`
      SELECT s.id, s.quiz_id AS "quizId", s.code, ${currentHost} AS "hostId", s.status, s.position, s.phase_started_at AS "startedAt",
        s.phase_ends_at AS "endsAt", s.round_spared AS "roundSpared", s.version, q.title, COALESCE(n.seconds, q.seconds_per_question) AS "secondsPerQuestion",
        s.starts_at AS "startsAt", s.host_left_at AS "hostLeftAt", q.elimination, q.round_questions AS "roundQuestions", q.leaderboard, q.points_mode AS "pointsMode", q.wrong_points AS "wrongPoints",
        q.final_double AS "finalDouble", q.together, q.shuffle_options AS "shuffleOptions", q.auto_next_seconds AS "autoNext", s.held, q.language, q.translations, (SELECT count(*)::int FROM quiz_questions WHERE quiz_id = q.id) AS total, clock_timestamp() AS now, ${lateOpen("s")} AS "lateOpen",
        CASE WHEN n.id IS NOT NULL THEN json_build_object('id', n.id, 'prompt', n.prompt, 'options', n.options,
          'correctOption', n.correct_option, 'explanation', n.explanation, 'translations', n.translations) END AS question
      FROM live_sessions s JOIN quizzes q ON q.id = s.quiz_id
      LEFT JOIN quiz_questions n ON n.quiz_id = q.id AND n.position = s.position
      WHERE s.id = $1
    `, [sessionId]);
    if (!session) return null;
    // The place before this round: the same order, without this round's points and with anyone who has just gone out still in.
    const { rows: players } = await database.query<PlayerRow>(`
      SELECT p.account_id AS "accountId", p.alias, f.avatar, p.score, p.eliminated_position::int AS "eliminatedPosition",
        COALESCE(p.kept_position = $3, false) AS kept, a.option, a.correct, COALESCE(a.points, 0) AS gained,
        rank() OVER (ORDER BY p.eliminated_position DESC NULLS FIRST, p.score DESC)::int AS rank,
        rank() OVER (ORDER BY NULLIF(p.eliminated_position, $3) DESC NULLS FIRST,
          p.score - COALESCE(a.points, 0) DESC)::int AS "previousRank"
      FROM live_players p
      LEFT JOIN account_profiles f ON f.account_id = p.account_id
      LEFT JOIN live_answers a ON a.session_id = p.session_id AND a.account_id = p.account_id AND a.question_id = $2
      WHERE p.session_id = $1 ORDER BY rank, p.alias
    `, [sessionId, session.question?.id ?? null, session.position]);
    // Only needed once a round is closed, and not on every answer that comes in.
    const right = new Map<string, number[]>();
    if (session.status === "reveal" || session.status === "finished") {
      const { rows } = await database.query<{ accountId: string; positions: number[] }>(`
        SELECT a.account_id AS "accountId", array_agg(n.position::int ORDER BY n.position DESC) AS positions
        FROM live_answers a JOIN quiz_questions n ON n.id = a.question_id WHERE a.session_id = $1 AND a.correct GROUP BY a.account_id
      `, [sessionId]);
      for (const { accountId, positions } of rows) right.set(accountId, positions);
    }
    return { session, players, right };
  }

  function snapshot({ session, players, right }: NonNullable<Awaited<ReturnType<typeof load>>>) {
    const { question } = session;
    // One order for the whole room, because everybody may be looking at the same big screen.
    const order = question && (session.shuffleOptions ? optionOrder(session.id, question.id, question.options.length) : question.options.map((_, index) => index));
    const mixed = (options: string[]) => order!.map((place) => options[place]);
    const place = (option: number | null) => option === null || !order ? null : order.indexOf(option);
    const alive = players.filter(({ eliminatedPosition }) => eliminatedPosition === null).length;
    // Right answers in a row, up to the question that was just closed.
    const streak = (accountId: string) => {
      const positions = right.get(accountId) ?? [];
      const end = positions.findIndex((position, index) => position !== session.position - index);
      return end < 0 ? positions.length : end;
    };
    const change = ({ accountId, gained, previousRank }: PlayerRow) => ({ gained, previousRank: session.position > 0 ? previousRank : null, streak: streak(accountId) });
    const revealed = session.status === "reveal" || session.status === "finished";
    const nextAt = movesOnAt(session);
    const answers = [...right.values()].reduce((sum, positions) => sum + positions.length, 0);
    // The lotus is open when six in ten of all possible answers were right.
    const goal = Math.max(1, Math.ceil(players.length * session.total * 0.6));
    const shared = {
      id: session.id, quizId: session.quizId, version: session.version, status: session.status, title: session.title, code: session.code,
      position: session.position, total: session.total, elimination: session.elimination, roundQuestions: session.roundQuestions, leaderboard: session.leaderboard,
      pointsMode: session.pointsMode, wrongPoints: session.wrongPoints, finalDouble: session.finalDouble,
      lateOpen: session.lateOpen, nextAt, last: over(session.position, session.total, session.elimination, alive, players.length), beginsAt: session.status === "lobby" ? session.startsAt : null,
      secondsPerQuestion: session.secondsPerQuestion, startsAt: session.status === "question" ? session.startedAt : null, endsAt: session.endsAt, serverNow: session.now,
      language: session.language, translations: session.translations,
      playerCount: players.length, aliveCount: alive, faces: players.flatMap(({ avatar }) => avatar ? [avatar] : []).slice(0, 5),
      answeredCount: players.filter(({ option }) => option !== null).length,
      // The correct option is added only once the round is closed.
      question: question && session.status !== "finished"
        ? { id: question.id, prompt: question.prompt, options: mixed(question.options), translations: Object.fromEntries(Object.entries(playerText(question.translations)).map(([locale, text]) => [locale, { ...text, options: mixed(text.options) }])) } : null,
      reveal: revealed && question ? {
        correctOption: place(question.correctOption)!, explanation: question.explanation, roundSpared: session.roundSpared,
        explanations: Object.fromEntries(Object.entries(finishedText(question.translations)).map(([locale, { explanation }]) => [locale, explanation])),
        counts: order!.map((from) => players.filter(({ option }) => option === from).length),
        outCount: players.filter(({ eliminatedPosition }) => eliminatedPosition === session.position).length,
        // Anyone this question put out was still playing when it was asked.
        missed: players.filter(({ option, eliminatedPosition }) => option === null && (eliminatedPosition === null || eliminatedPosition === session.position)).length,
      } : null,
      // Not while a question is open, because it would tell how many were right so far.
      together: session.together && session.status !== "question" ? { right: answers, goal } : null,
      leaders: revealed ? players.slice(0, 10).map((player) => ({ alias: player.alias, avatar: player.avatar, score: player.score, out: player.eliminatedPosition !== null, rank: player.rank, ...change(player) })) : [],
    };
    const byAccount = new Map(players.map((player) => [player.accountId, player]));
    // Only the host gets ids, and only in the lobby, to remove someone before the quiz starts.
    const lobby = session.status === "lobby" ? players.slice(0, 300).map(({ accountId, alias, avatar }) => ({ id: accountId, alias, avatar })) : [];
    return (accountId: string) => {
      const me = byAccount.get(accountId);
      const host = session.hostId === accountId;
      // Players see as much of the ranking as the maker chose. The host always sees it.
      const places = host || session.leaderboard === "all" ? 10 : session.leaderboard === "top" ? 3 : 0;
      const ranked = me && revealed && (session.leaderboard === "all" || (session.leaderboard === "top" && me.rank <= 3));
      const ahead = me && ranked ? players.filter(({ rank }) => rank < me.rank).at(-1) : undefined;
      return {
        ...shared, leaders: shared.leaders.slice(0, places).map((leader, index) => ({ ...leader, mine: players[index] === me })), host, players: host ? lobby : [],
        me: me ? {
          alias: me.alias, avatar: me.avatar, score: me.score, option: place(me.option), outAt: me.eliminatedPosition, kept: revealed && me.kept,
          correct: revealed ? me.correct === true : null, rank: ranked ? me.rank : null,
          behind: ahead && ahead.score > me.score ? ahead.score - me.score : null,
          ...(revealed ? { ...change(me), correctCount: right.get(accountId)?.length ?? 0 } : { gained: 0, previousRank: null, streak: 0, correctCount: 0 }), ...(ranked ? {} : { previousRank: null }),
        } : null,
      };
    };
  }

  // A phone that just connected needs one snapshot; the players already there do not need another.
  function refresh(sessionId: string, everyone = true): Promise<void> {
    const room = rooms.get(sessionId);
    if (!room) return Promise.resolve();
    room.everyone ||= everyone;
    if (room.loading) {
      room.again = true;
      return room.loading;
    }
    room.loading = (async () => {
      do {
        room.again = false;
        const targets = room.everyone ? [...room.subscribers] : [...room.waiting];
        room.everyone = false;
        const state = await load(sessionId);
        if (!state) return;
        for (const subscriber of targets) room.waiting.delete(subscriber);
        const personal = snapshot(state);
        for (const subscriber of targets) {
          if (!room.subscribers.has(subscriber)) continue;
          const view = personal(subscriber.accountId);
          subscriber.send(view);
          // Someone the host removed gets this last update and nothing after it.
          if (!view.host && !view.me) room.subscribers.delete(subscriber);
        }
        const { status, version } = state.session;
        const alive = state.players.filter(({ eliminatedPosition }) => eliminatedPosition === null);
        arm(sessionId, room, state.session);
        if (status === "question" && alive.length && alive.every(({ option }) => option !== null)) await closeRound(sessionId, version, true);
      } while (room.again);
    })().catch((error) => {
      onError(error);
      retry(sessionId, room);
    }).finally(() => {
      room.loading = undefined;
      // A request that arrived as the loop was ending still gets its turn.
      if (room.again) void refresh(sessionId, false);
    });
    return room.loading;
  }

  // After a failed query. Loading again also re-arms the timer of a round that could not be closed.
  function retry(sessionId: string, room: Room) {
    if (room.retry || rooms.get(sessionId) !== room) return;
    room.retry = setTimeout(() => {
      room.retry = undefined;
      void refresh(sessionId);
    }, 1_000);
  }

  function stopTimers(room: Room) {
    clearTimeout(room.deadline);
    clearTimeout(room.counts);
    clearTimeout(room.retry);
  }

  function queueCounts(sessionId: string) {
    const room = rooms.get(sessionId);
    if (!room || room.counts) return;
    room.counts = setTimeout(() => {
      room.counts = undefined;
      void refresh(sessionId);
    }, 1_000);
  }

  // Every instance arms the timer from the saved times. The version check lets exactly one close the round or ask the next question.
  function arm(sessionId: string, room: Room, session: SessionRow) {
    clearTimeout(room.deadline);
    room.deadline = undefined;
    const { status, endsAt, startsAt, now, version } = session;
    const nextAt = movesOnAt(session);
    const [due, act] = status === "question" && endsAt ? [endsAt.getTime() + answerGraceSeconds * 1_000 + 50, () => closeRound(sessionId, version, false)] as const
      : status === "lobby" && startsAt ? [startsAt.getTime() + 20, () => begin(sessionId, version)] as const
      : nextAt ? [nextAt.getTime() + 50, () => moveOn(sessionId, version)] as const : [];
    if (due === undefined || !act) return;
    room.deadline = setTimeout(() => void act().catch((error) => {
      onError(error);
      retry(sessionId, room);
    }), Math.min(2_000_000_000, Math.max(0, due - now.getTime())));
  }

  function moveOn(sessionId: string, version: number) {
    return transaction(database, async (client) => {
      const { rows: [session] } = await client.query<{ position: number; total: number; elimination: string }>(`
        SELECT s.position, q.elimination, (SELECT count(*)::int FROM quiz_questions WHERE quiz_id = q.id) AS total
        FROM live_sessions s JOIN quizzes q ON q.id = s.quiz_id WHERE s.id = $1 AND s.version = $2 AND s.status = 'reveal' AND ${movesOnSql} FOR UPDATE OF s
      `, [sessionId, version]);
      if (!session) return;
      const { players, alive } = await seats(client, sessionId);
      if (over(session.position, session.total, session.elimination, alive, players)) await end(client, sessionId, "finished");
      else await ask(client, sessionId);
    });
  }

  async function seats(client: PoolClient, sessionId: string) {
    const { rows: [counts] } = await client.query<{ players: number; alive: number }>(
      "SELECT count(*)::int AS players, count(*) FILTER (WHERE eliminated_position IS NULL)::int AS alive FROM live_players WHERE session_id = $1", [sessionId]);
    return counts;
  }

  async function end(client: PoolClient, sessionId: string, status: "finished" | "cancelled") {
    await client.query("UPDATE live_sessions SET status = $2, version = version + 1, phase_started_at = clock_timestamp(), phase_ends_at = NULL WHERE id = $1", [sessionId, status]);
    await notify(client, sessionId, "phase");
  }

  // The start time has come. The saved time and the version decide, so two servers never start it twice.
  function begin(sessionId: string, version: number) {
    return transaction(database, async (client) => {
      const { rows: [session] } = await client.query<{ given: boolean }>(`
        SELECT greatest(q.opens_at, s.created_at) + interval '${emptyMinutes} minutes' < clock_timestamp() AS given
        FROM live_sessions s JOIN quizzes q ON q.id = s.quiz_id WHERE s.id = $1 AND s.version = $2 AND s.status = 'lobby' AND s.starts_at <= clock_timestamp() FOR UPDATE OF s
      `, [sessionId, version]);
      if (!session) return;
      if ((await seats(client, sessionId)).players) return ask(client, sessionId);
      if (session.given) return end(client, sessionId, "cancelled");
      await client.query("UPDATE live_sessions SET starts_at = clock_timestamp() + interval '1 minute', version = version + 1 WHERE id = $1", [sessionId]);
      await notify(client, sessionId, "phase");
    });
  }

  // Puts the next question on every screen. The caller holds the session's lock.
  async function ask(client: PoolClient, sessionId: string) {
    await client.query(`
      UPDATE live_sessions s SET status = 'question', position = s.position + 1, version = s.version + 1, round_spared = false, held = false,
        phase_started_at = clock_timestamp() + make_interval(secs => ${readingSeconds}),
        phase_ends_at = clock_timestamp() + make_interval(secs => ${readingSeconds} + COALESCE(n.seconds, q.seconds_per_question))
      FROM quizzes q JOIN quiz_questions n ON n.quiz_id = q.id WHERE s.id = $1 AND q.id = s.quiz_id AND n.position = s.position + 1
    `, [sessionId]);
    await notify(client, sessionId, "phase");
  }

  function closeRound(sessionId: string, version: number, early: boolean) {
    return transaction(database, async (client) => {
      const { rows: [session] } = await client.query<{ questionId: string; position: number; total: number; elimination: string; roundQuestions: number; outPercent: number; wrongPoints: number; startedAt: Date; due: boolean }>(`
        SELECT n.id AS "questionId", s.position, q.elimination, q.round_questions AS "roundQuestions", q.out_percent AS "outPercent", q.wrong_points AS "wrongPoints", s.phase_started_at AS "startedAt",
          (SELECT count(*)::int FROM quiz_questions WHERE quiz_id = q.id) AS total, clock_timestamp() >= s.phase_ends_at + make_interval(secs => $3) AS due
        FROM live_sessions s JOIN quizzes q ON q.id = s.quiz_id JOIN quiz_questions n ON n.quiz_id = q.id AND n.position = s.position
        WHERE s.id = $1 AND s.version = $2 AND s.status = 'question' FOR UPDATE OF s
      `, [sessionId, version, answerGraceSeconds]);
      if (!session || (!early && !session.due)) return false;
      const { questionId, position } = session;
      // A wrong answer may cost points, but a score never falls below zero.
      if (session.wrongPoints) await client.query(`
        UPDATE live_answers a SET points = -p.score FROM live_players p
        WHERE a.session_id = $1 AND a.question_id = $2 AND p.session_id = a.session_id AND p.account_id = a.account_id AND a.points < -p.score
      `, [sessionId, questionId]);
      await client.query(`
        UPDATE live_players p SET score = p.score + a.points FROM live_answers a
        WHERE p.session_id = $1 AND a.session_id = p.session_id AND a.account_id = p.account_id AND a.question_id = $2
      `, [sessionId, questionId]);
      const { rows: playing } = await client.query<Playing>(`
        SELECT p.account_id AS id, p.score, COALESCE(a.correct, false) AS correct,
          a.account_id IS NULL AND p.kept_position IS NULL AND (p.left_at IS NOT NULL OR COALESCE(p.connected_at > $3, false)) AS "lostConnection"
        FROM live_players p LEFT JOIN live_answers a ON a.session_id = p.session_id AND a.account_id = p.account_id AND a.question_id = $2
        WHERE p.session_id = $1 AND p.eliminated_position IS NULL
      `, [sessionId, questionId, session.startedAt]);
      const round = whoLeaves(playing, session);
      if (round.kept.length) await client.query("UPDATE live_players SET kept_position = $3 WHERE session_id = $1 AND account_id = ANY($2::uuid[])", [sessionId, round.kept, position]);
      if (round.out.length) await client.query("UPDATE live_players SET eliminated_position = $3 WHERE session_id = $1 AND account_id = ANY($2::uuid[])", [sessionId, round.out, position]);
      await client.query(`
        UPDATE live_sessions SET status = 'reveal', phase_started_at = clock_timestamp(), phase_ends_at = NULL,
          round_spared = $2, held = false, version = version + 1 WHERE id = $1
      `, [sessionId, round.spared]);
      await notify(client, sessionId, "phase");
      return true;
    });
  }

  async function gone(sessionId: string, accountId: string, host: boolean, connectionId: string) {
    // With Redis, only the connection that still owns the lease may mark the person gone — stops replica A
    // from clearing a phone that already reconnected on replica B.
    if (!(await releaseLivePresence(redis, presenceKey(sessionId, accountId), connectionId))) return;
    if (!host) {
      await database.query("UPDATE live_players SET left_at = clock_timestamp() WHERE session_id = $1 AND account_id = $2", [sessionId, accountId]);
      return;
    }
    const { rowCount } = await database.query(`UPDATE live_sessions SET host_left_at = clock_timestamp() WHERE id = $1 AND host_id = $2 AND status IN ${activeStatuses}`, [sessionId, accountId]);
    if (rowCount) await notify(database, sessionId, "phase");
  }

  // Several servers may do this at the same moment. The unique room of a quiz and the version of a room let one of them win.
  async function tick() {
    await database.query(`
      INSERT INTO live_sessions (quiz_id, code, host_id, starts_at, host_left_at)
      SELECT q.id, q.join_code, q.created_by, q.opens_at, now() FROM quizzes q
      WHERE q.mode = 'live' AND q.status = 'published' AND q.join_code IS NOT NULL AND q.opens_at BETWEEN now() - interval '10 minutes' AND now() + interval '${lobbyMinutes} minutes'
        AND NOT EXISTS (SELECT 1 FROM live_sessions WHERE quiz_id = q.id)
      ON CONFLICT DO NOTHING
    `);
    // Rooms nobody is connected to have no timer, so they are moved on here.
    const { rows } = await database.query<{ id: string; version: number; status: Status }>(`
      SELECT s.id, s.version, s.status FROM live_sessions s JOIN quizzes q ON q.id = s.quiz_id
      WHERE (s.status = 'lobby' AND s.starts_at < now() - interval '2 seconds') OR (s.status = 'question' AND s.phase_ends_at < now() - interval '4 seconds')
        OR (s.status = 'reveal' AND s.phase_started_at < now() - make_interval(secs => COALESCE(q.auto_next_seconds, ${awayPace}) + 3) AND ${movesOnSql})
    `);
    for (const { id, version, status } of rows) {
      await (status === "lobby" ? begin(id, version) : status === "question" ? closeRound(id, version, false) : moveOn(id, version)).catch(onError);
    }
  }

  return {
    tick,

    // A colleague can take over a room, so a quiz never depends on one person's phone.
    async open(accountId: string, quizId: string, takeOver = false) {
      for (let tries = 0; tries < 5; tries++) {
        // A quiz that was opened after its time still gives people two minutes to come in.
        const { rows: [created] } = await database.query<{ id: string }>(`
          INSERT INTO live_sessions (quiz_id, code, host_id, starts_at, host_left_at)
          SELECT q.id, COALESCE(q.join_code, $3), $1, greatest(q.opens_at, now() + interval '2 minutes'), now()
          FROM quizzes q WHERE q.id = $2 AND q.mode = 'live' AND q.status = 'published' AND ${staffScope}
          ON CONFLICT DO NOTHING RETURNING id
        `, [accountId, quizId, makeCode()]);
        if (created) return { kind: "opened" as const, id: created.id };
        const { rows: [running] } = await database.query<{ id: string; mine: boolean | null }>(`
          SELECT s.id, s.host_id = $1 AS mine FROM live_sessions s JOIN quizzes q ON q.id = s.quiz_id
          WHERE q.id = $2 AND s.status IN ${activeStatuses} AND ${staffScope}
        `, [accountId, quizId]);
        if (running?.mine) return { kind: "opened" as const, id: running.id };
        if (running && !takeOver) return { kind: "other_host" as const };
        if (running) {
          const { rowCount: taken } = await database.query(
            `UPDATE live_sessions SET host_id = $2, host_left_at = clock_timestamp() WHERE id = $1 AND status IN ${activeStatuses}`, [running.id, accountId]);
          if (!taken) continue;
          await notify(database, running.id, "phase");
          return { kind: "opened" as const, id: running.id };
        }
        const { rowCount } = await database.query(
          `SELECT 1 FROM quizzes q WHERE q.id = $2 AND q.mode = 'live' AND q.status = 'published' AND ${staffScope}`, [accountId, quizId]);
        if (!rowCount) return null;
      }
      return null;
    },

    // One code for both kinds. An open room takes the person in. A quiz that starts later, or that everyone plays alone, puts them on its list.
    // Joining again returns the same seat, so a dropped phone keeps its score.
    join(accountId: string, code: string) {
      return transaction(database, async (client) => {
        const { rows: [session] } = await client.query<{ id: string; quizId: string; open: boolean; hostId: string | null }>(`
          SELECT s.id, q.id AS "quizId", s.status = 'lobby' OR ${lateOpen("s")} AS open, ${currentHost} AS "hostId" FROM live_sessions s JOIN quizzes q ON q.id = s.quiz_id
          WHERE s.code = $2 AND s.status IN ${activeStatuses} AND (q.audience <> 'shivir' OR ${eligible("$1")}) FOR KEY SHARE OF s
        `, [accountId, code]);
        const enlist = (quizId: string) => client.query("INSERT INTO quiz_registrations (quiz_id, account_id) VALUES ($1, $2) ON CONFLICT DO NOTHING", [quizId, accountId]);
        if (!session) {
          const { rows: [quiz] } = await client.query<{ id: string; over: boolean }>(`
            SELECT q.id, q.status = 'cancelled' OR COALESCE(q.closes_at <= now(), false) OR EXISTS (SELECT 1 FROM live_sessions WHERE quiz_id = q.id AND status = 'finished') AS over
            FROM quizzes q WHERE q.join_code = $2 AND q.status <> 'draft' AND (q.audience <> 'shivir' OR ${eligible("$1")})
          `, [accountId, code]);
          if (!quiz) return { kind: "not_found" as const };
          if (quiz.over) return { kind: "ended" as const };
          await enlist(quiz.id);
          return { kind: "waiting" as const, quizId: quiz.id };
        }
        const seated = session.hostId === accountId || (await client.query(
          "SELECT 1 FROM live_players WHERE session_id = $1 AND account_id = $2", [session.id, accountId])).rowCount;
        if (seated) return { kind: "joined" as const, id: session.id };
        if (!session.open) return { kind: "started" as const };
        if ((await client.query("SELECT 1 FROM live_removals WHERE session_id = $1 AND account_id = $2", [session.id, accountId])).rowCount) {
          return { kind: "removed" as const };
        }
        // The name comes from the profile, never from the phone. Two people called Asha S. become "Asha S." and "Asha S. 2".
        const { rows: taken } = await client.query<{ alias: string }>("SELECT lower(alias) AS alias FROM live_players WHERE session_id = $1", [session.id]);
        if (taken.length >= limit) return { kind: "full" as const };
        const { rows: [person] } = await client.query<{ name: string }>("SELECT display_name AS name FROM accounts WHERE id = $1", [accountId]);
        const names = new Set(taken.map((player) => player.alias));
        const alias = shortName(person.name);
        let name = alias;
        for (let count = 2; names.has(name.toLowerCase()); count++) name = `${alias} ${count}`;
        await client.query("INSERT INTO live_players (session_id, account_id, alias) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", [session.id, accountId, name]);
        await enlist(session.quizId);
        await notify(client, session.id, "count");
        return { kind: "joined" as const, id: session.id };
      });
    },

    // Only from the lobby. Once a quiz is running, removing a player would change everyone's result.
    removePlayer(accountId: string, sessionId: string, playerId: string) {
      return transaction(database, async (client) => {
        const { rowCount: allowed } = await client.query(`
          SELECT 1 FROM live_sessions s JOIN quizzes q ON q.id = s.quiz_id
          WHERE s.id = $2 AND s.host_id = $1 AND s.status = 'lobby' AND ${staffScope} FOR UPDATE OF s
        `, [accountId, sessionId]);
        if (!allowed || !(await client.query("DELETE FROM live_players WHERE session_id = $1 AND account_id = $2", [sessionId, playerId])).rowCount) return false;
        await client.query("INSERT INTO live_removals (session_id, account_id) VALUES ($1, $2) ON CONFLICT DO NOTHING", [sessionId, playerId]);
        await notify(client, sessionId, "phase");
        return true;
      });
    },

    async control(accountId: string, sessionId: string, action: LiveAction, version: number) {
      if (action === "reveal") {
        const { rowCount } = await database.query(
          `SELECT 1 FROM live_sessions s JOIN quizzes q ON q.id = s.quiz_id WHERE s.id = $2 AND s.host_id = $1 AND ${staffScope}`, [accountId, sessionId]);
        if (!rowCount) return "not_found" as const;
        return await closeRound(sessionId, version, true) ? "saved" as const : "changed" as const;
      }
      return transaction(database, async (client) => {
        const { rows: [session] } = await client.query<{ status: Status; position: number; version: number; total: number; elimination: string }>(`
          SELECT s.status, s.position, s.version, q.elimination, (SELECT count(*)::int FROM quiz_questions WHERE quiz_id = q.id) AS total
          FROM live_sessions s JOIN quizzes q ON q.id = s.quiz_id
          WHERE s.id = $2 AND s.host_id = $1 AND ${staffScope} FOR UPDATE OF s
        `, [accountId, sessionId]);
        if (!session) return "not_found" as const;
        if (session.version !== version) return "changed" as const;
        const { players, alive } = await seats(client, sessionId);
        const advancing = (action === "start" && session.status === "lobby" && players > 0)
          || (action === "next" && session.status === "reveal" && !over(session.position, session.total, session.elimination, alive, players));
        const ending = (action === "finish" && session.status === "reveal")
          || (action === "cancel" && ["lobby", "question", "reveal"].includes(session.status));
        if (advancing) {
          await ask(client, sessionId);
          return "saved" as const;
        }
        if (ending) {
          await end(client, sessionId, action === "finish" ? "finished" : "cancelled");
          return "saved" as const;
        }
        if (action === "hold" && session.status === "reveal") await client.query("UPDATE live_sessions SET held = true, version = version + 1 WHERE id = $1", [sessionId]);
        else if (action === "delay" && session.status === "lobby") {
          await client.query("UPDATE live_sessions SET starts_at = greatest(starts_at, clock_timestamp()) + interval '5 minutes', version = version + 1 WHERE id = $1", [sessionId]);
        } else return "changed" as const;
        await notify(client, sessionId, "phase");
        return "saved" as const;
      });
    },

    // The key-share lock waits for a closing round, then re-checks that the question is still open.
    async answer(accountId: string, sessionId: string, questionId: string, chosen: number) {
      const { rows: [asked] } = await database.query<{ count: number; mixed: boolean }>(`
        SELECT cardinality(n.options) AS count, q.shuffle_options AS mixed FROM live_sessions s JOIN quizzes q ON q.id = s.quiz_id JOIN quiz_questions n ON n.quiz_id = q.id AND n.id = $2 WHERE s.id = $1
      `, [sessionId, questionId]);
      if (!asked || chosen >= asked.count) return null;
      const order = asked.mixed ? optionOrder(sessionId, questionId, asked.count) : Array.from({ length: asked.count }, (_, index) => index);
      const { rowCount } = await database.query(`
        WITH saved AS (
          INSERT INTO live_answers (session_id, question_id, account_id, option, correct, points, answer_ms)
          SELECT s.id, n.id, $1, $4::smallint, n.correct_option = $4,
            ${earnedSql("n.correct_option = $4", pointsSql("s.phase_started_at", "COALESCE(n.seconds, q.seconds_per_question)", "q.points_mode"),
    "n.position = (SELECT max(position) FROM quiz_questions WHERE quiz_id = q.id)")}, ${answerMsSql("s.phase_started_at")}
          FROM live_sessions s JOIN quizzes q ON q.id = s.quiz_id
          JOIN quiz_questions n ON n.quiz_id = q.id AND n.position = s.position
          JOIN live_players p ON p.session_id = s.id AND p.account_id = $1
          WHERE s.id = $2 AND n.id = $3 AND s.status = 'question' AND p.eliminated_position IS NULL
            AND clock_timestamp() BETWEEN s.phase_started_at AND s.phase_ends_at + make_interval(secs => $5)
          FOR KEY SHARE OF s
          ON CONFLICT DO NOTHING RETURNING 1
        )
        SELECT pg_notify($6, 'count:' || $2::text) FROM saved
      `, [accountId, sessionId, questionId, order[chosen], answerGraceSeconds, liveChannel]);
      if (rowCount) return chosen;
      const { rows: [existing] } = await database.query<{ option: number }>(
        "SELECT option FROM live_answers WHERE session_id = $2 AND account_id = $1 AND question_id = $3", [accountId, sessionId, questionId]);
      return existing ? order.indexOf(existing.option) : null;
    },

    async view(accountId: string, sessionId: string) {
      const state = await load(sessionId);
      if (!state) return null;
      const personal = snapshot(state)(accountId);
      return personal.host || personal.me ? personal : null;
    },

    // Every question that was asked, once the quiz is over: how many were right, and what this person chose.
    async recap(accountId: string, sessionId: string) {
      const { rows } = await database.query<QuestionText & {
        correctOption: number; translations: Translations<QuestionText>; right: number; answered: number; myOption: number | null; myMs: number | null; out: number;
      }>(`
        SELECT n.prompt, n.options, n.correct_option AS "correctOption", n.explanation, n.translations,
          count(*) FILTER (WHERE a.correct)::int AS "right", count(a.account_id)::int AS answered,
          max(a.option) FILTER (WHERE a.account_id = $1)::int AS "myOption", max(a.answer_ms) FILTER (WHERE a.account_id = $1)::int AS "myMs",
          (SELECT count(*)::int FROM live_players WHERE session_id = s.id AND eliminated_position = n.position) AS out
        FROM live_sessions s JOIN quizzes q ON q.id = s.quiz_id JOIN quiz_questions n ON n.quiz_id = q.id AND n.position <= s.position
        LEFT JOIN live_answers a ON a.session_id = s.id AND a.question_id = n.id
        WHERE s.id = $2 AND s.status = 'finished' AND (${currentHost} = $1
          OR EXISTS (SELECT 1 FROM live_players p WHERE p.session_id = s.id AND p.account_id = $1))
        GROUP BY n.id, s.id ORDER BY n.position
      `, [accountId, sessionId]);
      return rows.length ? { questions: rows.map((question) => ({ ...question, translations: finishedText(question.translations) })) } : null;
    },

    async subscribe(accountId: string, sessionId: string, send: Subscriber["send"]) {
      const { rows: [seat] } = await database.query<{ host: boolean }>(`
        SELECT COALESCE(${currentHost} = $1, false) AS host FROM live_sessions s JOIN quizzes q ON q.id = s.quiz_id WHERE s.id = $2 AND (${currentHost} = $1
          OR EXISTS (SELECT 1 FROM live_players p WHERE p.session_id = s.id AND p.account_id = $1))
      `, [accountId, sessionId]);
      if (!seat) return null;
      await listen();
      const connectionId = randomUUID();
      await redisSetEx(redis, presenceKey(sessionId, accountId), 6 * 3_600, connectionId);
      if (seat.host) {
        await database.query("UPDATE live_sessions SET host_left_at = NULL WHERE id = $1 AND host_left_at IS NOT NULL", [sessionId]);
      } else await database.query(`
        UPDATE live_players p SET left_at = NULL, connected_at = clock_timestamp(), eliminated_position = CASE WHEN back.yes THEN NULL ELSE p.eliminated_position END,
          kept_position = CASE WHEN back.yes THEN s.position ELSE p.kept_position END
        FROM live_sessions s, LATERAL (
          -- The phone was gone when the question closed and nobody had noticed yet. While its result is still shown, the person is let back in once.
          SELECT s.status = 'reveal' AND p2.eliminated_position = s.position AND p2.kept_position IS NULL AND NOT EXISTS (
            SELECT 1 FROM live_answers a JOIN quiz_questions n ON n.id = a.question_id WHERE a.session_id = s.id AND a.account_id = $2 AND n.position = s.position) AS yes
          FROM live_players p2 WHERE p2.session_id = s.id AND p2.account_id = $2
        ) back WHERE s.id = $1 AND p.session_id = s.id AND p.account_id = $2
      `, [sessionId, accountId]);
      const room = rooms.get(sessionId) ?? { subscribers: new Set<Subscriber>(), waiting: new Set<Subscriber>() };
      rooms.set(sessionId, room);
      const subscriber = { accountId, connectionId, send };
      room.subscribers.add(subscriber);
      room.waiting.add(subscriber);
      // Many phones reconnect together, so they share one load.
      if (seat.host) void notify(database, sessionId, "phase").catch(onError);
      queueMicrotask(() => void refresh(sessionId, false));
      return () => {
        room.subscribers.delete(subscriber);
        room.waiting.delete(subscriber);
        // Another tab on this process, or a newer lease on another replica, still holds presence.
        if (!closed && ![...room.subscribers].some((other) => other.accountId === accountId)) {
          void gone(sessionId, accountId, seat.host, connectionId).catch(onError);
        }
        if (room.subscribers.size) return;
        stopTimers(room);
        rooms.delete(sessionId);
      };
    },

    close() {
      closed = true;
      for (const room of rooms.values()) stopTimers(room);
      rooms.clear();
      listener?.release(true);
      listener = null;
    },
  };
}

export type Live = ReturnType<typeof createLive>;
