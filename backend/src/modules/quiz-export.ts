import type { Pool } from "pg";
import { csvFile, workbook, type Cell } from "../spreadsheet.js";
import type { Locale } from "./languages.js";
import { resultScope } from "./quizzes.js";

export type FileKind = "csv" | "xlsx";
export const maxQuizExportDays = 92;
const mostQuizzes = 200;

type Quiz = { id: string; title: string; mode: string; startedAt: Date; elimination: string; passPercent: number | null; maxAttempts: number; sessionId: string | null };
type Asked = { id: string; prompt: string; answer: string; out: number };
type Person = {
  name: string; played: boolean; registered: boolean; score: number; rank: number | null; attempts: number | null; outAt: number | null; startedAt: Date | null; finishedAt: Date | null;
  answers: Record<string, { correct: boolean; ms: number | null }> | null;
};

const en = {
  quiz: "Quiz", kind: "Kind", live: "Live quiz", scheduled: "Timed quiz", start: "Start (IST)", rank: "Rank", name: "Name", registered: "Registered", status: "Status", score: "Score",
  correct: "Correct", wrong: "Wrong", open: "Not answered", accuracy: "Right %", passed: "Passed", attempts: "Attempts (best one shown)", out: "Out at question", seconds: "Answer time (seconds)",
  began: "Started (IST)", ended: "Finished (IST)", yes: "Yes", no: "No", absent: "Did not play", finished: "Finished", unfinished: "Not finished",
  number: "No.", question: "Question", answer: "Right answer", answered: "Answered", right: "Right", left: "Went out here", people: "Played", average: "Average right %", hardest: "Hardest question",
  sheets: { summary: "Quizzes", people: "Players", questions: "Questions" },
};
const words: Record<Locale, typeof en> = {
  en,
  hi: {
    quiz: "प्रश्नोत्तरी", kind: "प्रकार", live: "लाइव", scheduled: "तय समय वाली", start: "शुरू (भारतीय समय)", rank: "स्थान", name: "नाम", registered: "पंजीकृत", status: "स्थिति", score: "अंक",
    correct: "सही", wrong: "गलत", open: "उत्तर नहीं दिया", accuracy: "सही %", passed: "उत्तीर्ण", attempts: "प्रयास (सबसे अच्छा दिखाया है)", out: "किस प्रश्न पर बाहर", seconds: "उत्तर का समय (सेकंड)",
    began: "शुरू किया (भारतीय समय)", ended: "पूरा किया (भारतीय समय)", yes: "हाँ", no: "नहीं", absent: "नहीं खेला", finished: "पूरा", unfinished: "अधूरा",
    number: "क्र.", question: "प्रश्न", answer: "सही उत्तर", answered: "उत्तर दिए", right: "सही", left: "यहाँ बाहर हुए", people: "खेले", average: "औसत सही %", hardest: "सबसे कठिन प्रश्न",
    sheets: { summary: "प्रश्नोत्तरियाँ", people: "खिलाड़ी", questions: "प्रश्न" },
  },
  hinglish: {
    quiz: "Quiz", kind: "Prakaar", live: "Live quiz", scheduled: "Tay samay wala quiz", start: "Shuru (IST)", rank: "Sthaan", name: "Naam", registered: "Registered", status: "Sthiti", score: "Ank",
    correct: "Sahi", wrong: "Galat", open: "Jawab nahi diya", accuracy: "Sahi %", passed: "Paas", attempts: "Koshishein (sabse achhi dikhayi hai)", out: "Kis sawaal par bahar", seconds: "Jawab ka samay (second)",
    began: "Shuru kiya (IST)", ended: "Poora kiya (IST)", yes: "Haan", no: "Nahi", absent: "Nahi khela", finished: "Poora", unfinished: "Adhoora",
    number: "No.", question: "Sawaal", answer: "Sahi jawab", answered: "Jawab diye", right: "Sahi", left: "Yahan bahar hue", people: "Khele", average: "Ausat sahi %", hardest: "Sabse mushkil sawaal",
    sheets: { summary: "Quiz", people: "Khiladi", questions: "Sawaal" },
  },
};

const time = (value: Date | null) => value ? new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeStyle: "medium", timeZone: "Asia/Kolkata" }).format(value) : "";
const quizColumns = `q.id, q.title, q.mode, q.elimination, q.pass_percent AS "passPercent", q.max_attempts AS "maxAttempts", last.id AS "sessionId", COALESCE(last.created_at, q.opens_at) AS "startedAt"`;
const lastRoom = "LEFT JOIN LATERAL (SELECT id, created_at FROM live_sessions WHERE quiz_id = q.id AND status = 'finished' ORDER BY created_at DESC LIMIT 1) last ON true";

// Names and results only. Phone numbers and birth dates are never part of a file.
export function createQuizExport(database: Pool) {
  async function read(quiz: Quiz) {
    const live = quiz.mode === "live";
    const key = live ? quiz.sessionId : quiz.id;
    const { rows: asked } = await database.query<Asked>(`
      SELECT n.id, n.prompt, n.options[n.correct_option + 1] AS answer, (SELECT count(*)::int FROM live_players WHERE session_id = $2 AND eliminated_position = n.position) AS out
      FROM quiz_questions n WHERE n.quiz_id = $1 ORDER BY n.position
    `, [quiz.id, quiz.sessionId]);
    // People who registered but did not play are listed too.
    const { rows: people } = await database.query<Person>(`
      WITH played AS (${live
    ? `SELECT p.account_id, p.score, 1 AS attempts, p.eliminated_position + 1 AS out_at, s.created_at AS started_at, s.phase_started_at AS finished_at,
          rank() OVER (ORDER BY p.eliminated_position DESC NULLS FIRST, p.score DESC)::int AS rank,
          (SELECT json_object_agg(question_id, json_build_object('correct', correct, 'ms', answer_ms)) FROM live_answers WHERE session_id = s.id AND account_id = p.account_id) AS answers
        FROM live_players p JOIN live_sessions s ON s.id = p.session_id WHERE s.id = $2`
    : `SELECT t.account_id, COALESCE(sum(n.points), 0)::int AS score, NULL::int AS out_at,
          (SELECT count(*)::int FROM quiz_attempts WHERE quiz_id = t.quiz_id AND account_id = t.account_id) AS attempts, t.started_at, t.finished_at,
          rank() OVER (ORDER BY COALESCE(sum(n.points), 0) DESC)::int AS rank,
          json_object_agg(n.question_id, json_build_object('correct', n.correct, 'ms', n.answer_ms)) FILTER (WHERE n.question_id IS NOT NULL) AS answers
        FROM quiz_attempts t LEFT JOIN quiz_answers n ON n.quiz_id = t.quiz_id AND n.account_id = t.account_id AND n.number = t.number
        WHERE t.quiz_id = $2 AND t.counted GROUP BY t.quiz_id, t.account_id, t.number`})
      SELECT a.display_name AS name, p.account_id IS NOT NULL AS played, r.account_id IS NOT NULL AS registered, COALESCE(p.score, 0) AS score, p.rank, p.attempts, p.out_at::int AS "outAt",
        p.started_at AS "startedAt", p.finished_at AS "finishedAt", p.answers
      FROM played p FULL JOIN (SELECT account_id FROM quiz_registrations WHERE quiz_id = $1) r USING (account_id) JOIN accounts a ON a.id = account_id
      ORDER BY p.rank NULLS LAST, a.display_name, a.id
    `, [quiz.id, key]);
    return { asked, people };
  }

  function tables(quiz: Quiz, { asked, people }: Awaited<ReturnType<typeof read>>, text: typeof en, everyColumn: boolean) {
    const given = people.map(({ answers }) => asked.map(({ id }) => answers?.[id]));
    const share = (part: number, whole: number) => whole ? Math.round(part / whole * 100) : 0;
    const right = given.map((answers) => answers.filter((answer) => answer?.correct).length);
    const columns: [heading: string, value: (person: Person, index: number) => Cell, shown?: boolean][] = [
      [text.rank, ({ rank }) => rank], [text.name, ({ name }) => name], [text.registered, ({ registered }) => registered ? text.yes : text.no],
      [text.status, ({ played, finishedAt }) => !played ? text.absent : finishedAt ? text.finished : text.unfinished], [text.out, ({ outAt }) => outAt, quiz.elimination !== "off"],
      [text.score, ({ score }) => score], [text.correct, (_, index) => right[index]], [text.wrong, (_, index) => given[index].filter(Boolean).length - right[index]],
      [text.open, (_, index) => asked.length - given[index].filter(Boolean).length], [text.accuracy, (_, index) => share(right[index], asked.length)],
      [text.passed, ({ played }, index) => !quiz.passPercent ? null : played && share(right[index], asked.length) >= quiz.passPercent ? text.yes : text.no, quiz.passPercent !== null],
      [text.attempts, ({ attempts }) => attempts ?? 0, quiz.maxAttempts > 1],
      [text.seconds, (_, index) => Math.round(given[index].reduce((sum, answer) => sum + (answer?.ms ?? 0), 0) / 100) / 10],
      [text.began, ({ startedAt }) => time(startedAt)], [text.ended, ({ finishedAt }) => time(finishedAt)],
    ];
    const used = columns.filter(([, , shown]) => everyColumn || shown !== false);
    const results = asked.map(({ id }) => {
      const all = people.flatMap(({ answers }) => answers?.[id] ? [answers[id].correct] : []);
      return { answered: all.length, right: all.filter(Boolean).length };
    });
    const hardest = results.map((result, index) => ({ index, share: share(result.right, result.answered), answered: result.answered })).filter(({ answered }) => answered).sort((a, b) => a.share - b.share)[0];
    const finished = people.flatMap(({ finishedAt }, index) => finishedAt ? [share(right[index], asked.length)] : []);
    return {
      peopleHead: [...used.map(([heading]) => heading)], people: people.map((person, index) => used.map(([, value]) => value(person, index))),
      answersHead: asked.map(({ prompt }, index) => `${index + 1}. ${prompt}`), answers: given.map((answers) => answers.map((answer) => !answer ? "" : answer.correct ? text.correct : text.wrong)),
      questionsHead: [text.number, text.question, text.answer, text.answered, text.right, text.accuracy, ...(everyColumn || quiz.elimination !== "off" ? [text.left] : [])],
      questions: asked.map(({ prompt, answer, out }, index): Cell[] => [index + 1, prompt, answer, results[index].answered, results[index].right, results[index].answered ? share(results[index].right, results[index].answered) : null,
        ...(quiz.elimination !== "off" ? [out] : everyColumn ? [null] : [])]),
      summary: [quiz.title, quiz.mode === "live" ? text.live : text.scheduled, time(quiz.startedAt), people.filter(({ played }) => played).length, finished.length,
        finished.length ? Math.round(finished.reduce((sum, value) => sum + value, 0) / finished.length) : null, hardest ? asked[hardest.index].prompt : ""] as Cell[],
    };
  }

  return {
    // One row per person with every question. The Excel file has a second sheet with the questions.
    async one(accountId: string, quizId: string, kind: FileKind, locale: Locale) {
      const { rows: [quiz] } = await database.query<Quiz>(`SELECT ${quizColumns} FROM quizzes q ${lastRoom} WHERE q.id = $2 AND ${resultScope}`, [accountId, quizId]);
      if (!quiz) return null;
      const text = words[locale];
      const table = tables(quiz, await read(quiz), text, false);
      const people = [[...table.peopleHead, ...table.answersHead], ...table.people.map((row, index) => [...row, ...table.answers[index]])];
      return {
        title: quiz.title,
        content: kind === "csv" ? csvFile(people) : workbook([{ name: text.sheets.people, rows: people }, { name: text.sheets.questions, rows: [table.questionsHead, ...table.questions] }]),
      };
    },

    // Every quiz that started on these days in India.
    async period(accountId: string, from: string, to: string, kind: FileKind, locale: Locale) {
      const { rows: quizzes } = await database.query<Quiz>(`
        SELECT * FROM (SELECT ${quizColumns} FROM quizzes q ${lastRoom} WHERE q.status = 'published' AND (q.mode = 'scheduled' OR last.id IS NOT NULL) AND ${resultScope}) q
        WHERE "startedAt" <= now() AND ("startedAt" AT TIME ZONE 'Asia/Kolkata')::date BETWEEN $2 AND $3 ORDER BY "startedAt", id LIMIT ${mostQuizzes + 1}
      `, [accountId, from, to]);
      if (!quizzes.length) return { kind: "empty" as const };
      if (quizzes.length > mostQuizzes) return { kind: "too_many" as const };
      const text = words[locale];
      const all = [];
      for (const quiz of quizzes) all.push({ quiz, ...tables(quiz, await read(quiz), text, true) });
      const start = [text.quiz, text.kind, text.start];
      const people = [[...start, ...all[0].peopleHead], ...all.flatMap(({ summary, people: rows }) => rows.map((row) => [...summary.slice(0, 3), ...row]))];
      return {
        kind: "file" as const,
        content: kind === "csv" ? csvFile(people) : workbook([
          { name: text.sheets.summary, rows: [[...start, text.people, text.finished, text.average, text.hardest], ...all.map(({ summary }) => summary)] },
          { name: text.sheets.people, rows: people },
          { name: text.sheets.questions, rows: [[...start, ...all[0].questionsHead], ...all.flatMap(({ summary, questions }) => questions.map((row) => [...summary.slice(0, 3), ...row]))] },
        ]),
      };
    },
  };
}

export type QuizExport = ReturnType<typeof createQuizExport>;
