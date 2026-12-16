import type { Pool } from "pg";
import { saveParentPhone } from "../parent-links/phone-access.js";

type Role = "organizer" | "parent" | "shivir_admin";
type ShivirAccess = { id: string; slug: string; name: string; roles: Role[] };
type Child = { id: string; shivirId: string; displayName: string };
type Registration = {
  displayName: string;
  requestId: string;
  allowSameName: boolean;
  parentPhone?: string;
};
type RegistrationResult =
  | { status: "created" | "replayed"; child: Child }
  | { status: "not_found" | "same_name" };

const pageSize = 30;

export function createChildAccess(database: Pool) {
  return {
    async listShivirs(accountId: string) {
      const { rows } = await database.query<ShivirAccess>(`
        WITH my_roles AS (
          SELECT shivir_id, role FROM memberships WHERE account_id = $1
          UNION
          SELECT shivir_id, 'parent' FROM effective_parent_child_links WHERE parent_account_id = $1
        )
        SELECT s.id, s.slug, s.name, array_agg(m.role ORDER BY m.role) AS roles
        FROM my_roles m
        JOIN shivirs s ON s.id = m.shivir_id
        GROUP BY s.id
        ORDER BY s.name, s.id
      `, [accountId]);
      return rows;
    },

    async listRegistrations(accountId: string, shivirId: string, search: string, offset: number) {
      const { rows } = await database.query<{ children: (Child & { parentPhone: string | null })[] }>(`
        SELECT COALESCE(json_agg(result ORDER BY result."displayName", result.id)
            FILTER (WHERE result.id IS NOT NULL), '[]'::json) AS children
        FROM memberships m
        LEFT JOIN LATERAL (
          SELECT c.id, c.shivir_id AS "shivirId", c.display_name AS "displayName", p.phone AS "parentPhone"
          FROM children c
          LEFT JOIN child_parent_phone_access p ON p.shivir_id = c.shivir_id AND p.child_id = c.id
          WHERE c.shivir_id = m.shivir_id
            AND strpos(lower(c.display_name), lower($3)) > 0
          ORDER BY c.display_name, c.id
          LIMIT $4 OFFSET $5
        ) result ON true
        WHERE m.account_id = $1 AND m.shivir_id = $2 AND m.role = 'organizer'
        GROUP BY m.shivir_id
      `, [accountId, shivirId, search, pageSize + 1, offset]);
      if (!rows[0]) return null;
      const children = rows[0].children;
      return {
        children: children.slice(0, pageSize),
        nextOffset: children.length > pageSize ? offset + pageSize : null,
      };
    },

    async registerChild(
      accountId: string,
      shivirId: string,
      { displayName, requestId, allowSameName, parentPhone }: Registration,
    ): Promise<RegistrationResult> {
      const client = await database.connect();
      try {
        await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
        // Serialize the same-name check and insert within a Shivir.
        const scope = await client.query(`
          SELECT s.id FROM shivirs s
          WHERE s.id = $2 AND EXISTS (
            SELECT 1 FROM memberships m
            WHERE m.shivir_id = s.id AND m.account_id = $1 AND m.role = 'organizer'
          )
          FOR NO KEY UPDATE OF s
        `, [accountId, shivirId]);
        const membership = scope.rowCount && (await client.query(`
          SELECT 1 FROM memberships
          WHERE account_id = $1 AND shivir_id = $2 AND role = 'organizer'
          FOR KEY SHARE
        `, [accountId, shivirId])).rowCount;

        if (!membership) {
          await client.query("ROLLBACK");
          return { status: "not_found" };
        }

        const { rows: [existing] } = await client.query<Child>(`
          SELECT id, shivir_id AS "shivirId", display_name AS "displayName"
          FROM children WHERE shivir_id = $1 AND registration_request_id = $2
        `, [shivirId, requestId]);
        if (existing) {
          await client.query("COMMIT");
          return { status: "replayed", child: existing };
        }

        const { rows: [child] } = await client.query<Child>(`
          INSERT INTO children (shivir_id, registration_request_id, display_name)
          SELECT $1::uuid, $2::uuid, $3::text
          WHERE $4::boolean OR NOT EXISTS (
            SELECT 1 FROM children
            WHERE shivir_id = $1
              AND lower(btrim(regexp_replace(display_name, '[[:space:]]+', ' ', 'g'))) = lower($3)
          )
          RETURNING id, shivir_id AS "shivirId", display_name AS "displayName"
        `, [shivirId, requestId, displayName, allowSameName]);
        if (child && parentPhone) await saveParentPhone(client, shivirId, child.id, parentPhone, accountId);
        await client.query("COMMIT");
        return child ? { status: "created", child } : { status: "same_name" };
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    },

    async getChild(accountId: string, shivirId: string, childId: string) {
      const { rows } = await database.query<Child>(`
        SELECT c.id, c.shivir_id AS "shivirId", c.display_name AS "displayName"
        FROM children c
        WHERE c.shivir_id = $2 AND c.id = $3
          AND (
            EXISTS (
              SELECT 1 FROM memberships m
              WHERE m.shivir_id = c.shivir_id AND m.account_id = $1 AND m.role = 'organizer'
            ) OR EXISTS (
              SELECT 1 FROM effective_parent_child_links l
              WHERE l.shivir_id = c.shivir_id AND l.child_id = c.id AND l.parent_account_id = $1
            )
          )
      `, [accountId, shivirId, childId]);
      return rows[0] ?? null;
    },

    async updateChildName(accountId: string, shivirId: string, childId: string, displayName: string) {
      const { rows } = await database.query<Child>(`
        WITH organizer AS MATERIALIZED (
          SELECT shivir_id
          FROM memberships
          WHERE shivir_id = $2 AND account_id = $1 AND role = 'organizer'
          FOR KEY SHARE
        )
        UPDATE children c
        SET display_name = $4
        FROM organizer
        WHERE c.shivir_id = organizer.shivir_id AND c.id = $3
        RETURNING c.id, c.shivir_id AS "shivirId", c.display_name AS "displayName"
      `, [accountId, shivirId, childId, displayName]);
      return rows[0] ?? null;
    },

    async updateParentPhone(accountId: string, shivirId: string, childId: string, phone: string | null) {
      const client = await database.connect();
      try {
        await client.query("BEGIN");
        const scope = await client.query(`
          SELECT 1 FROM memberships m
          JOIN children c ON c.shivir_id = m.shivir_id
          WHERE m.account_id = $1 AND m.role = 'organizer' AND c.shivir_id = $2 AND c.id = $3
          FOR KEY SHARE OF m FOR NO KEY UPDATE OF c
        `, [accountId, shivirId, childId]);
        if (scope.rowCount) await saveParentPhone(client, shivirId, childId, phone, accountId);
        await client.query("COMMIT");
        return Boolean(scope.rowCount);
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    },
  };
}

export type ChildAccess = ReturnType<typeof createChildAccess>;
