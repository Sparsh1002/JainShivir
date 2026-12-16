import type { Pool } from "pg";
import type { RosterOption } from "../daily-roster/routes.js";
import { createDailyRoster } from "../daily-roster/service.js";

export function createTap(database: Pool) {
  return {
    roster: createDailyRoster<string | null>(database, "tap"),
    async catalog() {
      const { rows } = await database.query<RosterOption>(`
        SELECT code, json_build_object('en', name_en, 'hi', name_hi, 'hinglish', name_en) AS labels
        FROM tap_types ORDER BY position
      `);
      return rows;
    },
  };
}

export type Tap = ReturnType<typeof createTap>;
