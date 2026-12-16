import type { Pool } from "pg";

type Value = string | null;
export type MarkInput<Status extends Value> = { childId: string; status: Status; expectedRevision: number };
type Mark<Status extends Value> = { childId: string; status: Status; revision: number };
type RosterRow<Status extends Value> = Mark<Status> & { displayName: string };
type SaveResult<Status extends Value> =
  | { kind: "not_found" }
  | { kind: "invalid_status" }
  | { kind: "conflict"; conflicts: Mark<Status>[] }
  | { kind: "saved"; marks: Mark<Status>[] };

// SQL identifiers are selected only by the server's route wiring.
const tables = {
  attendance: { records: "attendance_marks", audit: "attendance_changes" },
  tap: { records: "tap_marks", audit: "tap_changes" },
} as const;
const pageSize = 50;

export function createDailyRoster<Status extends Value>(database: Pool, kind: keyof typeof tables) {
  const { records, audit } = tables[kind];
  return {
    async list(accountId: string, shivirId: string, eventDate: string, offset: number) {
      const { rows } = await database.query<{ children: RosterRow<Status>[] }>(`
        SELECT COALESCE(json_agg(roster ORDER BY roster."displayName", roster."childId")
          FILTER (WHERE roster."childId" IS NOT NULL), '[]'::json) AS children
        FROM memberships m
        LEFT JOIN LATERAL (
          SELECT c.id AS "childId", c.display_name AS "displayName", a.status,
            COALESCE(a.revision, 0) AS revision
          FROM children c
          LEFT JOIN ${records} a
            ON a.shivir_id = c.shivir_id AND a.child_id = c.id AND a.event_date = $3
          WHERE c.shivir_id = m.shivir_id
          ORDER BY c.display_name, c.id
          LIMIT $4 OFFSET $5
        ) roster ON true
        WHERE m.account_id = $1 AND m.shivir_id = $2 AND m.role = 'organizer'
        GROUP BY m.shivir_id
      `, [accountId, shivirId, eventDate, pageSize + 1, offset]);
      if (!rows[0]) return null;
      const { children } = rows[0];
      return {
        eventDate,
        children: children.slice(0, pageSize),
        nextOffset: children.length > pageSize ? offset + pageSize : null,
      };
    },

    async save(accountId: string, shivirId: string, eventDate: string, marks: MarkInput<Status>[]): Promise<SaveResult<Status>> {
      const client = await database.connect();
      let discard = false;
      try {
        await client.query("BEGIN ISOLATION LEVEL READ COMMITTED; SET LOCAL lock_timeout = '2s'");
        const scope = await client.query(`
          SELECT 1 FROM memberships
          WHERE account_id = $1 AND shivir_id = $2 AND role = 'organizer'
          FOR KEY SHARE
        `, [accountId, shivirId]);
        if (!scope.rowCount) {
          await client.query("ROLLBACK");
          return { kind: "not_found" };
        }

        if (kind === "tap") {
          const codes = [...new Set(marks.flatMap(({ status }) => status === null ? [] : [status]))];
          if (codes.length) {
            const checked = await client.query("SELECT code FROM tap_types WHERE code = ANY($1::text[]) FOR KEY SHARE", [codes]);
            if (checked.rowCount !== codes.length) {
              await client.query("ROLLBACK");
              return { kind: "invalid_status" };
            }
          }
        }

        // Serialize corrections for this roster type, Shivir, and date only.
        await client.query(`
          SELECT pg_advisory_xact_lock(hashtextextended($3::text || ':' || ($1::uuid)::text || ':' || $2, 0))
        `, [shivirId, eventDate, kind]);
        const { rows: current } = await client.query<Mark<Status>>(`
          SELECT c.id AS "childId", a.status, COALESCE(a.revision, 0) AS revision
          FROM children c
          LEFT JOIN ${records} a
            ON a.shivir_id = c.shivir_id AND a.child_id = c.id AND a.event_date = $2
          WHERE c.shivir_id = $1 AND c.id = ANY($3::uuid[])
          FOR KEY SHARE OF c
        `, [shivirId, eventDate, marks.map(({ childId }) => childId)]);
        if (current.length !== marks.length) {
          await client.query("ROLLBACK");
          return { kind: "not_found" };
        }

        const byChild = new Map(current.map((mark) => [mark.childId, mark]));
        const conflicts: Mark<Status>[] = [];
        const changes: Array<Mark<Status> & { previousStatus: Status }> = [];
        for (const { childId, status, expectedRevision } of marks) {
          const previous = byChild.get(childId)!;
          if (expectedRevision > previous.revision ||
            (status !== previous.status && expectedRevision !== previous.revision)) {
            conflicts.push(previous);
          } else if (status !== previous.status) {
            changes.push({ childId, status, revision: previous.revision + 1, previousStatus: previous.status });
          }
        }
        if (conflicts.length) {
          await client.query("ROLLBACK");
          return { kind: "conflict", conflicts };
        }

        if (changes.length) {
          await client.query(`
            WITH input AS (
              SELECT * FROM jsonb_to_recordset($4::jsonb)
                AS i("childId" uuid, status text, revision integer, "previousStatus" text)
            ), saved AS (
              INSERT INTO ${records} (shivir_id, event_date, child_id, status, revision, updated_by, updated_at)
              SELECT $1::uuid, $2::date, "childId", status, revision, $3::uuid, statement_timestamp()
              FROM input
              ON CONFLICT (shivir_id, event_date, child_id) DO UPDATE SET
                status = excluded.status, revision = excluded.revision,
                updated_by = excluded.updated_by, updated_at = excluded.updated_at
              RETURNING child_id, status, revision, updated_at
            )
            INSERT INTO ${audit} (shivir_id, event_date, child_id, revision, previous_status, status, changed_by, changed_at)
            SELECT $1::uuid, $2::date, saved.child_id, saved.revision, input."previousStatus", saved.status,
              $3::uuid, saved.updated_at
            FROM saved JOIN input ON input."childId" = saved.child_id
          `, [shivirId, eventDate, accountId, JSON.stringify(changes)]);
          for (const { childId, status, revision } of changes) byChild.set(childId, { childId, status, revision });
        }

        await client.query("COMMIT");
        return { kind: "saved", marks: marks.map(({ childId }) => byChild.get(childId)!) };
      } catch (error) {
        try {
          await client.query("ROLLBACK");
        } catch {
          discard = true;
        }
        throw error;
      } finally {
        client.release(discard);
      }
    },
  };
}

export type DailyRoster<Status extends Value> = ReturnType<typeof createDailyRoster<Status>>;
