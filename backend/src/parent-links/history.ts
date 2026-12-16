import type { Pool } from "pg";

type HistoryDay = {
  date: string;
  attendance: "present" | "absent" | null;
  tap: { code: string; labels: { en: string; hi: string; hinglish: string } } | null;
};

const pageSize = 30;

export async function listChildHistory(
  database: Pool, accountId: string, shivirId: string, childId: string, before: string | null,
) {
  // Limit each indexed stream before merging. The link gates both streams.
  const { rows } = await database.query<{ days: HistoryDay[] }>(`
    SELECT COALESCE(json_agg(history ORDER BY history.date DESC)
      FILTER (WHERE history.date IS NOT NULL), '[]'::json) AS days
    FROM effective_parent_child_links l
    LEFT JOIN LATERAL (
      SELECT to_char(event_date, 'YYYY-MM-DD') AS date, a.status AS attendance,
        CASE WHEN tt.code IS NOT NULL THEN json_build_object(
          'code', tt.code, 'labels', json_build_object('en', tt.name_en, 'hi', tt.name_hi, 'hinglish', tt.name_en)
        ) END AS tap
      FROM (
        SELECT event_date, status FROM attendance_marks
        WHERE shivir_id = l.shivir_id AND child_id = l.child_id
          AND status IS NOT NULL AND event_date < COALESCE($4::date, 'infinity'::date)
        ORDER BY event_date DESC LIMIT $5
      ) a
      FULL JOIN (
        SELECT event_date, status FROM tap_marks
        WHERE shivir_id = l.shivir_id AND child_id = l.child_id
          AND status IS NOT NULL AND event_date < COALESCE($4::date, 'infinity'::date)
        ORDER BY event_date DESC LIMIT $5
      ) t USING (event_date)
      LEFT JOIN tap_types tt ON tt.code = t.status
      ORDER BY event_date DESC LIMIT $5
    ) history ON true
    WHERE l.parent_account_id = $1 AND l.shivir_id = $2 AND l.child_id = $3
    GROUP BY l.shivir_id, l.child_id
  `, [accountId, shivirId, childId, before, pageSize + 1]);
  if (!rows[0]) return null;

  const days = rows[0].days.slice(0, pageSize);
  return { days, nextBefore: rows[0].days.length > pageSize ? days.at(-1)!.date : null };
}
