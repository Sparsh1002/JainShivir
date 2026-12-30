import type { Pool, PoolClient } from "pg";
import { transaction } from "../transaction.js";

export type ProgrammeDraft = { date: string; startsAt: string; endsAt: string | null; title: string; note: string };
export type ProgrammeItem = ProgrammeDraft & { id: string };
type ShivirProgramme = { id: string; name: string; member: boolean; canEdit: boolean; days: string[]; items: ProgrammeItem[] };
type Refusal = "not_found" | "exists" | "day_full" | "too_many_days";

export const programmeLimits = { itemsPerDay: 40, days: 60 };

// Shivirs are held in India, so "today" is India's day wherever the phone or the server is.
const today = "(now() AT TIME ZONE 'Asia/Kolkata')::date";
const columns = `i.id, i.event_date::text AS date, to_char(i.starts_at, 'HH24:MI') AS "startsAt", to_char(i.ends_at, 'HH24:MI') AS "endsAt", i.title, i.note`;
const inOrder = "i.starts_at, i.ends_at NULLS LAST, i.title, i.id";
const open = (shivir: string) => `EXISTS (SELECT 1 FROM shivirs WHERE id = ${shivir} AND archived_at IS NULL)`;
// Someone belongs to a Shivir through a role or through a linked child.
const belongs = (shivir: string) => `(EXISTS (SELECT 1 FROM memberships WHERE shivir_id = ${shivir} AND account_id = $1)
  OR EXISTS (SELECT 1 FROM effective_parent_child_links WHERE shivir_id = ${shivir} AND parent_account_id = $1))`;
// Shivir admins and organizers of this Shivir, and super admins.
const edits = (shivir: string) => `(EXISTS (SELECT 1 FROM platform_super_admins WHERE account_id = $1)
  OR EXISTS (SELECT 1 FROM memberships WHERE shivir_id = ${shivir} AND account_id = $1 AND role IN ('shivir_admin', 'organizer')))`;

class Refused extends Error {
  constructor(readonly reason: Refusal) { super(reason); }
}
const isDuplicate = (error: unknown) => typeof error === "object" && error !== null && "code" in error && error.code === "23505";

export function createProgramme(database: Pool) {
  // Changes to one Shivir's programme happen one after another, so the limits below always hold.
  async function change<T extends object>(accountId: string, shivirId: string, days: string[], work: (client: PoolClient) => Promise<T>): Promise<T | { refused: Refusal }> {
    try {
      return await transaction(database, async (client) => {
        const { rowCount } = await client.query(
          `SELECT 1 FROM shivirs s WHERE s.id = $2 AND s.archived_at IS NULL AND ${edits("s.id")} FOR NO KEY UPDATE OF s`, [accountId, shivirId]);
        if (!rowCount) throw new Refused("not_found");
        const result = await work(client);
        const { rows: [size] } = await client.query<{ fullest: number; days: number }>(`
          SELECT COALESCE(max(n) FILTER (WHERE event_date = ANY($2::date[])), 0)::int AS fullest, count(*)::int AS days
          FROM (SELECT event_date, count(*) AS n FROM programme_items WHERE shivir_id = $1 GROUP BY event_date) d
        `, [shivirId, days]);
        if (size.fullest > programmeLimits.itemsPerDay) throw new Refused("day_full");
        if (size.days > programmeLimits.days) throw new Refused("too_many_days");
        return result;
      });
    } catch (error) {
      if (error instanceof Refused) return { refused: error.reason };
      if (isDuplicate(error)) return { refused: "exists" };
      throw error;
    }
  }

  return {
    // Today for every Shivir the person belongs to or may edit, and the other days that have something.
    async overview(accountId: string) {
      const { rows: [clock] } = await database.query<{ now: Date; today: string }>(`SELECT now() AS now, ${today}::text AS today`);
      const { rows: shivirs } = await database.query<ShivirProgramme>(`
        SELECT s.id, s.name, a.member, a.edits AS "canEdit",
          ARRAY(SELECT DISTINCT event_date::text FROM programme_items WHERE shivir_id = s.id ORDER BY 1) AS days,
          COALESCE((SELECT json_agg(day ORDER BY day.position) FROM (
            SELECT ${columns}, row_number() OVER (ORDER BY ${inOrder}) AS position
            FROM programme_items i WHERE i.shivir_id = s.id AND i.event_date = $2
          ) day), '[]'::json) AS items
        FROM shivirs s CROSS JOIN LATERAL (SELECT ${belongs("s.id")} AS member, ${edits("s.id")} AS edits) a
        WHERE s.archived_at IS NULL AND (a.member OR a.edits)
        ORDER BY a.member DESC, s.starts_on DESC NULLS LAST, s.name, s.id
      `, [accountId, clock.today]);
      return {
        ...clock,
        shivirs: shivirs.map(({ items, ...shivir }) => ({
          ...shivir, items: items.map(({ id, date, startsAt, endsAt, title, note }) => ({ id, date, startsAt, endsAt, title, note })),
        })),
      };
    },

    async day(accountId: string, shivirId: string, date: string) {
      const { rows: [allowed] } = await database.query<{ allowed: boolean }>(
        `SELECT ${open("$2")} AND (${belongs("$2")} OR ${edits("$2")}) AS allowed`, [accountId, shivirId]);
      if (!allowed.allowed) return null;
      const { rows } = await database.query<ProgrammeItem>(
        `SELECT ${columns} FROM programme_items i WHERE i.shivir_id = $1 AND i.event_date = $2 ORDER BY ${inOrder}`, [shivirId, date]);
      return { items: rows };
    },

    add(accountId: string, shivirId: string, { date, startsAt, endsAt, title, note }: ProgrammeDraft) {
      return change(accountId, shivirId, [date], async (client) => {
        const { rows: [saved] } = await client.query<{ id: string }>(`
          INSERT INTO programme_items (shivir_id, event_date, starts_at, ends_at, title, note, created_by)
          VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id
        `, [shivirId, date, startsAt, endsAt, title, note, accountId]);
        return saved;
      });
    },

    async edit(accountId: string, itemId: string, { date, startsAt, endsAt, title, note }: ProgrammeDraft) {
      const { rows: [item] } = await database.query<{ shivirId: string }>(`SELECT shivir_id AS "shivirId" FROM programme_items WHERE id = $1`, [itemId]);
      if (!item) return { refused: "not_found" as const };
      return change(accountId, item.shivirId, [date], async (client) => {
        const { rowCount } = await client.query(`
          UPDATE programme_items SET event_date = $3, starts_at = $4, ends_at = $5, title = $6, note = $7, updated_at = now()
          WHERE id = $1 AND shivir_id = $2
        `, [itemId, item.shivirId, date, startsAt, endsAt, title, note]);
        if (!rowCount) throw new Refused("not_found");
        return item;
      });
    },

    // Items that the other day already has are left alone, so copying twice changes nothing.
    copy(accountId: string, shivirId: string, from: string, to: string) {
      return change(accountId, shivirId, [to], async (client) => {
        const { rows: [{ copied, found }] } = await client.query<{ copied: number; found: number }>(`
          WITH source AS (
            SELECT starts_at, ends_at, title, note FROM programme_items WHERE shivir_id = $1 AND event_date = $2
          ), added AS (
            INSERT INTO programme_items (shivir_id, event_date, starts_at, ends_at, title, note, created_by)
            SELECT $1::uuid, $3::date, starts_at, ends_at, title, note, $4::uuid FROM source
            ON CONFLICT DO NOTHING RETURNING 1
          )
          SELECT (SELECT count(*) FROM added)::int AS copied, (SELECT count(*) FROM source)::int AS found
        `, [shivirId, from, to, accountId]);
        if (!found) throw new Refused("not_found");
        return { copied };
      });
    },

    async remove(accountId: string, itemId: string) {
      const { rows: [removed] } = await database.query<{ shivirId: string }>(`
        DELETE FROM programme_items i WHERE i.id = $2 AND ${open("i.shivir_id")} AND ${edits("i.shivir_id")} RETURNING i.shivir_id AS "shivirId"
      `, [accountId, itemId]);
      return removed ?? null;
    },
  };
}

export type Programme = ReturnType<typeof createProgramme>;
