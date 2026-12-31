import type { Pool } from "pg";
import { runsTheApp } from "../platform-access.js";
import { absences } from "../shivir-setup/absences.js";

export type NoticeDraft = { kind: "info" | "event" | "urgent"; title: string; body: string; eventAt: string | null; publishAt: string | null };
export const personalKinds = ["navkar", "samayik", "swadhyay", "chauvihar", "pratikraman"] as const;
export type PersonalKind = typeof personalKinds[number];

// Someone belongs to a Shivir through a role or through a linked child.
export const reaches = (account: string) => `(n.shivir_id IS NULL
  OR EXISTS (SELECT 1 FROM memberships m WHERE m.shivir_id = n.shivir_id AND m.account_id = ${account})
  OR EXISTS (SELECT 1 FROM effective_parent_child_links l WHERE l.shivir_id = n.shivir_id AND l.parent_account_id = ${account}))`;
// Super admins and Central managers write to everyone and to any Shivir. A Shivir manager writes to their own.
const everywhere = runsTheApp("$1");
const canManage = `(${everywhere} OR EXISTS (
  SELECT 1 FROM active_memberships m WHERE m.account_id = $1 AND m.shivir_id = n.shivir_id AND m.role = 'shivir_admin'))`;

export function createNotices(database: Pool) {
  return {
    async list(accountId: string) {
      const { rows: notices } = await database.query(`
        SELECT n.id, n.kind, n.title, n.body, n.event_at AS "eventAt", n.publish_at AS "publishAt", s.name AS "shivirName",
          n.publish_at > now() AS scheduled, ${canManage} AS "canRemove"
        FROM notices n LEFT JOIN shivirs s ON s.id = n.shivir_id
        WHERE (n.publish_at <= now() AND ${reaches("$1")} OR ${canManage})
          AND GREATEST(n.publish_at, COALESCE(n.event_at, n.publish_at)) > now() - interval '30 days'
        ORDER BY n.publish_at DESC, n.id LIMIT 100
      `, [accountId]);
      // New library items appear beside the notices for a week.
      const { rows: fresh } = await database.query(`
        SELECT id, title, kind, published_at AS "publishedAt" FROM library_documents
        WHERE published_at > now() - interval '7 days' ORDER BY published_at DESC, id LIMIT 5
      `);
      const { rows: scopes } = await database.query<{ id: string; name: string }>(`
        SELECT n.id AS id, n.name FROM (SELECT id, name, id AS shivir_id FROM shivirs WHERE archived_at IS NULL) n WHERE ${canManage} ORDER BY n.name, n.id
      `, [accountId]);
      const { rows: [{ everyone }] } = await database.query<{ everyone: boolean }>(`SELECT ${everywhere} AS everyone`, [accountId]);
      // Only for the parents linked to the child, and only where the Shivir has turned this on.
      const { rows: absent } = await database.query(`
        SELECT id, child, date, status = 'absent' AS absent, at, shivir AS "shivirName" FROM (${absences}) a
        WHERE account_id = $1 AND shown ORDER BY date DESC, child, id
      `, [accountId]);
      return { notices, fresh, scopes, everyone, absences: absent };
    },

    async post(accountId: string, shivirId: string | null, notice: NoticeDraft) {
      const { rows: [saved] } = await database.query<{ id: string }>(`
        INSERT INTO notices (shivir_id, kind, title, body, event_at, publish_at, created_by)
        SELECT n.shivir_id, $3, $4, $5, $6, COALESCE($7::timestamptz, now()), $1 FROM (SELECT $2::uuid AS shivir_id) n
        WHERE ${canManage} AND (n.shivir_id IS NULL OR EXISTS (SELECT 1 FROM shivirs WHERE id = n.shivir_id AND archived_at IS NULL))
        RETURNING id
      `, [accountId, shivirId, notice.kind, notice.title, notice.body, notice.eventAt, notice.publishAt]);
      return saved?.id ?? null;
    },

    async remove(accountId: string, noticeId: string) {
      const { rows: [removed] } = await database.query<{ shivirId: string | null }>(
        `DELETE FROM notices n WHERE n.id = $2 AND ${canManage} RETURNING n.shivir_id AS "shivirId"`, [accountId, noticeId]);
      return removed ?? null;
    },

    async personal(accountId: string) {
      const { rows } = await database.query<{ kind: PersonalKind; minute: number }>(
        "SELECT kind, minute FROM personal_reminders WHERE account_id = $1 ORDER BY minute, kind", [accountId]);
      return rows;
    },

    // A null minute switches the reminder off. A time zone the database does not know is refused.
    async setPersonal(accountId: string, kind: PersonalKind, minute: number | null, timezone: string) {
      if (minute === null) {
        await database.query("DELETE FROM personal_reminders WHERE account_id = $1 AND kind = $2", [accountId, kind]);
        return true;
      }
      const { rowCount } = await database.query(`
        INSERT INTO personal_reminders (account_id, kind, minute, timezone)
        SELECT $1, $2, $3, name FROM pg_timezone_names WHERE name = $4 LIMIT 1
        ON CONFLICT (account_id, kind) DO UPDATE SET minute = excluded.minute, timezone = excluded.timezone, last_sent_on = NULL
      `, [accountId, kind, minute, timezone]);
      return Boolean(rowCount);
    },
  };
}

export type Notices = ReturnType<typeof createNotices>;
