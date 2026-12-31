import { createHash } from "node:crypto";
import type { Redis } from "ioredis";
import type { Pool } from "pg";
import { redisGet, redisSetEx } from "../redis.js";
import { csvCell } from "../spreadsheet.js";
import { eligible, lastAttempt, revealed, shownRank } from "./quizzes.js";

export { csvCell };

export const periods = ["week", "month", "all"] as const;
export const boardSorts = ["points", "accuracy", "speed", "quizzes"] as const;
export type BoardQuery = { period: typeof periods[number]; sort: typeof boardSorts[number]; mode: "all" | "live" | "scheduled"; page: number; size: number };
type Total = { id: string; points: number; quizzes: number; correct: number; questions: number; answered: number; ms: number };
type Standing = Omit<Total, "answered" | "ms"> & { accuracy: number; seconds: number | null; rank: number };

// One lucky answer should not win on accuracy or speed, so those lists start after this many questions.
const fewest = 5;

// Best first. Two people share a place only when the tie-breaks are equal as well.
export function rankStandings(totals: Total[], sort: BoardQuery["sort"]): Standing[] {
  const people = totals.filter(({ points, correct, questions }) => points > 0 && (sort === "points" || sort === "quizzes" || questions >= fewest)
    // Fast but wrong is not a win.
    && (sort !== "speed" || correct * 2 >= questions)).map(({ answered, ms, ...person }) => ({
    ...person, accuracy: person.questions ? Math.round(person.correct / person.questions * 100) : 0, seconds: answered ? Math.round(ms / answered / 100) / 10 : null,
  }));
  const slow = (seconds: number | null) => seconds ?? Number.MAX_SAFE_INTEGER;
  type Person = typeof people[number];
  const keys: Record<BoardQuery["sort"], (person: Person) => number[]> = {
    points: (person) => [-person.points, slow(person.seconds)],
    accuracy: (person) => [-person.correct / person.questions, -person.points],
    speed: (person) => [slow(person.seconds), -person.points],
    quizzes: (person) => [-person.quizzes, -person.points],
  };
  const compare = (one: Person, two: Person) => {
    const [a, b] = [keys[sort](one), keys[sort](two)];
    return a.map((value, index) => value - b[index]).find((gap) => gap) ?? 0;
  };
  people.sort((a, b) => compare(a, b) || a.id.localeCompare(b.id));
  let rank = 1;
  return people.map((person, index) => {
    if (index && compare(people[index - 1], person)) rank = index + 1;
    return { ...person, rank };
  });
}

// Only quizzes that are over count, so a board never gives away a score early.
const finals = `
  SELECT t.quiz_id, t.account_id, t.finished_at, q.closes_at AS ended_at, COALESCE(sum(n.points), 0)::int AS score,
    count(n.question_id) FILTER (WHERE n.correct)::int AS correct, count(n.answer_ms)::int AS answered, COALESCE(sum(n.answer_ms), 0)::int AS ms,
    rank() OVER (PARTITION BY t.quiz_id ORDER BY COALESCE(sum(n.points), 0) DESC)::int AS rank, count(*) OVER (PARTITION BY t.quiz_id)::int AS players
  FROM quiz_attempts t JOIN quizzes q ON q.id = t.quiz_id
  LEFT JOIN quiz_answers n ON n.quiz_id = t.quiz_id AND n.account_id = t.account_id AND n.number = t.number
  WHERE q.status = 'published' AND t.counted AND q.closes_at <= now() GROUP BY t.quiz_id, t.account_id, t.number, q.closes_at
  UNION ALL
  SELECT s.quiz_id, p.account_id, s.phase_started_at, s.phase_started_at, p.score, n.correct, n.answered, n.ms,
    rank() OVER (PARTITION BY s.id ORDER BY p.eliminated_position DESC NULLS FIRST, p.score DESC)::int, count(*) OVER (PARTITION BY s.id)::int
  FROM live_players p JOIN live_sessions s ON s.id = p.session_id
  CROSS JOIN LATERAL (SELECT count(*) FILTER (WHERE correct)::int AS correct, count(answer_ms)::int AS answered, COALESCE(sum(answer_ms), 0)::int AS ms
    FROM live_answers WHERE session_id = s.id AND account_id = p.account_id) n
  WHERE s.status = 'finished'`;

// Others see a first name and one letter. The full name stays private.
export function shortName(name: string) {
  const [first, ...rest] = name.trim().split(/\s+/);
  const last = rest.length ? [...new Intl.Segmenter().segment(rest[rest.length - 1])][0].segment : "";
  return last ? `${first} ${last}.` : first;
}

const defaultCacheSeconds = 30;
const mostCached = 200;

export function createStandings(database: Pool, cacheSeconds = defaultCacheSeconds, redis?: Redis) {
  // In-process singleflight + short sticky cache; Redis shares totals across API processes.
  const cache = new Map<string, { until: number; totals: Promise<Total[]> }>();

  function totalsFor(quizIds: string[], period: BoardQuery["period"]) {
    const now = Date.now();
    const localKey = `${period} ${quizIds.join()}`;
    const kept = cache.get(localKey);
    if (kept && kept.until > now) return kept.totals;
    for (const [old, { until }] of cache) if (until <= now || cache.size >= mostCached) cache.delete(old);

    const redisKey = `lb:${period}:${createHash("sha256").update(quizIds.join(",")).digest("hex").slice(0, 32)}`;
    const totals = (async () => {
      if (redis && cacheSeconds > 0) {
        const hit = await redisGet(redis, redisKey);
        if (hit) {
          try { return JSON.parse(hit) as Total[]; } catch { /* treat as miss */ }
        }
      }
      const { rows } = await database.query<Total>(`
        WITH finals AS (${finals})
        SELECT f.account_id AS id, sum(f.score)::int AS points, count(*)::int AS quizzes, sum(f.correct)::int AS correct, sum(f.answered)::int AS answered, sum(f.ms)::float8 AS ms,
          sum((SELECT count(*) FROM quiz_questions WHERE quiz_id = f.quiz_id))::int AS questions
        FROM finals f WHERE f.quiz_id = ANY($1::uuid[])
          AND ($2 = 'all' OR f.ended_at >= date_trunc($2, now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata')
        GROUP BY f.account_id
      `, [quizIds, period]);
      await redisSetEx(redis, redisKey, cacheSeconds, JSON.stringify(rows));
      return rows;
    })();

    // A failed query must not be remembered.
    totals.catch(() => cache.delete(localKey));
    if (cacheSeconds > 0) cache.set(localKey, { until: now + cacheSeconds * 1_000, totals });
    return totals;
  }

  return {
    async leaderboard(accountId: string, { period, sort, mode, page, size }: BoardQuery) {
      const [{ rows: quizzes }, { rows: [me] }] = await Promise.all([
        // A maker who shows only the first three, or nobody, does not want a ranking of everyone here either.
        database.query<{ id: string; mode: string }>(`
          SELECT q.id, q.mode FROM quizzes q WHERE q.status = 'published' AND q.leaderboard = 'all' AND ${eligible("$1")} ORDER BY q.id
        `, [accountId]),
        database.query<{ visible: boolean }>("SELECT on_leaderboard AS visible FROM accounts WHERE id = $1", [accountId]),
      ]);
      const chosen = quizzes.filter((quiz) => mode === "all" || quiz.mode === mode).map(({ id }) => id);
      const ranked = chosen.length ? rankStandings(await totalsFor(chosen, period), sort) : [];
      const pages = Math.max(1, Math.ceil(ranked.length / size));
      const shown = Math.min(page, pages);
      const rows = ranked.slice((shown - 1) * size, shown * size);
      const own = ranked.find(({ id }) => id === accountId);
      // Names are read fresh, so hiding a name works at once.
      const { rows: names } = await database.query<{ id: string; name: string; visible: boolean; avatar: string | null }>(
        "SELECT a.id, a.display_name AS name, a.on_leaderboard AS visible, p.avatar FROM accounts a LEFT JOIN account_profiles p ON p.account_id = a.id WHERE a.id = ANY($1::uuid[])",
        [[...rows.map(({ id }) => id), accountId]]);
      const known = new Map(names.map((person) => [person.id, person]));
      return {
        visible: me?.visible ?? true, page: shown, pages, total: ranked.length, fewest,
        own: own ? { ...own, id: undefined, me: true, name: known.get(accountId)?.name ?? null, avatar: known.get(accountId)?.avatar ?? null } : null,
        people: rows.map(({ id, ...row }) => {
          const person = known.get(id);
          // A drawn avatar only. A photo is never sent to other people.
          return { ...row, me: id === accountId, avatar: person && (person.visible || id === accountId) ? person.avatar : null, name: !person ? null : id === accountId ? person.name : person.visible ? shortName(person.name) : null };
        }),
      };
    },

    async setVisible(accountId: string, visible: boolean) {
      await database.query("UPDATE accounts SET on_leaderboard = $2 WHERE id = $1", [accountId, visible]);
    },

    // Everything this person has played. A score still being kept back is null.
    async mine(accountId: string) {
      const { rows } = await database.query(`
        WITH finals AS (${finals}), played AS (
          SELECT quiz_id, max(finished_at) AS at FROM quiz_attempts WHERE account_id = $1 GROUP BY quiz_id
          UNION SELECT s.quiz_id, max(s.phase_started_at) FROM live_players p JOIN live_sessions s ON s.id = p.session_id
            WHERE p.account_id = $1 AND s.status = 'finished' GROUP BY s.quiz_id
        )
        SELECT q.id, q.mode, q.title, q.language, q.translations, COALESCE(f.finished_at, p.at) AS "finishedAt",
          f.quiz_id IS NOT NULL AS released, q.closes_at AS "closesAt", f.score, f.correct, ${shownRank("f.rank")} AS rank, f.players,
          COALESCE(q.mode = 'scheduled' AND last.number IS NOT NULL AND ${revealed}, false) AS "answersReady",
          (SELECT count(*)::int FROM quiz_questions WHERE quiz_id = q.id) AS total, q.pass_percent AS "passPercent"
        FROM played p JOIN quizzes q ON q.id = p.quiz_id
        LEFT JOIN LATERAL (SELECT * FROM finals WHERE quiz_id = q.id AND account_id = $1 ORDER BY finished_at DESC LIMIT 1) f ON true
        LEFT JOIN ${lastAttempt("$1")} ON true
        WHERE q.status = 'published' ORDER BY COALESCE(f.finished_at, p.at, q.opens_at) DESC, q.id LIMIT 100
      `, [accountId]);
      return rows;
    },
  };
}

export type Standings = ReturnType<typeof createStandings>;
