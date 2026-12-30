import { randomBytes } from "node:crypto";
import type { Pool, PoolClient } from "pg";
import { transaction } from "../transaction.js";

export type ShivirDetails = { name: string; place: string | null; startsOn: string | null; endsOn: string | null };
type ManagedShivir = ShivirDetails & { id: string; archived: boolean; canArchive: boolean };

const columns = `s.id, s.name, s.place, s.starts_on::text AS "startsOn", s.ends_on::text AS "endsOn",
  s.archived_at IS NOT NULL AS archived`;

function slugFor(name: string) {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40).replace(/-$/, "");
  return `${base || "shivir"}-${randomBytes(3).toString("hex")}`;
}

async function isSuperAdmin(client: Pick<PoolClient, "query">, accountId: string) {
  return Boolean((await client.query("SELECT 1 FROM platform_super_admins WHERE account_id = $1 FOR KEY SHARE", [accountId])).rowCount);
}

function audit(client: PoolClient, shivirId: string, actor: string, action: string, details: object) {
  return client.query("INSERT INTO shivir_changes (shivir_id, changed_by, action, details) VALUES ($1, $2, $3, $4)",
    [shivirId, actor, action, JSON.stringify(details)]);
}

export function createShivirAdmin(database: Pool) {
  return {
    async list(accountId: string) {
      const { rows: [{ platform }] } = await database.query<{ platform: boolean }>(
        "SELECT EXISTS (SELECT 1 FROM platform_super_admins WHERE account_id = $1) AS platform", [accountId]);
      const { rows } = await database.query<ManagedShivir>(`
        SELECT ${columns}, $2::boolean AS "canArchive" FROM shivirs s
        WHERE $2 OR EXISTS (
          SELECT 1 FROM memberships m WHERE m.shivir_id = s.id AND m.account_id = $1 AND m.role = 'shivir_admin'
        )
        ORDER BY s.archived_at IS NOT NULL, s.starts_on DESC NULLS LAST, s.name, s.id
      `, [accountId, platform]);
      return { shivirs: rows, canCreate: platform };
    },

    create(accountId: string, details: ShivirDetails) {
      return transaction(database, async (client) => {
        if (!await isSuperAdmin(client, accountId)) return null;
        const { rows: [saved] } = await client.query<{ id: string }>(`
          INSERT INTO shivirs (slug, name, place, starts_on, ends_on) VALUES ($1, $2, $3, $4, $5) RETURNING id
        `, [slugFor(details.name), details.name, details.place, details.startsOn, details.endsOn]);
        await audit(client, saved.id, accountId, "create", details);
        return saved.id;
      });
    },

    edit(accountId: string, shivirId: string, details: ShivirDetails) {
      return transaction(database, async (client) => {
        const allowed = await isSuperAdmin(client, accountId) || (await client.query(
          "SELECT 1 FROM active_memberships WHERE account_id = $1 AND shivir_id = $2 AND role = 'shivir_admin' FOR KEY SHARE",
          [accountId, shivirId])).rowCount;
        const saved = allowed && (await client.query(`
          UPDATE shivirs SET name = $2, place = $3, starts_on = $4, ends_on = $5 WHERE id = $1 AND archived_at IS NULL
        `, [shivirId, details.name, details.place, details.startsOn, details.endsOn])).rowCount;
        if (saved) await audit(client, shivirId, accountId, "edit", details);
        return Boolean(saved);
      });
    },

    setArchived(accountId: string, shivirId: string, archived: boolean) {
      return transaction(database, async (client) => {
        if (!await isSuperAdmin(client, accountId)) return false;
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
