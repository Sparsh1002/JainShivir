import type { Pool, PoolClient } from "pg";
import { tapLabels } from "../tap/service.js";
import { mergeSmall, registrationSteps, type Part } from "./numbers.js";

export const periods = ["today", "week", "all"] as const;
export type Period = typeof periods[number];
type Texts = Record<string, { prompt: string; answer: string }>;
type Scope = { id: string; name: string; startsOn: string | null; endsOn: string | null; organizer: boolean; publishes: boolean };
type ChildRow = {
  shivirId: string; groupId: string | null; groupName: string | null; children: number; present: number; marked: number; joined: number; waiting: number;
};

// Below this many people a number could say something about one of them, so it is joined with others or left out.
export const fewest = 5;
const longestChart = 62;
const mostNames = 50;
// India's day, wherever the server is.
const day = (time: string) => `(${time} AT TIME ZONE 'Asia/Kolkata')::date`;
const sum = <T>(rows: T[], value: (row: T) => number) => rows.reduce((total, row) => total + value(row), 0);

export function createDashboard(database: Pool, { logSchema = "logs" }: { logSchema?: string } = {}) {
  const log = (table: string) => `"${logSchema.replaceAll('"', "")}".${table}`;

  // One connection and one moment, so the numbers on the page always fit together.
  async function snapshot<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await database.connect();
    let discard = false;
    try {
      await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY; SET LOCAL statement_timeout = '5s'");
      const result = await work(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => { discard = true; });
      throw error;
    } finally {
      client.release(discard);
    }
  }

  return {
    // Null when this account runs no Shivir, or not the one it asked for. Organizers and Shivir admins get their own Shivirs, a super admin gets all.
    overview: (accountId: string, wanted: { shivirId?: string; period?: Period }) => snapshot(async (client) => {
      const { rows: [{ at, today, platform }] } = await client.query<{ at: Date; today: string; platform: boolean }>(
        `SELECT now() AS at, ${day("now()")}::text AS today, EXISTS (SELECT 1 FROM platform_super_admins WHERE account_id = $1) AS platform`, [accountId]);
      const { rows: scopes } = await client.query<Scope>(`
        SELECT s.id, s.name, s.starts_on::text AS "startsOn", s.ends_on::text AS "endsOn",
          COALESCE(bool_or(m.role = 'organizer'), false) AS organizer, $2 OR COALESCE(bool_or(m.role = 'shivir_admin'), false) AS publishes
        FROM shivirs s LEFT JOIN memberships m ON m.shivir_id = s.id AND m.account_id = $1 AND m.role IN ('organizer', 'shivir_admin')
        WHERE s.archived_at IS NULL AND ($2 OR m.role IS NOT NULL)
        GROUP BY s.id ORDER BY s.starts_on DESC NULLS LAST, s.name, s.id
      `, [accountId, platform]);
      const chosen = wanted.shivirId ? scopes.filter(({ id }) => id === wanted.shivirId) : scopes;
      if ((!platform && !scopes.length) || (wanted.shivirId && !chosen.length)) return null;

      const phaseOf = ({ startsOn, endsOn }: Scope) => !startsOn ? "open" as const : today < startsOn ? "before" as const : today > (endsOn ?? startsOn) ? "after" as const : "during" as const;
      const ids = chosen.map(({ id }) => id);
      const single = chosen.length === 1 ? chosen[0] : null;
      // Nothing is left to do for a Shivir that is over.
      const current = chosen.filter((shivir) => phaseOf(shivir) !== "after");
      // Before and after a Shivir, the last seven days would mostly be empty.
      const period = wanted.period ?? (chosen.some((shivir) => ["during", "open"].includes(phaseOf(shivir))) ? "week" : "all");
      // The first day that counts. Null means from the beginning.
      const since = `${period === "all" ? "NULL::date" : period === "week" ? "$2::date - 6" : "$2::date"}`;
      const inPeriod = (date: string) => `${date} <= $2::date AND (${since} IS NULL OR ${date} >= ${since})`;

      // Children with today's marks and their parents' connection, one row for each group.
      const { rows: children } = await client.query<ChildRow>(`
        SELECT c.shivir_id AS "shivirId", c.group_id AS "groupId", g.name AS "groupName", count(*)::int AS children,
          count(*) FILTER (WHERE a.status = 'present')::int AS present, count(a.status)::int AS marked,
          count(l.child_id)::int AS joined, count(*) FILTER (WHERE l.child_id IS NULL AND p.child_id IS NOT NULL)::int AS waiting
        FROM children c
        LEFT JOIN child_groups g ON g.shivir_id = c.shivir_id AND g.id = c.group_id
        LEFT JOIN attendance_marks a ON a.shivir_id = c.shivir_id AND a.child_id = c.id AND a.event_date = $2::date
        LEFT JOIN child_parent_phone_access p ON p.shivir_id = c.shivir_id AND p.child_id = c.id
        LEFT JOIN (SELECT DISTINCT shivir_id, child_id FROM effective_parent_child_links WHERE shivir_id = ANY($1)) l ON l.shivir_id = c.shivir_id AND l.child_id = c.id
        WHERE c.shivir_id = ANY($1) GROUP BY c.shivir_id, c.group_id, g.name ORDER BY g.name NULLS LAST
      `, [ids, today]);

      const { rows: marks } = await client.query<{ date: string | null; groupId: string | null; present: number; marked: number; days: number }>(`
        SELECT a.event_date::text AS date, c.group_id AS "groupId", count(*) FILTER (WHERE a.status = 'present')::int AS present,
          count(*)::int AS marked, count(DISTINCT a.event_date)::int AS days
        FROM attendance_marks a JOIN children c ON c.shivir_id = a.shivir_id AND c.id = a.child_id
        WHERE a.shivir_id = ANY($1) AND a.status IS NOT NULL AND ${inPeriod("a.event_date")}
        GROUP BY GROUPING SETS ((a.event_date), (c.group_id)) ORDER BY a.event_date NULLS LAST
      `, [ids, today]);
      const days = marks.flatMap(({ date, present, marked }) => date ? [{ date, present, marked }] : []);

      // Absent on each of the last two or more days that were marked for the child. A day without a mark says nothing.
      const { rows: absent } = await client.query<{ shivirId: string; childId: string; name: string; group: string | null; days: number; since: string }>(`
        WITH recent AS (
          SELECT shivir_id, child_id, event_date, status, max(event_date) FILTER (WHERE status = 'present') OVER one AS came, max(event_date) OVER one AS latest
          FROM attendance_marks WHERE shivir_id = ANY($1) AND status IS NOT NULL AND event_date BETWEEN $2::date - 20 AND $2::date
          WINDOW one AS (PARTITION BY shivir_id, child_id)
        )
        SELECT r.shivir_id AS "shivirId", c.id AS "childId", c.display_name AS name, g.name AS "group", count(*)::int AS days, min(r.event_date)::text AS since
        FROM recent r JOIN children c ON c.shivir_id = r.shivir_id AND c.id = r.child_id
        LEFT JOIN child_groups g ON g.shivir_id = c.shivir_id AND g.id = c.group_id
        WHERE r.latest >= $2::date - 2 AND (r.came IS NULL OR r.event_date > r.came)
        GROUP BY r.shivir_id, c.id, c.display_name, g.name HAVING count(*) >= 2 ORDER BY days DESC, c.display_name, c.id
      `, [current.map(({ id }) => id), today]);

      const { rows: unnumbered } = await client.query<{ shivirId: string; childId: string; name: string }>(`
        SELECT c.shivir_id AS "shivirId", c.id AS "childId", c.display_name AS name FROM children c
        WHERE c.shivir_id = ANY($1) AND NOT EXISTS (SELECT 1 FROM child_parent_phone_access WHERE shivir_id = c.shivir_id AND child_id = c.id)
          AND NOT EXISTS (SELECT 1 FROM effective_parent_child_links WHERE shivir_id = c.shivir_id AND child_id = c.id)
        ORDER BY c.display_name, c.id LIMIT ${mostNames}
      `, [current.filter(({ organizer }) => organizer).map(({ id }) => id)]);

      const { rows: added } = await client.query<{ date: string; count: number }>(`
        SELECT ${day("created_at")}::text AS date, count(*)::int AS count FROM children
        WHERE shivir_id = ANY($1) AND ${inPeriod(day("created_at"))} GROUP BY 1 ORDER BY 1
      `, [ids, today]);

      const { rows: tap } = await client.query<{ code: string | null; labels: object | null; count: number; children: number; days: number }>(`
        SELECT t.code, CASE WHEN t.code IS NOT NULL THEN ${tapLabels("t")} END AS labels, t.count, t.children, t.days FROM (
          SELECT y.code, y.name_en, y.name_hi, y.name_hinglish, count(*)::int AS count,
            count(DISTINCT m.child_id)::int AS children, count(DISTINCT m.event_date)::int AS days
          FROM tap_marks m JOIN tap_types y ON y.code = m.status
          WHERE m.shivir_id = ANY($1) AND ${inPeriod("m.event_date")}
          GROUP BY GROUPING SETS ((y.code, y.name_en, y.name_hi, y.name_hinglish), ())
        ) t ORDER BY t.code IS NULL, t.count DESC, t.code
      `, [ids, today]);

      // A newer quiz has no Shivir. It counts for the Shivirs its maker does quizzes for, as its results do, and all of them count for the whole app.
      const ours = `(q.shivir_id = ANY($1) OR (q.shivir_id IS NULL AND ($3 OR EXISTS (SELECT 1 FROM memberships m
        WHERE m.account_id = q.created_by AND m.shivir_id = ANY($1) AND m.role = CASE q.mode WHEN 'live' THEN 'live_host' ELSE 'quiz_admin' END))))`;
      // A question of an open quiz stays secret. People are counted, and never named.
      const { rows: [quizzes] } = await client.query<{ quizzes: number; people: number; answers: number; right: number; hard: ({ quiz: string; quizTexts: Record<string, { title?: string }> | null; prompt: string; answer: string; texts: Record<string, { prompt?: string; options?: string[] }> | null; option: number; answers: number; wrong: number })[] }>(`
        WITH taken AS (
          SELECT q.id AS quiz_id, t.account_id, n.question_id, n.correct, q.closes_at <= now() AS closed
          FROM quizzes q JOIN quiz_attempts t ON t.quiz_id = q.id AND t.counted
          LEFT JOIN quiz_answers n ON n.quiz_id = t.quiz_id AND n.account_id = t.account_id AND n.number = t.number
          WHERE ${ours} AND q.mode = 'scheduled' AND q.status = 'published' AND t.finished_at IS NOT NULL AND ${inPeriod(day("t.finished_at"))}
          UNION ALL
          SELECT q.id, p.account_id, n.question_id, n.correct, true
          FROM quizzes q JOIN live_sessions s ON s.quiz_id = q.id AND s.status = 'finished' JOIN live_players p ON p.session_id = s.id
          LEFT JOIN live_answers n ON n.session_id = p.session_id AND n.account_id = p.account_id
          WHERE ${ours} AND q.mode = 'live' AND q.status = 'published' AND ${inPeriod(day("s.created_at"))}
        ), hard AS (
          SELECT question_id, count(*)::int AS answers, count(*) FILTER (WHERE NOT correct)::int AS wrong
          FROM taken WHERE closed AND question_id IS NOT NULL GROUP BY question_id
          HAVING count(*) >= ${fewest} AND count(*) FILTER (WHERE NOT correct) * 5 >= count(*) * 2
          ORDER BY count(*) FILTER (WHERE NOT correct)::real / count(*) DESC, count(*) DESC, question_id LIMIT 5
        )
        SELECT count(DISTINCT quiz_id)::int AS quizzes, count(DISTINCT account_id)::int AS people, count(correct)::int AS answers, count(*) FILTER (WHERE correct)::int AS "right",
          (SELECT COALESCE(json_agg(json_build_object('quiz', q.title, 'quizTexts', q.translations, 'prompt', n.prompt, 'answer', n.options[n.correct_option + 1],
            'texts', n.translations, 'option', n.correct_option, 'answers', h.answers, 'wrong', h.wrong) ORDER BY h.wrong::real / h.answers DESC, h.answers DESC, n.id), '[]'::json)
            FROM hard h JOIN quiz_questions n ON n.id = h.question_id JOIN quizzes q ON q.id = n.quiz_id) AS hard
        FROM taken
      `, [ids, today, platform && !wanted.shivirId]);

      // These records belong to the whole app and hold no Shivir. The usage totals are only for the person who runs the whole app.
      const { rows: [app] } = await client.query<{ failed: number; books: number; usage: Record<string, number> }>(`
        SELECT (SELECT COALESCE(sum(repeats), 0)::int FROM ${log("technical_records")}
            WHERE kind = 'error' AND source <> 'browser' AND at >= ($2::date)::timestamp AT TIME ZONE 'Asia/Kolkata') AS failed,
          (SELECT count(*)::int FROM library_documents WHERE shivir_id = ANY($1) AND published_at IS NULL) AS books,
          (SELECT COALESCE(json_object_agg(event, total), '{}'::json) FROM (SELECT event, sum(count)::int AS total FROM ${log("usage_daily")}
            WHERE $3 AND event = ANY($4) AND ${inPeriod("day")} GROUP BY event) u) AS usage
      `, [chosen.filter(({ publishes }) => publishes).map(({ id }) => id), today, platform, usageShown]);

      const total = sum(children, (row) => row.children);
      const joined = sum(children, (row) => row.joined);
      const waiting = sum(children, (row) => row.waiting);
      const toDo = children.filter((row) => current.some(({ id }) => id === row.shivirId));
      const usesGroups = (shivirId: string) => children.some((row) => row.shivirId === shivirId && row.groupId);
      const everyMark = days.reduce((all, { present, marked }) => ({ present: all.present + present, marked: all.marked + marked }), { present: 0, marked: 0 });
      const groups: Part[] = single && usesGroups(single.id) ? children.map(({ groupId, groupName, children: size }) => {
        const found = marks.find((row) => !row.date && row.groupId === groupId);
        return { names: [groupName], children: size, present: found?.present ?? 0, marked: found?.marked ?? 0 };
      }) : [];
      const named = absent.filter(({ shivirId }) => chosen.some(({ id, organizer }) => id === shivirId && organizer));

      return {
        at, today, period, platform,
        shivirs: scopes.map((scope) => ({ id: scope.id, name: scope.name, startsOn: scope.startsOn, endsOn: scope.endsOn, phase: phaseOf(scope), organizer: scope.organizer })),
        chosen: single?.id ?? null,
        now: {
          children: total, present: sum(children, (row) => row.present), marked: sum(children, (row) => row.marked),
          // Each group of one Shivir, or each Shivir when there are several.
          parts: single ? (usesGroups(single.id) ? children : []).map(({ groupId, groupName, children: size, present, marked }) => ({ id: groupId, name: groupName, children: size, present, marked }))
            : chosen.map(({ id, name }) => {
              const own = children.filter((row) => row.shivirId === id);
              return { id, name, children: sum(own, (row) => row.children), present: sum(own, (row) => row.present), marked: sum(own, (row) => row.marked) };
            }),
        },
        tasks: {
          noNumber: sum(toDo, (row) => row.children - row.joined - row.waiting), unnumbered,
          noGroup: sum(toDo.filter((row) => !row.groupId && usesGroups(row.shivirId)), (row) => row.children),
          books: app.books,
        },
        // Children's names stay with organizers, as in the rest of the app. Everyone else gets the number.
        absent: { count: absent.length, unnamed: absent.length - named.length, children: named.slice(0, mostNames) },
        attendance: { ...everyMark, dayCount: days.length, days: days.slice(-longestChart), groups: mergeSmall(groups, fewest) },
        registrations: { added: sum(added, ({ count }) => count), ...registrationSteps(added, period, today) },
        parents: { joined, waiting, noNumber: total - joined - waiting },
        tap: {
          entries: tap.find(({ code }) => !code)?.count ?? 0, children: tap.find(({ code }) => !code)?.children ?? 0, days: tap.find(({ code }) => !code)?.days ?? 0,
          types: tap.flatMap(({ code, labels, count }) => code ? [{ code, labels, count }] : []),
        },
        quizzes: {
          quizzes: quizzes.quizzes, people: quizzes.people,
          // One person's average is that person's result.
          average: quizzes.people >= fewest && quizzes.answers ? Math.round(quizzes.right / quizzes.answers * 100) : null,
          hard: quizzes.hard.map(({ quiz, quizTexts, prompt, answer, texts, option, answers, wrong }) => ({
            quiz, quizTexts: Object.fromEntries(Object.entries(quizTexts ?? {}).flatMap(([locale, text]) => text?.title ? [[locale, text.title]] : [])),
            prompt, answer, answers, wrong,
            texts: Object.fromEntries(Object.entries(texts ?? {}).flatMap(([locale, text]) => text?.prompt && text.options?.[option]
              ? [[locale, { prompt: text.prompt, answer: text.options[option] }]] : [])) as Texts,
          })),
        },
        app: {
          healthy: app.failed === 0,
          // Null stands for "fewer than five".
          usage: platform ? usageShown.map((event) => ({ event, count: (app.usage[event] ?? 0) === 0 ? 0 : app.usage[event] < fewest ? null : app.usage[event] })) : null,
        },
      };
    }),
  };
}

export const usageShown = ["app_opened", "book_opened", "quiz_finished", "practice_finished", "samayik_finished", "question_asked"];
export type Dashboard = ReturnType<typeof createDashboard>;
