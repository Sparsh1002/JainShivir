import type { Pool } from "pg";
import { transaction } from "../transaction.js";
import { childMonth, childSummary } from "./history.js";
import { endOldLinks } from "./old-links.js";

type LinkedChild = {
  childId: string; shivirId: string; displayName: string; shivirName: string;
  // Today's mark, so a parent of several children sees all of them at once.
  today: "present" | "absent" | null;
};

export function createParentLinks(database: Pool) {
  return {
    // Also the person's own verified number, so the page can say which number was looked for when there is no child.
    async listLinked(accountId: string) {
      const { rows: [{ children, phone }] } = await database.query<{ children: LinkedChild[]; phone: string | null }>(`
        SELECT (SELECT phone FROM auth_phone_identities WHERE account_id = $1) AS phone, COALESCE((
          SELECT json_agg(json_build_object('childId', c.id, 'shivirId', s.id, 'displayName', c.display_name, 'shivirName', s.name, 'today', a.status)
            ORDER BY s.archived_at IS NOT NULL, s.starts_on DESC NULLS LAST, s.name, s.id, c.display_name, c.id)
          FROM effective_parent_child_links l
          JOIN children c ON c.shivir_id = l.shivir_id AND c.id = l.child_id
          JOIN shivirs s ON s.id = l.shivir_id
          LEFT JOIN attendance_marks a ON a.shivir_id = c.shivir_id AND a.child_id = c.id AND a.event_date = (now() AT TIME ZONE 'Asia/Kolkata')::date
          WHERE l.parent_account_id = $1
        ), '[]'::json) AS children
      `, [accountId]);
      return { children, phone };
    },

    summary(accountId: string, shivirId: string, childId: string) {
      return childSummary(database, accountId, shivirId, childId);
    },

    month(accountId: string, shivirId: string, childId: string, first: string) {
      return childMonth(database, accountId, shivirId, childId, first);
    },

    // "This is not my child." Hidden for this account at once, and marked for staff. False when the child is not linked, or no longer is.
    refuse(accountId: string, shivirId: string, childId: string) {
      return transaction(database, async (client) => {
        const { rowCount } = await client.query(`
          INSERT INTO refused_child_links (shivir_id, child_id, account_id)
          SELECT shivir_id, child_id, parent_account_id FROM effective_parent_child_links WHERE parent_account_id = $1 AND shivir_id = $2 AND child_id = $3
          ON CONFLICT (shivir_id, child_id, account_id) DO NOTHING
        `, [accountId, shivirId, childId]);
        if (!rowCount) return false;
        await client.query(
          "UPDATE child_parent_phone_access SET parent_account_id = NULL WHERE shivir_id = $2 AND child_id = $3 AND parent_account_id = $1", [accountId, shivirId, childId]);
        await endOldLinks(client, shivirId, childId, accountId);
        return true;
      });
    },
  };
}

export type ParentLinks = ReturnType<typeof createParentLinks>;
