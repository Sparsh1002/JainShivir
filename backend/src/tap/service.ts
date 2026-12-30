import type { Pool } from "pg";
import type { RosterOption } from "../daily-roster/routes.js";
import { createDailyRoster } from "../daily-roster/service.js";

// A Shivir's own entries have no separate Hinglish name, and show the English one.
export const tapLabels = (type: string) =>
  `json_build_object('en', ${type}.name_en, 'hi', ${type}.name_hi, 'hinglish', COALESCE(${type}.name_hinglish, ${type}.name_en))`;

export function createTap(database: Pool) {
  return {
    roster: createDailyRoster<string | null>(database, "tap"),
    // Hidden entries come along, marked, because a saved record may still show one.
    async catalog(shivirId: string) {
      const { rows } = await database.query<RosterOption>(`
        SELECT t.code, ${tapLabels("t")} AS labels,
          EXISTS (SELECT 1 FROM hidden_tap_types h WHERE h.shivir_id = $1 AND h.code = t.code) AS hidden
        FROM tap_types t WHERE t.shivir_id IS NULL OR t.shivir_id = $1
        ORDER BY t.shivir_id IS NOT NULL, t.position NULLS LAST, lower(t.name_en), t.code
      `, [shivirId]);
      return rows;
    },
  };
}

export type Tap = ReturnType<typeof createTap>;
