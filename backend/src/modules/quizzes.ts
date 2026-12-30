import { createHash, randomInt } from "node:crypto";
import type { Pool, PoolClient } from "pg";
import { transaction } from "../transaction.js";
import { warmUpQuestions } from "../companion/warm-up.js";
import { finishedText, playerText, type Locale, type QuestionText, type QuizText, type Translations } from "./languages.js";

type QuizMode = "scheduled" | "live";
// "seconds" is only set when a question needs its own time.
export type QuestionDraft = QuestionText & { correctOption: number; seconds: number | null; translations: Translations<QuestionText> };
export type QuizDraft = {
  mode: QuizMode; title: string; description: string; audience: "code" | "everyone"; opensAt: string; closesAt: string | null;
  secondsPerQuestion: number; totalSeconds: number | null; joinMinutes: number | null; language: Locale; translations: Translations<QuizText>; questions: QuestionDraft[];
  passPercent: number | null; shuffleQuestions: boolean; shuffleOptions: boolean; showScore: boolean; leaderboard: "all" | "top" | "off";
  revealAnswers: "closed" | "finished" | "each"; pointsMode: PointsMode; wrongPoints: number; finalDouble: boolean; maxAttempts: number;
  elimination: "off" | "wrong" | "lowest"; roundQuestions: number; outPercent: number; autoNextSeconds: number | null; lateJoin: boolean; together: boolean;
  remindMinutes: number | null;
};
type PointsMode = "speed" | "equal";
export type QuizAction = "publish" | "unpublish" | "cancel";
type Attempt = { number: number; position: number; begunAt: Date; startedAt: Date; finishedAt: Date | null };
type Question = QuestionText & {
  id: string; correctOption: number; translations: Translations<QuestionText>; seconds: number; expired: boolean; answered: boolean; myOption: number | null;
};
type Open = {
  id: string; total: number; closesAt: Date; language: Locale; showScore: boolean; passPercent: number | null;
  reveal: QuizDraft["revealAnswers"]; maxAttempts: number; totalSeconds: number | null; shuffleOptions: boolean;
};

// Covers the trip from the phone. The displayed timer still ends at the deadline.
export const answerGraceSeconds = 1.5;
const roleFor = (mode: QuizMode) => mode === "live" ? "live_host" : "quiz_admin";
const modeRole = "CASE q.mode WHEN 'live' THEN 'live_host' ELSE 'quiz_admin' END";
const superAdmin = "EXISTS (SELECT 1 FROM platform_super_admins WHERE account_id = $1)";
// A quiz belongs to the person who made it and to colleagues with the same role in the same team. An older quiz belongs to the staff of its Shivir.
const team = (memberships: string) => `EXISTS (
  SELECT 1 FROM ${memberships} m WHERE m.account_id = $1 AND m.role = ${modeRole} AND CASE WHEN q.shivir_id IS NOT NULL THEN m.shivir_id = q.shivir_id
    ELSE q.created_by = $1 OR EXISTS (SELECT 1 FROM ${memberships} o WHERE o.account_id = q.created_by AND o.shivir_id = m.shivir_id AND o.role = m.role) END
)`;
export const staffScope = `(${team("active_memberships")} OR (q.shivir_id IS NULL AND ${superAdmin}))`;
// Results can still be read when a Shivir is over and archived.
export const resultScope = `(${team("memberships")} OR ${superAdmin})`;

// Open to all, joined with the code, or, for an older quiz, part of its Shivir.
export const eligible = (account: string) => `(q.audience = 'everyone'
  OR EXISTS (SELECT 1 FROM quiz_registrations g WHERE g.quiz_id = q.id AND g.account_id = ${account})
  OR EXISTS (SELECT 1 FROM quiz_attempts g WHERE g.quiz_id = q.id AND g.account_id = ${account})
  OR EXISTS (SELECT 1 FROM memberships m WHERE m.shivir_id = q.shivir_id AND m.account_id = ${account})
  OR EXISTS (SELECT 1 FROM effective_parent_child_links l WHERE l.shivir_id = q.shivir_id AND l.parent_account_id = ${account}))`;

// Letters and digits that nobody mixes up, so a code can be read out loud.
const codeLetters = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export const makeCode = () => Array.from({ length: 6 }, () => codeLetters[randomInt(codeLetters.length)]).join("");
// A place is only told where the maker shows places.
export const shownRank = (rank: string) => `CASE WHEN q.leaderboard = 'all' OR (q.leaderboard = 'top' AND ${rank} <= 3) THEN ${rank} END`;

// 100 points for a correct answer, plus up to 50 for speed. The first moments are free, so a script gains nothing by being instant.
const freeSeconds = 1.5;
// With "equal" points nobody is hurried, and every correct answer is worth 100.
export const pointsSql = (started: string, seconds: string, mode: string) =>
  `100 + CASE WHEN ${mode} = 'equal' THEN 0 ELSE round(50 * greatest(0, 1 - greatest(0, extract(epoch FROM clock_timestamp() - ${started}) - ${freeSeconds}) / ${seconds}))::int END`;
// The last question can count double. A wrong answer can cost points.
export const earnedSql = (correct: string, right: string, last: string) =>
  `CASE WHEN ${correct} THEN (${right}) * CASE WHEN q.final_double AND ${last} THEN 2 ELSE 1 END ELSE -q.wrong_points END`;
export const answerMsSql = (started: string) => `round(extract(epoch FROM clock_timestamp() - ${started}) * 1000)::int`;
// Nobody reads a question and four options this fast. Staff see the count and decide; nothing is taken away automatically.
const tooFastMs = 800;

// Late guests of a live quiz "q", with its session under the given name. When a wrong answer can put people out, coming in later would be an advantage,
// so the door closes with the first question. When nobody goes out, missed questions simply earn nothing.
export const lateOpen = (session: string) => `(q.late_join AND CASE WHEN q.elimination <> 'off' THEN ${session}.status = 'question' AND ${session}.position = 0
  ELSE ${session}.status = 'question' OR (${session}.status = 'reveal' AND ${session}.position + 1 < (SELECT count(*) FROM quiz_questions WHERE quiz_id = q.id)) END)`;

// A fixed order of the options for one player, or for one live room, so "the answer is B" helps nobody else.
// The author's order never leaves the server while the quiz is open.
export function optionOrder(owner: string, questionId: string, count: number) {
  const digest = createHash("sha256").update(`${owner}:${questionId}`).digest();
  return Array.from({ length: count }, (_, index) => index).sort((a, b) => digest.readUInt32BE(a * 4) - digest.readUInt32BE(b * 4) || a - b);
}

// Whether a person may see the answers of a quiz row "q". "last" is their newest attempt, from lastAttempt below.
export const revealed = "(q.closes_at <= now() OR (q.reveal_answers <> 'closed' AND last.finished_at IS NOT NULL AND last.number >= q.max_attempts))";
export const lastAttempt = (account: string) => `LATERAL (
  SELECT number, finished_at FROM quiz_attempts WHERE quiz_id = q.id AND account_id = ${account} ORDER BY number DESC LIMIT 1
) last`;

// The order in which one player gets the questions.
const personalOrder = (account: string, number: string) =>
  `CASE WHEN q.shuffle_questions THEN md5(${account}::uuid::text || n.id::text || CASE WHEN ${number}::int > 1 THEN ${number}::int::text ELSE '' END) END, n.position`;

async function saveQuestions(client: PoolClient, quizId: string, questions: QuestionDraft[]) {
  await client.query("DELETE FROM quiz_questions WHERE quiz_id = $1", [quizId]);
  await client.query(`
    INSERT INTO quiz_questions (quiz_id, position, prompt, options, correct_option, explanation, translations, seconds)
    SELECT $1, i.position, i.prompt, ARRAY(SELECT jsonb_array_elements_text(i.options)), i."correctOption", i.explanation, i.translations, i.seconds
    FROM jsonb_to_recordset($2::jsonb)
      AS i(position int, prompt text, options jsonb, "correctOption" int, explanation text, translations jsonb, seconds int)
  `, [quizId, JSON.stringify(questions.map((question, position) => ({ ...question, position })))]);
}

// Everything a maker can set apart from the texts, with the column it is kept in.
const columns = {
  opensAt: "opens_at", closesAt: "closes_at", secondsPerQuestion: "seconds_per_question", totalSeconds: "total_seconds", joinMinutes: "join_minutes",
  passPercent: "pass_percent", shuffleQuestions: "shuffle_questions", shuffleOptions: "shuffle_options", showScore: "show_score", leaderboard: "leaderboard",
  revealAnswers: "reveal_answers", pointsMode: "points_mode", wrongPoints: "wrong_points", finalDouble: "final_double", maxAttempts: "max_attempts",
  elimination: "elimination", roundQuestions: "round_questions", outPercent: "out_percent", autoNextSeconds: "auto_next_seconds", lateJoin: "late_join",
  together: "together", remindMinutes: "remind_minutes",
} as const satisfies Partial<Record<keyof QuizDraft, string>>;
const saved = { title: "title", description: "description", audience: "audience", language: "language", translations: "translations", ...columns };
const savedColumns = Object.values(saved);
const savedValues = (draft: QuizDraft) => (Object.keys(saved) as (keyof typeof saved)[]).map((name) => draft[name]);

export function createQuizzes(database: Pool) {
  // The newest attempt and the question it is on. The row lock serializes two tabs.
  async function current(client: PoolClient, quiz: Open, accountId: string) {
    const { rows: [attempt] } = await client.query<Attempt>(`
      SELECT number, position, started_at AS "begunAt", question_started_at AS "startedAt", finished_at AS "finishedAt"
      FROM quiz_attempts WHERE quiz_id = $1 AND account_id = $2 ORDER BY number DESC LIMIT 1 FOR UPDATE
    `, [quiz.id, accountId]);
    if (!attempt) return null;
    const place = await at(client, quiz, accountId, attempt);
    if (place.question?.expired && quiz.totalSeconds) return finish(client, quiz, accountId, attempt);
    // Only the question whose time ran out is lost, because nobody has seen the next ones.
    // When answers are shown one by one, the person first sees what it was and then moves on themselves.
    return place.question?.expired && quiz.reveal !== "each" ? step(client, quiz, accountId, attempt) : place;
  }

  // The question at the attempt's place in this player's order. A later attempt gets an order of its own.
  async function at(client: PoolClient, quiz: Open, accountId: string, attempt: Attempt) {
    if (attempt.finishedAt) return { attempt, question: null };
    const { rows: [question] } = await client.query<Question>(`
      SELECT n.id, n.prompt, n.options, n.correct_option AS "correctOption", n.explanation, n.translations,
        COALESCE(n.seconds, q.seconds_per_question) AS seconds, a.option AS "myOption", a.question_id IS NOT NULL AS answered,
        clock_timestamp() > $5::timestamptz + make_interval(secs => COALESCE(q.total_seconds, n.seconds, q.seconds_per_question) + $6::float8) AS expired
      FROM quiz_questions n JOIN quizzes q ON q.id = n.quiz_id
      LEFT JOIN quiz_answers a ON a.quiz_id = q.id AND a.account_id = $3::uuid AND a.number = $4::int AND a.question_id = n.id
      WHERE n.quiz_id = $1
      ORDER BY ${personalOrder("$3", "$4")} LIMIT 1 OFFSET $2
    `, [quiz.id, attempt.position, accountId, attempt.number, quiz.totalSeconds ? attempt.begunAt : attempt.startedAt, answerGraceSeconds]);
    return { attempt, question };
  }

  async function step(client: PoolClient, quiz: Open, accountId: string, { number }: Attempt) {
    const { rows: [attempt] } = await client.query<Attempt>(`
      UPDATE quiz_attempts SET position = position + 1, question_started_at = clock_timestamp(),
        finished_at = CASE WHEN position + 1 >= $4 THEN clock_timestamp() END
      WHERE quiz_id = $1 AND account_id = $2 AND number = $3
      RETURNING number, position, started_at AS "begunAt", question_started_at AS "startedAt", finished_at AS "finishedAt"
    `, [quiz.id, accountId, number, quiz.total]);
    if (attempt.finishedAt && number > 1) await countBest(client, quiz.id, accountId, number);
    return at(client, quiz, accountId, attempt);
  }

  // The time for the whole quiz is over. Questions that were not reached stay unanswered.
  async function finish(client: PoolClient, quiz: Open, accountId: string, attempt: Attempt) {
    const finishedAt = new Date(Math.min(attempt.begunAt.getTime() + quiz.totalSeconds! * 1_000, quiz.closesAt.getTime()));
    await client.query("UPDATE quiz_attempts SET finished_at = $4 WHERE quiz_id = $1 AND account_id = $2 AND number = $3", [quiz.id, accountId, attempt.number, finishedAt]);
    if (attempt.number > 1) await countBest(client, quiz.id, accountId, attempt.number);
    return { attempt: { ...attempt, finishedAt }, question: null };
  }

  // One attempt in numbers. The longest run of right answers follows the order this person got the questions in.
  async function tally(client: Pick<PoolClient, "query">, quizId: string, accountId: string, number: number) {
    const { rows } = await client.query<{ correct: boolean | null; points: number | null; ms: number | null }>(`
      SELECT a.correct, a.points, a.answer_ms AS ms FROM quiz_questions n JOIN quizzes q ON q.id = n.quiz_id
      LEFT JOIN quiz_answers a ON a.quiz_id = q.id AND a.account_id = $2 AND a.number = $3 AND a.question_id = n.id
      WHERE n.quiz_id = $1 ORDER BY ${personalOrder("$2", "$3")}
    `, [quizId, accountId, number]);
    let run = 0, streak = 0;
    for (const { correct } of rows) streak = Math.max(streak, run = correct ? run + 1 : 0);
    const count = (value: boolean) => rows.filter(({ correct }) => correct === value).length;
    return {
      score: rows.reduce((sum, { points }) => sum + (points ?? 0), 0), correct: count(true), wrong: count(false), streak,
      seconds: Math.round(rows.reduce((sum, { ms }) => sum + (ms ?? 0), 0) / 1_000),
    };
  }

  // A finished later attempt takes over only when it scored more than the one that counts now.
  async function countBest(client: PoolClient, quizId: string, accountId: string, number: number) {
    const { rowCount: better } = await client.query(`
      SELECT 1 FROM quiz_attempts t WHERE t.quiz_id = $1 AND t.account_id = $2 AND t.counted
        AND (SELECT COALESCE(sum(points), 0) FROM quiz_answers WHERE quiz_id = $1 AND account_id = $2 AND number = $3)
          > (SELECT COALESCE(sum(points), 0) FROM quiz_answers WHERE quiz_id = $1 AND account_id = $2 AND number = t.number)
    `, [quizId, accountId, number]);
    if (!better) return;
    await client.query("UPDATE quiz_attempts SET counted = false WHERE quiz_id = $1 AND account_id = $2 AND counted", [quizId, accountId]);
    await client.query("UPDATE quiz_attempts SET counted = true WHERE quiz_id = $1 AND account_id = $2 AND number = $3", [quizId, accountId, number]);
  }

  async function view(client: PoolClient, quiz: Open, accountId: string, { attempt, question }: { attempt: Attempt; question: Question | null }) {
    const { rows: [{ now }] } = await client.query<{ now: Date }>("SELECT clock_timestamp() AS now");
    const base = { total: quiz.total, position: attempt.position, serverNow: now, closesAt: quiz.closesAt };
    if (!question) {
      const mine = await tally(client, quiz.id, accountId, attempt.number);
      const { rows: [{ best }] } = await client.query<{ best: number }>(`
        SELECT COALESCE(sum(n.points), 0)::int AS best FROM quiz_attempts t
        JOIN quiz_answers n ON n.quiz_id = t.quiz_id AND n.account_id = t.account_id AND n.number = t.number WHERE t.quiz_id = $1 AND t.account_id = $2 AND t.counted
      `, [quiz.id, accountId]);
      const attemptsLeft = Math.max(0, quiz.maxAttempts - attempt.number);
      const answersReady = quiz.reveal !== "closed" && !attemptsLeft;
      // Only totals. Which answers were right stays closed until the quiz lets this person see them.
      return {
        ...base, finished: true as const, number: attempt.number, attemptsLeft, answersReady,
        result: quiz.showScore || answersReady ? { ...mine, best, passPercent: quiz.passPercent } : null,
      };
    }
    const order = orderFor(quiz, accountId, question);
    const shuffled = (options: string[]) => order.map((place) => options[place]);
    const deadline = Math.min(quiz.totalSeconds ? attempt.begunAt.getTime() + quiz.totalSeconds * 1_000 : attempt.startedAt.getTime() + question.seconds * 1_000, quiz.closesAt.getTime());
    // Reached only when this quiz shows each answer at once, and only for a question that is already over.
    const over = quiz.reveal === "each" && (question.answered || question.expired);
    return {
      ...base, finished: false as const, endsAt: new Date(deadline), secondsPerQuestion: quiz.totalSeconds ?? question.seconds, wholeQuiz: quiz.totalSeconds !== null, language: quiz.language,
      question: {
        id: question.id, prompt: question.prompt, options: shuffled(question.options),
        translations: Object.fromEntries(Object.entries(playerText(question.translations)).map(([locale, text]) => [locale, { ...text, options: shuffled(text.options) }])),
      },
      feedback: over ? {
        option: question.myOption === null ? null : order.indexOf(question.myOption), correctOption: order.indexOf(question.correctOption), explanation: question.explanation,
        explanations: Object.fromEntries(Object.entries(finishedText(question.translations)).map(([locale, { explanation }]) => [locale, explanation])),
      } : null,
    };
  }

  const orderFor = (quiz: Open, accountId: string, { id, options }: Question) => quiz.shuffleOptions ? optionOrder(accountId, id, options.length) : options.map((_, index) => index);

  async function openQuiz(client: PoolClient, quizId: string, accountId: string) {
    const { rows: [quiz] } = await client.query<Open & { open: boolean; early: boolean; late: boolean }>(`
      SELECT q.id, q.closes_at AS "closesAt", q.language, q.show_score AS "showScore", q.pass_percent AS "passPercent",
        q.reveal_answers AS reveal, q.max_attempts AS "maxAttempts", (SELECT count(*)::int FROM quiz_questions WHERE quiz_id = q.id) AS total,
        q.total_seconds AS "totalSeconds", q.shuffle_options AS "shuffleOptions", clock_timestamp() < q.opens_at AS early,
        COALESCE(clock_timestamp() > q.opens_at + make_interval(mins => q.join_minutes), false) AS late, clock_timestamp() >= q.opens_at AND clock_timestamp() < q.closes_at AS open
      FROM quizzes q
      WHERE q.id = $1 AND q.mode = 'scheduled' AND q.status = 'published' AND ${eligible("$2")} FOR KEY SHARE OF q
    `, [quizId, accountId]);
    return quiz;
  }

  return {
    async manageable(accountId: string) {
      const { rows } = await database.query<{ mode: QuizMode }>(`
        SELECT DISTINCT CASE role WHEN 'live_host' THEN 'live' ELSE 'scheduled' END AS mode FROM active_memberships WHERE account_id = $1 AND role IN ('quiz_admin', 'live_host') ORDER BY mode DESC
      `, [accountId]);
      const { rows: quizzes } = await database.query(`
        SELECT q.id, q.mode, q.title, q.status, q.opens_at AS "opensAt", q.closes_at AS "closesAt", q.language, q.audience, q.elimination,
          CASE WHEN q.status = 'published' THEN q.join_code END AS "joinCode", ${staffScope} AS "mayEdit",
          (SELECT count(*)::int FROM quiz_registrations WHERE quiz_id = q.id) AS "registeredCount",
          EXISTS (SELECT 1 FROM live_sessions WHERE quiz_id = q.id AND status = 'finished') AS "liveFinished",
          (SELECT count(*)::int FROM quiz_questions WHERE quiz_id = q.id) AS "questionCount",
          l.id AS "sessionId", COALESCE(l.host_id = $1, false) AS hosting,
          (q.mode = 'scheduled' AND q.opens_at <= now()) OR EXISTS (SELECT 1 FROM live_sessions WHERE quiz_id = q.id) AS started,
          COALESCE(q.closes_at <= now(), false) AS closed
        FROM quizzes q LEFT JOIN live_sessions l ON l.quiz_id = q.id AND l.status IN ('lobby', 'question', 'reveal')
        WHERE ${resultScope} ORDER BY q.opens_at DESC, q.id LIMIT 100
      `, [accountId]);
      return { modes: rows.map(({ mode }) => mode), quizzes };
    },

    async draft(accountId: string, quizId: string) {
      const { rows: [quiz] } = await database.query(`
        SELECT q.id, q.mode, q.title, q.description, CASE q.audience WHEN 'shivir' THEN 'code' ELSE q.audience END AS audience, q.status, q.revision, q.language, q.translations,
          ${Object.entries(columns).map(([name, column]) => `q.${column} AS "${name}"`).join(", ")},
          (SELECT COALESCE(json_agg(json_build_object('prompt', prompt, 'options', options, 'correctOption', correct_option, 'seconds', seconds,
            'explanation', explanation, 'translations', translations) ORDER BY position), '[]'::json) FROM quiz_questions WHERE quiz_id = q.id) AS questions
        FROM quizzes q WHERE q.id = $2 AND ${staffScope}
      `, [accountId, quizId]);
      return quiz ?? null;
    },

    create(accountId: string, draft: QuizDraft) {
      return transaction(database, async (client) => {
        const role = await client.query("SELECT 1 FROM active_memberships WHERE account_id = $1 AND role = $2 LIMIT 1", [accountId, roleFor(draft.mode)]);
        if (!role.rowCount) return null;
        const { rows: [quiz] } = await client.query<{ id: string; revision: number }>(`
          INSERT INTO quizzes (created_by, mode, ${savedColumns.join(", ")}) VALUES ($1, $2, ${savedColumns.map((_, index) => `$${index + 3}`).join(", ")}) RETURNING id, revision
        `, [accountId, draft.mode, ...savedValues(draft)]);
        await saveQuestions(client, quiz.id, draft.questions);
        return quiz;
      });
    },

    update(accountId: string, quizId: string, revision: number, draft: QuizDraft) {
      return transaction(database, async (client) => {
        const { rows: [quiz] } = await client.query<{ revision: number; status: string; mode: QuizMode }>(
          `SELECT q.revision, q.status, q.mode FROM quizzes q WHERE q.id = $2 AND ${staffScope} FOR UPDATE OF q`, [accountId, quizId]);
        if (!quiz || quiz.mode !== draft.mode) return { kind: "not_found" as const };
        if (quiz.status !== "draft" || quiz.revision !== revision) return { kind: "changed" as const };
        await client.query(`UPDATE quizzes SET ${savedColumns.map((column, index) => `${column} = $${index + 2}`).join(", ")}, revision = revision + 1 WHERE id = $1`,
          [quizId, ...savedValues(draft)]);
        await saveQuestions(client, quizId, draft.questions);
        return { kind: "saved" as const, revision: revision + 1 };
      });
    },

    changeStatus(accountId: string, quizId: string, action: QuizAction) {
      return transaction(database, async (client) => {
        const { rows: [quiz] } = await client.query<{ status: string; ready: boolean; started: boolean; running: boolean; over: boolean }>(`
          SELECT q.status,
            -- With "the lowest leave", a round has to end before the last question.
            (SELECT count(*) FROM quiz_questions WHERE quiz_id = q.id) > CASE q.elimination WHEN 'lowest' THEN q.round_questions ELSE 0 END
              AND (q.closes_at IS NULL OR q.closes_at > now()) AS ready,
            (q.mode = 'scheduled' AND q.opens_at <= now()) OR EXISTS (SELECT 1 FROM live_sessions WHERE quiz_id = q.id) AS started,
            EXISTS (SELECT 1 FROM live_sessions WHERE quiz_id = q.id AND status IN ('lobby', 'question', 'reveal')) AS running,
            q.status = 'published' AND (COALESCE(q.closes_at <= now(), false)
              OR EXISTS (SELECT 1 FROM live_sessions WHERE quiz_id = q.id AND status = 'finished')) AS over
          FROM quizzes q WHERE q.id = $2 AND ${staffScope} FOR UPDATE OF q
        `, [accountId, quizId]);
        if (!quiz) return "not_found" as const;
        const next = action === "publish" ? quiz.status === "draft" && quiz.ready && "published"
          : action === "unpublish" ? quiz.status === "published" && !quiz.started && "draft"
            // Cancelling a finished quiz would hide everyone's results.
            : quiz.status !== "cancelled" && !quiz.running && !quiz.over && "cancelled";
        if (!next) return "not_ready" as const;
        await client.query(`
          UPDATE quizzes SET status = $2, revision = revision + 1, published_at = CASE WHEN $2 = 'published' THEN now() ELSE published_at END WHERE id = $1
        `, [quizId, next]);
        if (next === "published") {
          // The unique index has the last word. Two equal codes in 887 million are found here first.
          let code = makeCode();
          while ((await client.query("SELECT 1 FROM quizzes WHERE join_code = $1", [code])).rowCount) code = makeCode();
          await client.query("UPDATE quizzes SET join_code = COALESCE(join_code, $2) WHERE id = $1", [quizId, code]);
        }
        return "saved" as const;
      });
    },

    async results(accountId: string, quizId: string) {
      const { rows: [quiz] } = await database.query<{
        title: string; mode: QuizMode; elimination: string; registered: number; questions: number; passPercent: number | null; closed: boolean; maxAttempts: number; sessionId: string | null;
      }>(`
        SELECT q.title, q.mode, q.elimination, q.pass_percent AS "passPercent", COALESCE(q.closes_at <= now(), true) AS closed, q.max_attempts AS "maxAttempts",
          (SELECT count(*)::int FROM quiz_registrations WHERE quiz_id = q.id) AS registered, (SELECT count(*)::int FROM quiz_questions WHERE quiz_id = q.id) AS questions,
          (SELECT id FROM live_sessions WHERE quiz_id = q.id AND status = 'finished' ORDER BY created_at DESC LIMIT 1) AS "sessionId"
        FROM quizzes q WHERE q.id = $2 AND ${resultScope}
      `, [accountId, quizId]);
      if (!quiz) return null;
      const { sessionId, ...details } = quiz;
      const live = quiz.mode === "live";
      const key = live ? sessionId : quizId;
      const { rows: players } = await database.query<{ name: string; finished: boolean; score: number; correct: number }>(live ? `
        SELECT a.display_name AS name, p.alias, true AS finished, 1 AS attempts, p.score, p.eliminated_position::int AS "outAt",
          count(*) FILTER (WHERE NOT n.correct)::int AS wrong, round(COALESCE(sum(n.answer_ms), 0) / 1000.0)::int AS seconds,
          count(*) FILTER (WHERE n.correct)::int AS correct, count(*) FILTER (WHERE n.answer_ms < $2)::int AS "tooFast",
          rank() OVER (ORDER BY p.eliminated_position DESC NULLS FIRST, p.score DESC)::int AS rank
        FROM live_players p JOIN accounts a ON a.id = p.account_id
        LEFT JOIN live_answers n ON n.session_id = p.session_id AND n.account_id = p.account_id
        WHERE p.session_id = $1 GROUP BY a.id, p.session_id, p.account_id ORDER BY rank, a.display_name, a.id LIMIT 500
      ` : `
        SELECT a.display_name AS name, NULL AS alias, t.finished_at IS NOT NULL AS finished, COALESCE(sum(n.points), 0)::int AS score, NULL AS "outAt",
          count(*) FILTER (WHERE NOT n.correct)::int AS wrong, round(COALESCE(sum(n.answer_ms), 0) / 1000.0)::int AS seconds,
          count(*) FILTER (WHERE n.correct)::int AS correct, count(*) FILTER (WHERE n.answer_ms < $2)::int AS "tooFast",
          (SELECT count(*)::int FROM quiz_attempts WHERE quiz_id = $1 AND account_id = a.id) AS attempts,
          rank() OVER (ORDER BY COALESCE(sum(n.points), 0) DESC)::int AS rank
        FROM quiz_attempts t JOIN accounts a ON a.id = t.account_id
        LEFT JOIN quiz_answers n ON n.quiz_id = t.quiz_id AND n.account_id = t.account_id AND n.number = t.number
        WHERE t.quiz_id = $1 AND t.counted GROUP BY a.id, t.finished_at ORDER BY rank, a.display_name, a.id LIMIT 500
      `, [key, tooFastMs]);
      // How often each question was answered right, and which answers were chosen.
      const { rows: asked } = await database.query(`
        SELECT n.prompt, n.options, n.correct_option AS "correctOption", n.explanation, count(g.option)::int AS answered, count(*) FILTER (WHERE g.correct)::int AS "right",
          ARRAY(SELECT count(*) FILTER (WHERE x.option = place)::int FROM generate_series(0, cardinality(n.options) - 1) AS place LEFT JOIN given x ON x.question_id = n.id GROUP BY place ORDER BY place) AS counts
        FROM quiz_questions n LEFT JOIN given g ON g.question_id = n.id WHERE n.quiz_id = $1 GROUP BY n.id ORDER BY n.position
      `.replace("SELECT", `WITH given AS (${live ? "SELECT question_id, option, correct FROM live_answers WHERE session_id = $2"
        : "SELECT a.question_id, a.option, a.correct FROM quiz_answers a JOIN quiz_attempts t ON t.quiz_id = a.quiz_id AND t.account_id = a.account_id AND t.number = a.number WHERE t.quiz_id = $2 AND t.counted"}) SELECT`),
      [quizId, key]);
      const { rows: missing } = await database.query<{ name: string }>(`
        SELECT a.display_name AS name FROM quiz_registrations r JOIN accounts a ON a.id = r.account_id WHERE r.quiz_id = $1 AND NOT EXISTS (
          SELECT 1 FROM ${live ? "live_players p WHERE p.session_id" : "quiz_attempts p WHERE p.quiz_id"} = $2 AND p.account_id = r.account_id) ORDER BY a.display_name, a.id LIMIT 500
      `, [quizId, key]);
      const shares = players.filter(({ finished }) => finished).map(({ correct }) => quiz.questions ? Math.round(correct / quiz.questions * 100) : 0);
      return {
        ...details, players, asked, missing: missing.map(({ name }) => name),
        average: shares.length ? Math.round(shares.reduce((sum, share) => sum + share, 0) / shares.length) : null,
        // People per fifth of the scale: 0 to 19 percent, 20 to 39, and so on.
        spread: Array.from({ length: 5 }, (_, fifth) => shares.filter((share) => Math.min(4, Math.floor(share / 20)) === fifth).length),
      };
    },

    async available(accountId: string) {
      const { rows } = await database.query(`
        SELECT q.id, q.mode, q.title, q.description, q.opens_at AS "opensAt", q.closes_at AS "closesAt",
          q.seconds_per_question AS "secondsPerQuestion", n.count AS "questionCount", n.longest AS "longestSeconds", n.mixed AS "mixedSeconds",
          q.points_mode AS "pointsMode", q.reveal_answers AS "revealAnswers", q.max_attempts AS "maxAttempts", COALESCE(last.number, 0)::int AS attempts,
          q.total_seconds AS "totalSeconds", q.join_minutes AS "joinMinutes", q.elimination, q.round_questions AS "roundQuestions", q.leaderboard, q.wrong_points AS "wrongPoints",
          q.final_double AS "finalDouble", q.together, q.auto_next_seconds AS "autoNextSeconds", q.late_join AS "lateJoin", l.id AS "sessionId", l.starts_at AS "startsAt",
          q.language, q.translations, q.published_at AS "publishedAt", q.pass_percent AS "passPercent", r.quiz_id IS NOT NULL AS registered,
          (SELECT count(*)::int FROM quiz_registrations WHERE quiz_id = q.id) AS "registeredCount",
          -- Whoever may play joins an open lobby with one tap instead of typing the code. A player can always go back in.
          CASE WHEN l.status = 'lobby' OR ${lateOpen("l")}
            OR EXISTS (SELECT 1 FROM live_players WHERE session_id = l.id AND account_id = $1) THEN l.code END AS "joinCode",
          CASE WHEN last.number IS NULL THEN 'new' WHEN last.finished_at IS NULL THEN 'started' ELSE 'finished' END AS attempt,
          COALESCE(q.mode = 'scheduled' AND last.number IS NOT NULL AND ${revealed}, false) AS "answersReady",
          COALESCE(l.status = 'lobby' OR ${lateOpen("l")}, false) AS "liveOpen", COALESCE(l.status <> 'lobby', false) AS "liveRunning", now() AS "serverNow"
        FROM quizzes q CROSS JOIN LATERAL (
          SELECT count(*)::int, max(COALESCE(seconds, q.seconds_per_question))::int AS longest, COALESCE(min(COALESCE(seconds, q.seconds_per_question)) < max(COALESCE(seconds, q.seconds_per_question)), false) AS mixed
          FROM quiz_questions WHERE quiz_id = q.id
        ) n
        LEFT JOIN ${lastAttempt("$1")} ON true
        LEFT JOIN quiz_registrations r ON r.quiz_id = q.id AND r.account_id = $1
        LEFT JOIN live_sessions l ON l.quiz_id = q.id AND l.status IN ('lobby', 'question', 'reveal')
        WHERE q.status = 'published' AND ${eligible("$1")} AND COALESCE(q.closes_at, q.opens_at) > now() - interval '30 days'
          AND (q.mode = 'scheduled' OR l.id IS NOT NULL OR NOT EXISTS (SELECT 1 FROM live_sessions WHERE quiz_id = q.id AND status = 'finished'))
        ORDER BY q.opens_at, q.id LIMIT 100
      `, [accountId]);
      return rows;
    },

    // What a person sees while waiting: the exact start, and who is coming.
    async lobby(accountId: string, quizId: string) {
      const { rows: [quiz] } = await database.query<{ opensAt: Date; count: number }>(`
        SELECT q.id, q.mode, q.title, q.language, q.translations, q.opens_at AS "opensAt", q.closes_at AS "closesAt", clock_timestamp() AS "serverNow",
          (SELECT count(*)::int FROM quiz_registrations WHERE quiz_id = q.id) AS count,
          CASE WHEN l.status = 'lobby' OR ${lateOpen("l")} THEN l.code END AS "joinCode",
          EXISTS (SELECT 1 FROM quiz_registrations WHERE quiz_id = q.id AND account_id = $1) AS registered
        FROM quizzes q LEFT JOIN live_sessions l ON l.quiz_id = q.id AND l.status IN ('lobby', 'question', 'reveal')
        WHERE q.id = $2 AND q.status = 'published' AND ${eligible("$1")}
      `, [accountId, quizId]);
      if (!quiz) return null;
      const { rows: faces } = await database.query<{ avatar: string | null }>(`
        SELECT f.avatar FROM quiz_registrations r JOIN account_profiles f ON f.account_id = r.account_id WHERE r.quiz_id = $1 AND f.avatar IS NOT NULL ORDER BY r.registered_at DESC LIMIT 5
      `, [quizId]);
      return { ...quiz, faces: faces.map(({ avatar }) => avatar) };
    },

    // A few easy questions from the checked notes. One that is also in the quiz is left out, because its answer would be given away.
    async warmUp(quizId: string) {
      const { rows } = await database.query<{ prompt: string; translations: Translations<QuestionText> }>("SELECT prompt, translations FROM quiz_questions WHERE quiz_id = $1", [quizId]);
      const used = new Set(rows.flatMap(({ prompt, translations }) => [prompt, ...Object.values(translations).map((text) => text.prompt)]));
      return warmUpQuestions((prompts) => !prompts.some((prompt) => used.has(prompt)), 3);
    },

    // Registering asks for a reminder and shows staff who is coming. Playing never requires it.
    async register(accountId: string, quizId: string, registered: boolean) {
      if (!registered) {
        await database.query("DELETE FROM quiz_registrations WHERE quiz_id = $1 AND account_id = $2", [quizId, accountId]);
        return true;
      }
      const { rowCount } = await database.query(`
        INSERT INTO quiz_registrations (quiz_id, account_id)
        SELECT q.id, $1 FROM quizzes q WHERE q.id = $2 AND q.status = 'published' AND ${eligible("$1")}
          AND CASE q.mode WHEN 'scheduled' THEN q.closes_at > now()
            ELSE NOT EXISTS (SELECT 1 FROM live_sessions l WHERE l.quiz_id = q.id AND l.status NOT IN ('lobby', 'cancelled') AND NOT ${lateOpen("l")}) END
        ON CONFLICT (quiz_id, account_id) DO UPDATE SET registered_at = quiz_registrations.registered_at
      `, [accountId, quizId]);
      return Boolean(rowCount);
    },

    // "again" asks for a new attempt. Without it, starting twice returns the attempt that is already there.
    attempt(accountId: string, quizId: string, start: boolean, again = false) {
      return transaction(database, async (client) => {
        const quiz = await openQuiz(client, quizId, accountId);
        if (!quiz) return { kind: "not_found" as const };
        if (!quiz.open) return { kind: quiz.early ? "early" as const : "closed" as const };
        let place = await current(client, quiz, accountId);
        if (start && !place) {
          if (quiz.late) return { kind: "late" as const };
          await client.query("INSERT INTO quiz_attempts (quiz_id, account_id) VALUES ($1, $2) ON CONFLICT DO NOTHING", [quizId, accountId]);
          place = await current(client, quiz, accountId);
        }
        if (place && again && place.attempt.finishedAt && place.attempt.number < quiz.maxAttempts) {
          await client.query("INSERT INTO quiz_attempts (quiz_id, account_id, number, counted) VALUES ($1, $2, $3, false)", [quizId, accountId, place.attempt.number + 1]);
          place = await current(client, quiz, accountId);
        }
        return place ? { kind: "attempt" as const, attempt: await view(client, quiz, accountId, place) } : { kind: "not_found" as const };
      });
    },

    // For a quiz that shows each answer: the clock of the next question starts when the person is ready for it.
    // With one clock for the whole quiz, it also skips a question the person does not know.
    next(accountId: string, quizId: string, questionId: string) {
      return transaction(database, async (client) => {
        const quiz = await openQuiz(client, quizId, accountId);
        if (!quiz) return { kind: "not_found" as const };
        if (!quiz.open) return { kind: "closed" as const };
        let place = await current(client, quiz, accountId);
        if (!place) return { kind: "not_found" as const };
        const { question } = place;
        // A second tap on the same button changes nothing.
        if (question?.id === questionId && (question.answered || question.expired || quiz.totalSeconds)) place = await step(client, quiz, accountId, place.attempt);
        return { kind: "attempt" as const, attempt: await view(client, quiz, accountId, place) };
      });
    },

    // A repeated answer returns the current question and never changes the first choice.
    answer(accountId: string, quizId: string, questionId: string, option: number) {
      return transaction(database, async (client) => {
        const quiz = await openQuiz(client, quizId, accountId);
        if (!quiz) return { kind: "not_found" as const };
        if (!quiz.open) return { kind: "closed" as const };
        let place = await current(client, quiz, accountId);
        if (!place) return { kind: "not_found" as const };
        const { attempt, question } = place;
        const chosen = question?.id === questionId && !question.answered && !question.expired ? orderFor(quiz, accountId, question)[option] : undefined;
        if (question && chosen !== undefined) {
          await client.query(`
            INSERT INTO quiz_answers (quiz_id, account_id, number, question_id, option, correct, points, answer_ms)
            SELECT $1, $2, $3, n.id, $5::smallint, n.correct_option = $5,
              -- A score never falls below zero.
              greatest(${earnedSql("n.correct_option = $5", pointsSql("$6::timestamptz", "$7::float8", "q.points_mode"), "$8::boolean")},
                -(SELECT COALESCE(sum(points), 0) FROM quiz_answers WHERE quiz_id = $1 AND account_id = $2 AND number = $3)), ${answerMsSql("$6::timestamptz")}
            FROM quiz_questions n JOIN quizzes q ON q.id = n.quiz_id WHERE n.quiz_id = $1 AND n.id = $4
          `, [quizId, accountId, attempt.number, questionId, chosen, attempt.startedAt, question.seconds, attempt.position + 1 === quiz.total]);
          place = quiz.reveal === "each" ? await at(client, quiz, accountId, attempt) : await step(client, quiz, accountId, attempt);
        }
        return { kind: "attempt" as const, attempt: await view(client, quiz, accountId, place) };
      });
    },

    // The answer key is released when the quiz closes, or, if its author chose so, once this person has no attempts left.
    // Places are always kept back until the close, because others are still playing.
    async review(accountId: string, quizId: string) {
      const { rows: [quiz] } = await database.query<QuizText & { closed: boolean; ready: boolean; number: number; language: Locale; translations: Translations<QuizText>; passPercent: number | null }>(`
        SELECT q.title, q.language, q.translations, q.pass_percent AS "passPercent", q.closes_at <= now() AS closed, ${revealed} AS ready, t.number FROM quizzes q
        JOIN quiz_attempts t ON t.quiz_id = q.id AND t.account_id = $1 AND t.counted JOIN ${lastAttempt("$1")} ON true
        WHERE q.id = $2 AND q.mode = 'scheduled' AND q.status = 'published'
      `, [accountId, quizId]);
      if (!quiz) return { kind: "not_found" as const };
      if (!quiz.ready) return { kind: "not_released" as const };
      const { rows: [standing] } = await database.query<{ score: number; rank: number | null; players: number }>(`
        WITH totals AS (
          SELECT t.account_id, COALESCE(sum(n.points), 0)::int AS score FROM quiz_attempts t
          LEFT JOIN quiz_answers n ON n.quiz_id = t.quiz_id AND n.account_id = t.account_id AND n.number = t.number
          WHERE t.quiz_id = $2 AND t.counted GROUP BY t.account_id
        ), ranked AS (SELECT account_id, score, rank() OVER (ORDER BY score DESC)::int AS rank, count(*) OVER ()::int AS players FROM totals)
        SELECT score, ${shownRank("rank")} AS rank, players FROM ranked JOIN quizzes q ON q.id = $2 WHERE account_id = $1
      `, [accountId, quizId]);
      const { rows: questions } = await database.query<QuestionDraft & { myOption: number | null; right: number; answered: number }>(`
        SELECT n.prompt, n.options, n.correct_option AS "correctOption", n.explanation, n.translations, a.option AS "myOption", others.*
        FROM quiz_questions n LEFT JOIN quiz_answers a ON a.question_id = n.id AND a.account_id = $1 AND a.number = $3
        CROSS JOIN LATERAL (
          SELECT count(*)::int AS answered, count(*) FILTER (WHERE o.correct)::int AS "right" FROM quiz_answers o
          JOIN quiz_attempts t ON t.quiz_id = o.quiz_id AND t.account_id = o.account_id AND t.number = o.number AND t.counted WHERE o.quiz_id = $2 AND o.question_id = n.id
        ) others
        WHERE n.quiz_id = $2 ORDER BY n.position
      `, [accountId, quizId, quiz.number]);
      const { correct, wrong, seconds, streak } = await tally(database, quizId, accountId, quiz.number);
      return {
        kind: "review" as const,
        review: {
          title: quiz.title, language: quiz.language, translations: quiz.translations, passPercent: quiz.passPercent, correct, wrong, seconds, streak,
          ...(quiz.closed ? standing : { score: standing.score, rank: null, players: null }),
          questions: questions.map((question) => ({ ...question, translations: finishedText(question.translations) })),
        },
      };
    },
  };
}

export type Quizzes = ReturnType<typeof createQuizzes>;
