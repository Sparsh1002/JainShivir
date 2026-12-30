import type { Pool } from "pg";
import { transaction } from "../transaction.js";

export type StaffRole = "shivir_admin" | "organizer" | "quiz_admin" | "live_host";
export type RoleAction = "grant" | "revoke";
export type Target = { email: string } | { accountId: string };
type Result = { kind: "saved"; changed: boolean } | { kind: "not_found" | "account_not_found" | "self_change" };

const allRoles: StaffRole[] = ["organizer", "quiz_admin", "live_host", "shivir_admin"];
// A Shivir admin chooses everyone who works in their Shivir. Only a super admin chooses the admins.
const rolesFor = (platform: boolean): StaffRole[] => platform ? allRoles : allRoles.filter((role) => role !== "shivir_admin");

// Enough to recognise a colleague without handing out the address.
function maskEmail(email: string) {
  const [name, domain] = email.split("@");
  return `${name.slice(0, name.length > 3 ? 2 : 1)}***@${domain}`;
}

export function createStaffAccess(database: Pool) {
  // Null means this account cannot manage that Shivir's staff.
  async function findScope(accountId: string, shivirId: string) {
    const { rows: [scope] } = await database.query<{ archived: boolean; platform: boolean }>(`
      SELECT s.archived_at IS NOT NULL AS archived, p.account_id IS NOT NULL AS platform
      FROM shivirs s LEFT JOIN platform_super_admins p ON p.account_id = $1
      WHERE s.id = $2 AND (p.account_id IS NOT NULL
        OR EXISTS (SELECT 1 FROM memberships m WHERE m.account_id = $1 AND m.shivir_id = s.id AND m.role = 'shivir_admin'))
    `, [accountId, shivirId]);
    return scope ?? null;
  }

  return {
    async canManage(accountId: string) {
      const { rows: [scope] } = await database.query<{ allowed: boolean }>(`
        SELECT EXISTS (SELECT 1 FROM platform_super_admins WHERE account_id = $1)
          OR EXISTS (SELECT 1 FROM memberships WHERE account_id = $1 AND role = 'shivir_admin') AS allowed
      `, [accountId]);
      return scope.allowed;
    },

    // The screen offers only the roles named here, and change() checks them again.
    async listScopes(accountId: string) {
      const { rows } = await database.query<{ id: string; name: string; archived: boolean; platform: boolean }>(`
        SELECT s.id, s.name, s.archived_at IS NOT NULL AS archived, p.account_id IS NOT NULL AS platform
        FROM shivirs s LEFT JOIN platform_super_admins p ON p.account_id = $1
        WHERE p.account_id IS NOT NULL
          OR EXISTS (SELECT 1 FROM memberships m WHERE m.account_id = $1 AND m.shivir_id = s.id AND m.role = 'shivir_admin')
        ORDER BY archived, s.name, s.id
      `, [accountId]);
      return rows.map(({ id, name, archived, platform }) => ({ id, name, archived, roles: archived && !platform ? [] : rolesFor(platform) }));
    },

    // Totals only. Children's names stay with organizers and parents.
    async team(accountId: string, shivirId: string) {
      const scope = await findScope(accountId, shivirId);
      if (!scope) return null;
      const { rows: people } = await database.query<{ id: string; name: string; email: string | null; roles: StaffRole[] }>(`
        SELECT a.id, a.display_name AS name, array_agg(m.role ORDER BY m.role) AS roles,
          (SELECT min(e.email) FROM auth_email_identities e WHERE e.account_id = a.id AND e.verified_at IS NOT NULL) AS email
        FROM memberships m JOIN accounts a ON a.id = m.account_id
        WHERE m.shivir_id = $1 AND m.role <> 'parent' GROUP BY a.id ORDER BY a.display_name, a.id LIMIT 200
      `, [shivirId]);
      const { rows: [totals] } = await database.query<{ children: number; present: number; documents: number }>(`
        SELECT (SELECT count(*)::int FROM children WHERE shivir_id = $1) AS children,
          (SELECT count(*)::int FROM attendance_marks WHERE shivir_id = $1 AND status = 'present'
            AND event_date = (now() AT TIME ZONE 'Asia/Kolkata')::date) AS present,
          (SELECT count(*)::int FROM library_documents WHERE shivir_id = $1 AND published_at IS NULL) AS documents
      `, [shivirId]);
      const { rows: changes } = await database.query<{ person: string | null; by: string | null; role: StaffRole; action: RoleAction; at: Date }>(`
        SELECT t.display_name AS person, b.display_name AS by, c.role, c.action, c.changed_at AS at
        FROM staff_role_changes c LEFT JOIN accounts t ON t.id = c.assigned_to LEFT JOIN accounts b ON b.id = c.changed_by
        WHERE c.shivir_id = $1 ORDER BY c.changed_at DESC, c.id DESC LIMIT 10
      `, [shivirId]);
      const removable = scope.archived && !scope.platform ? [] : rolesFor(scope.platform);
      return {
        totals, changes,
        people: people.map(({ email, ...person }) => {
          const self = person.id === accountId;
          return { ...person, email: email && maskEmail(email), self, removable: self ? [] : person.roles.filter((role) => removable.includes(role)) };
        }),
      };
    },

    change(actor: string, shivirId: string, target: Target, role: StaffRole, action: RoleAction): Promise<Result> {
      return transaction(database, async (client): Promise<Result> => {
        const platform = Boolean((await client.query("SELECT 1 FROM platform_super_admins WHERE account_id = $1 FOR KEY SHARE", [actor])).rowCount);
        const allowed = rolesFor(platform).includes(role) && (platform || Boolean((await client.query(`
          SELECT 1 FROM active_memberships WHERE account_id = $1 AND shivir_id = $2 AND role = 'shivir_admin' FOR KEY SHARE
        `, [actor, shivirId])).rowCount));
        // Checked again under the lock, because the Shivir may have been archived a moment ago.
        if (!allowed || !(await client.query("SELECT id FROM shivirs WHERE id = $1 AND (archived_at IS NULL OR $2) FOR KEY SHARE", [shivirId, platform])).rowCount) return { kind: "not_found" };

        // An id works only for someone who already holds this role here, so it cannot be used to look people up.
        const { rows: [found] } = "email" in target
          ? await client.query<{ id: string }>("SELECT account_id AS id FROM auth_email_identities WHERE email = $1 AND verified_at IS NOT NULL FOR SHARE", [target.email])
          : await client.query<{ id: string }>("SELECT account_id AS id FROM memberships WHERE account_id = $1 AND shivir_id = $2 AND role = $3", [target.accountId, shivirId, role]);
        if (!found) return { kind: "account_not_found" };
        if (found.id === actor) return { kind: "self_change" };

        const { rowCount } = await client.query(action === "grant" ? `
          INSERT INTO memberships (shivir_id, account_id, role) VALUES ($1, $2, $3)
          ON CONFLICT (shivir_id, account_id, role) DO NOTHING
        ` : "DELETE FROM memberships WHERE shivir_id = $1 AND account_id = $2 AND role = $3", [shivirId, found.id, role]);
        if (rowCount) await client.query(
          "INSERT INTO staff_role_changes (shivir_id, assigned_to, changed_by, role, action) VALUES ($1, $2, $3, $4, $5)",
          [shivirId, found.id, actor, role, action]);
        return { kind: "saved", changed: Boolean(rowCount) };
      });
    },
  };
}

export type StaffAccess = ReturnType<typeof createStaffAccess>;
