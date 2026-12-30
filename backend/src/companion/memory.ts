import type { Pool } from "pg";
import { cleanQuestion } from "./guard.js";
import { notes } from "./notes.js";

type Depth = "simple" | "normal" | "deeper";
export type Memory = { enabled: boolean; topics: string[]; lastTopic: string | null; depth: Depth; callName: string };
export type MemoryChange = { enabled: boolean; depth: Depth; callName: string };

export const depths: Depth[] = ["simple", "normal", "deeper"];
export const maxCallName = 40;
const known = new Set(notes.map(({ id }) => id));
const fresh = (enabled = true): Memory => ({ enabled, topics: [], lastTopic: null, depth: "normal", callName: "" });

type Row = Omit<Memory, "lastTopic" | "callName"> & { last_topic: string | null; call_name: string };
// A note can be renamed or removed later, so ids that no longer exist are left out.
const fromRow = (row: Row): Memory => ({
  enabled: row.enabled, topics: row.topics.filter((id) => known.has(id)), lastTopic: row.last_topic && known.has(row.last_topic) ? row.last_topic : null,
  depth: row.depth, callName: row.call_name,
});

// The notes a finished answer used, in the order they appear in it.
export const topicsIn = (answer: string) => [...new Set([...answer.matchAll(/\[\[([a-z-]+)\]\]/g)].map(([, id]) => id))].filter((id) => known.has(id));

const columns = "enabled, topics, last_topic, depth, call_name";

// Only choices from fixed lists are remembered, plus a name the person typed. Words from the chat never get here.
export function createMemory(database: Pool) {
  return {
    // Null means it cannot be read now. The chat works without it.
    async read(accountId: string): Promise<Memory | null> {
      try {
        const { rows: [row] } = await database.query<Row>(`SELECT ${columns} FROM companion_memory WHERE account_id = $1`, [accountId]);
        return row ? fromRow(row) : fresh();
      } catch {
        return null;
      }
    },

    async learn(accountId: string, answer: string) {
      const topics = topicsIn(answer);
      if (!topics.length) return;
      try {
        await database.query(`
          INSERT INTO companion_memory AS m (account_id, topics, last_topic) VALUES ($1, $2::text[], $3)
          ON CONFLICT (account_id) DO UPDATE SET last_topic = excluded.last_topic, updated_at = now(),
            topics = m.topics || ARRAY(SELECT id FROM unnest(excluded.topics) AS id WHERE id <> ALL (m.topics))
          WHERE m.enabled
        `, [accountId, topics, topics[0]]);
      } catch {
        // The answer is already on the screen, and remembering is only a convenience.
      }
    },

    // Turning it off removes everything that was remembered.
    async change(accountId: string, { enabled, depth, callName }: MemoryChange): Promise<Memory> {
      const name = enabled ? [...cleanQuestion(callName)].slice(0, maxCallName).join("").trim() : "";
      const { rows: [row] } = await database.query<Row>(`
        INSERT INTO companion_memory AS m (account_id, enabled, depth, call_name) VALUES ($1, $2, $3, $4)
        ON CONFLICT (account_id) DO UPDATE SET enabled = excluded.enabled, depth = excluded.depth, call_name = excluded.call_name, updated_at = now(),
          topics = CASE WHEN excluded.enabled THEN m.topics ELSE '{}' END, last_topic = CASE WHEN excluded.enabled THEN m.last_topic END
        RETURNING ${columns}
      `, [accountId, enabled, enabled ? depth : "normal", name]);
      return fromRow(row);
    },

    // Forgets everything and keeps the choice of on or off.
    async forget(accountId: string): Promise<Memory> {
      const { rows: [row] } = await database.query<Row>(`
        UPDATE companion_memory SET topics = '{}', last_topic = NULL, depth = 'normal', call_name = '', updated_at = now()
        WHERE account_id = $1 RETURNING ${columns}
      `, [accountId]);
      return row ? fromRow(row) : fresh();
    },
  };
}

