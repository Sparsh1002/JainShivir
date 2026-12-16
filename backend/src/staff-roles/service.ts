import type { Pool } from "pg";

export type StaffRole = "shivir_admin" | "organizer";
export type RoleAction = "grant" | "revoke";
type Result = { kind: "saved"; changed: boolean } | { kind: "not_found" | "account_not_found" | "self_grant" };

export function createStaffAccess(database: Pool) {
  return {
    async canManage(accountId: string) {
      const { rows: [scope] } = await database.query<{ allowed: boolean }>(`
        SELECT EXISTS (SELECT 1 FROM platform_super_admins WHERE account_id = $1)
          OR EXISTS (SELECT 1 FROM memberships WHERE account_id = $1 AND role = 'shivir_admin') AS allowed
      `, [accountId]);
      return scope.allowed;
    },

    async listScopes(accountId: string) {
      const { rows } = await database.query<{ id: string; name: string; canManageAdmins: boolean }>(`
        WITH platform AS (SELECT 1 FROM platform_super_admins WHERE account_id = $1)
        SELECT id, name, true AS "canManageAdmins" FROM shivirs WHERE EXISTS (SELECT 1 FROM platform)
        UNION ALL
        SELECT s.id, s.name, false FROM memberships m
        JOIN shivirs s ON s.id = m.shivir_id
        WHERE m.account_id = $1 AND m.role = 'shivir_admin' AND NOT EXISTS (SELECT 1 FROM platform)
        ORDER BY name, id
      `, [accountId]);
      return rows;
    },

    async change(actor: string, shivirId: string, email: string, role: StaffRole, action: RoleAction): Promise<Result> {
      const client = await database.connect();
      let discard = false;
      try {
        await client.query("BEGIN ISOLATION LEVEL READ COMMITTED; SET LOCAL lock_timeout = '2s'");
        const platform = await client.query(
          "SELECT 1 FROM platform_super_admins WHERE account_id = $1 FOR KEY SHARE", [actor],
        );
        const shivirAdmin = !platform.rowCount && role === "organizer" && (await client.query(`
          SELECT 1 FROM memberships
          WHERE account_id = $1 AND shivir_id = $2 AND role = 'shivir_admin' FOR KEY SHARE
        `, [actor, shivirId])).rowCount;
        const scope = (platform.rowCount || shivirAdmin) && (await client.query(
          "SELECT id FROM shivirs WHERE id = $1 FOR KEY SHARE", [shivirId],
        )).rowCount;
        if (!scope) {
          await client.query("ROLLBACK");
          return { kind: "not_found" };
        }

        const { rows: [target] } = await client.query<{ account_id: string }>(`
          SELECT account_id FROM auth_email_identities WHERE email = $1 AND verified_at IS NOT NULL FOR SHARE
        `, [email]);
        if (!target) {
          await client.query("ROLLBACK");
          return { kind: "account_not_found" };
        }
        if (action === "grant" && target.account_id === actor) {
          await client.query("ROLLBACK");
          return { kind: "self_grant" };
        }

        const statement = action === "grant" ? `
          INSERT INTO memberships (shivir_id, account_id, role) VALUES ($1, $2, $3)
          ON CONFLICT (shivir_id, account_id, role) DO NOTHING
        ` : "DELETE FROM memberships WHERE shivir_id = $1 AND account_id = $2 AND role = $3";
        const result = await client.query(statement, [shivirId, target.account_id, role]);
        if (result.rowCount) {
          await client.query(`
            INSERT INTO staff_role_changes (shivir_id, assigned_to, changed_by, role, action)
            VALUES ($1, $2, $3, $4, $5)
          `, [shivirId, target.account_id, actor, role, action]);
        }
        await client.query("COMMIT");
        return { kind: "saved", changed: Boolean(result.rowCount) };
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

export type StaffAccess = ReturnType<typeof createStaffAccess>;
