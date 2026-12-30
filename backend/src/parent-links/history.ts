import type { Pool } from "pg";
import { tapLabels } from "../tap/service.js";

type Labels = { en: string; hi: string; hinglish: string };
export type ChildDay = { date: string; attendance: "present" | "absent" | null; tap: { code: string; labels: Labels } | null };
export type ChildSummary = {
  child: { displayName: string; group: string | null };
  shivir: { name: string; place: string | null; startsOn: string | null; endsOn: string | null; archived: boolean; contact: { name: string; phone: string } | null };
  today: string;
  // The newest month with an entry, or this month. "days" covers it and the last two weeks.
  month: string;
  days: ChildDay[];
  // Over all days with an entry. A day that nobody marked breaks no row and counts nowhere.
  totals: { present: number; absent: number; row: number; bestRow: number; tapDays: number; firstDay: string | null };
  taps: { code: string; labels: Labels; count: number }[];
};

const today = "(now() AT TIME ZONE 'Asia/Kolkata')::date";
const linked = "SELECT 1 FROM effective_parent_child_links WHERE parent_account_id = $1 AND shivir_id = $2 AND child_id = $3";
// Every read starts with the link, so nothing about another child can come out of it.
const entries = `
  marks AS MATERIALIZED (
    SELECT event_date, status FROM attendance_marks
    WHERE shivir_id = $2 AND child_id = $3 AND status IS NOT NULL AND event_date <= ${today} AND EXISTS (${linked})
  ), taps AS MATERIALIZED (
    SELECT t.event_date, t.status AS code, ${tapLabels("k")} AS labels FROM tap_marks t JOIN tap_types k ON k.code = t.status
    WHERE t.shivir_id = $2 AND t.child_id = $3 AND t.event_date <= ${today} AND EXISTS (${linked})
  )`;
const daysBetween = (from: string, to: string) => `(
  SELECT COALESCE(json_agg(json_build_object('date', event_date::text, 'attendance', m.status,
    'tap', CASE WHEN t.code IS NOT NULL THEN json_build_object('code', t.code, 'labels', t.labels) END) ORDER BY event_date), '[]'::json)
  FROM marks m FULL JOIN taps t USING (event_date) WHERE event_date >= ${from} AND event_date <= ${to})`;

// Everything the parent's page about one child needs, in one question to the database.
export async function childSummary(database: Pool, accountId: string, shivirId: string, childId: string): Promise<ChildSummary | null> {
  const { rows } = await database.query<ChildSummary>(`
    WITH ${entries}, runs AS (
      SELECT count(*) FILTER (WHERE status = 'present')::int AS days FROM (
        SELECT status, count(*) FILTER (WHERE status = 'absent') OVER (ORDER BY event_date) AS run FROM marks
      ) r GROUP BY run
    ), span AS (
      SELECT min(event_date) AS first, date_trunc('month', COALESCE(max(event_date), ${today}))::date AS month
      FROM (SELECT event_date FROM marks UNION ALL SELECT event_date FROM taps) d
    )
    SELECT json_build_object('displayName', c.display_name, 'group', g.name) AS child,
      json_build_object('name', s.name, 'place', s.place, 'startsOn', s.starts_on::text, 'endsOn', s.ends_on::text, 'archived', s.archived_at IS NOT NULL,
        'contact', CASE WHEN s.contact_phone IS NOT NULL THEN json_build_object('name', s.contact_name, 'phone', s.contact_phone) END) AS shivir,
      ${today}::text AS today, to_char(span.month, 'YYYY-MM') AS month,
      ${daysBetween(`LEAST(span.month, ${today} - 13)`, today)} AS days,
      json_build_object(
        'present', (SELECT count(*) FROM marks WHERE status = 'present'), 'absent', (SELECT count(*) FROM marks WHERE status = 'absent'),
        'row', (SELECT count(*) FROM marks WHERE status = 'present' AND event_date > COALESCE((SELECT max(event_date) FROM marks WHERE status = 'absent'), '-infinity')),
        'bestRow', (SELECT COALESCE(max(days), 0) FROM runs), 'tapDays', (SELECT count(*) FROM taps), 'firstDay', span.first::text) AS totals,
      (SELECT COALESCE(json_agg(json_build_object('code', code, 'labels', labels, 'count', n) ORDER BY n DESC, code), '[]'::json)
        FROM (SELECT code, (array_agg(labels))[1] AS labels, count(*)::int AS n FROM taps GROUP BY code) kinds) AS taps
    FROM children c JOIN shivirs s ON s.id = c.shivir_id CROSS JOIN span
    LEFT JOIN child_groups g ON g.shivir_id = c.shivir_id AND g.id = c.group_id
    WHERE c.shivir_id = $2 AND c.id = $3 AND EXISTS (${linked})
  `, [accountId, shivirId, childId]);
  return rows[0] ?? null;
}

// One earlier month for the calendar. "first" is the first day of that month.
export async function childMonth(database: Pool, accountId: string, shivirId: string, childId: string, first: string) {
  const { rows } = await database.query<{ allowed: boolean; days: ChildDay[] }>(`
    WITH ${entries}
    SELECT EXISTS (${linked}) AS allowed, ${daysBetween("$4::date", "($4::date + interval '1 month' - interval '1 day')::date")} AS days
  `, [accountId, shivirId, childId, first]);
  return rows[0].allowed ? { days: rows[0].days } : null;
}
