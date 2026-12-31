import { randomBytes } from "node:crypto";
import type { Pool, PoolClient } from "pg";
import { canCreateShivirs, holdShivirManager, isSuperAdmin, isSuperOrCentral, managesShivir } from "../platform-access.js";
import { transaction } from "../transaction.js";

// "state" is a code such as "RJ". Without "state" and "city" an edit leaves the saved ones as they are.
export type ShivirDetails = { name: string; place: string | null; state?: string | null; city?: string | null; startsOn: string | null; endsOn: string | null };
type ManagedShivir = ShivirDetails & { id: string; archived: boolean; canArchive: boolean };

const columns = `s.id, s.name, s.place, s.state_code AS state, s.city, s.starts_on::text AS "startsOn", s.ends_on::text AS "endsOn",
  s.archived_at IS NOT NULL AS archived`;

function slugFor(name: string) {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40).replace(/-$/, "");
  return `${base || "shivir"}-${randomBytes(3).toString("hex")}`;
}

function audit(client: PoolClient, shivirId: string, actor: string, action: string, details: object) {
  return client.query("INSERT INTO shivir_changes (shivir_id, changed_by, action, details) VALUES ($1, $2, $3, $4)",
    [shivirId, actor, action, JSON.stringify(details)]);
}

export function createShivirAdmin(database: Pool) {
  return {
    async list(accountId: string) {
      // Who may create a Shivir may also archive and restore one.
      const platform = await isSuperOrCentral(database, accountId);
      const { rows } = await database.query<ManagedShivir>(`
        SELECT ${columns}, $2::boolean AS "canArchive" FROM shivirs s
        WHERE ${managesShivir("$1", "s.id")}
        ORDER BY s.archived_at IS NOT NULL, s.starts_on DESC NULLS LAST, s.name, s.id
      `, [accountId, platform]);
      return { shivirs: rows, canCreate: platform };
    },

    // The first Shivir manager can be appointed in the same step. Both are saved, or neither is.
    create(accountId: string, details: ShivirDetails, managerId: string | null = null) {
      return transaction(database, async (client): Promise<{ id: string } | { error: "not_found" | "invalid_manager" }> => {
        if (!await canCreateShivirs(client, accountId)) return { error: "not_found" };
        // Nobody gives themselves a role, and nobody changes a super admin, here as on the Users page.
        if (managerId && (managerId.toLowerCase() === accountId || await isSuperAdmin(client, managerId)
          || !(await client.query("SELECT 1 FROM accounts WHERE id = $1 FOR SHARE", [managerId])).rowCount)) {
          return { error: "invalid_manager" };
        }
        const { rows: [saved] } = await client.query<{ id: string }>(`
          INSERT INTO shivirs (slug, name, place, starts_on, ends_on, state_code, city) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id
        `, [slugFor(details.name), details.name, details.place, details.startsOn, details.endsOn, details.state ?? null, details.city ?? null]);
        await audit(client, saved.id, accountId, "create", details);
        if (managerId) {
          await client.query("INSERT INTO memberships (shivir_id, account_id, role) VALUES ($1, $2, 'shivir_admin')", [saved.id, managerId]);
          await client.query("INSERT INTO staff_role_changes (shivir_id, assigned_to, changed_by, role, action) VALUES ($1, $2, $3, 'shivir_admin', 'grant')",
            [saved.id, managerId, accountId]);
        }
        return { id: saved.id };
      });
    },

    edit(accountId: string, shivirId: string, details: ShivirDetails) {
      return transaction(database, async (client) => {
        const saved = await holdShivirManager(client, accountId, shivirId) && (await client.query(`
          UPDATE shivirs SET name = $2, place = $3, starts_on = $4, ends_on = $5,
            state_code = CASE WHEN $6 THEN $7 ELSE state_code END, city = CASE WHEN $6 THEN $8 ELSE city END
          WHERE id = $1 AND archived_at IS NULL
        `, [shivirId, details.name, details.place, details.startsOn, details.endsOn, details.state !== undefined, details.state ?? null, details.city ?? null])).rowCount;
        if (saved) await audit(client, shivirId, accountId, "edit", details);
        return Boolean(saved);
      });
    },

    setArchived(accountId: string, shivirId: string, archived: boolean) {
      return transaction(database, async (client) => {
        if (!await isSuperOrCentral(client, accountId)) return false;
        const { rows: [shivir] } = await client.query<{ archived: boolean }>(
          "SELECT archived_at IS NOT NULL AS archived FROM shivirs WHERE id = $1 FOR UPDATE", [shivirId]);
        if (!shivir) return false;
        if (shivir.archived !== archived) {
          await client.query("UPDATE shivirs SET archived_at = CASE WHEN $2 THEN now() END WHERE id = $1", [shivirId, archived]);
          await audit(client, shivirId, accountId, archived ? "archive" : "restore", {});
        }
        return true;
      });
    },
  };
}

export type ShivirAdmin = ReturnType<typeof createShivirAdmin>;
