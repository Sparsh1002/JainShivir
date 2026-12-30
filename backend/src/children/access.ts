import type { Pool, PoolClient } from "pg";
import { endOldLinks } from "../parent-links/old-links.js";
import { saveParentPhone } from "../parent-links/phone-access.js";
import { transaction } from "../transaction.js";
import { groupList, inGroup, type Group } from "./params.js";

type Role = "organizer" | "parent" | "shivir_admin" | "quiz_admin" | "live_host";
type ShivirAccess = { id: string; slug: string; name: string; archived: boolean; place: string | null; startsOn: string | null; endsOn: string | null; roles: Role[] };
type Child = { id: string; shivirId: string; displayName: string };
type RegisteredChild = Child & {
  groupId: string | null; parentPhone: string | null;
  // Someone with this number, verified, has an account.
  parentSignedIn: boolean;
  // Parents who were linked by a code before numbers were used.
  oldParents: string[];
  // A parent said "this is not my child", and nobody has looked at the number since.
  refused: boolean;
};
type Registration = {
  displayName: string;
  requestId: string;
  allowSameName: boolean;
  parentPhone: string;
  birthDate: string | null;
};
// "already_registered" carries the child who is there, for staff of the same Shivir only.
type Saved = { status: "saved"; child: Child } | { status: "already_registered"; child: Child } | { status: "not_found" };
type RegistrationResult = { status: "created" | "replayed" | "already_registered"; child: Child } | { status: "not_found" | "same_name" };

const pageSize = 30;
const childFields = `c.id, c.shivir_id AS "shivirId", c.display_name AS "displayName"`;
// The same rule as in the database, where a unique index holds it: see child_parent_phone_once_idx.
const nameKey = (name: string) => `lower(btrim(regexp_replace(normalize(${name}, NFC), '[[:space:]]+', ' ', 'g')))`;
const isDuplicate = (error: unknown) => typeof error === "object" && error !== null && "constraint" in error && error.constraint === "child_parent_phone_once_idx";
const refusedOpen = "EXISTS (SELECT 1 FROM refused_child_links r WHERE r.shivir_id = c.shivir_id AND r.child_id = c.id AND r.checked_at IS NULL)";

// The child who already has this name and number. A birth date that differs means another child of the same name.
async function findTwin(client: Pick<PoolClient, "query">, shivirId: string, name: string, phone: string, birthDate: string | null, except: string | null = null) {
  const { rows } = await client.query<Child>(`
    SELECT ${childFields} FROM child_parent_phone_access p JOIN children c ON c.shivir_id = p.shivir_id AND c.id = p.child_id
    WHERE p.phone = $1 AND p.shivir_id = $2 AND p.name_key = ${nameKey("$3::text")}
      AND ($4::date IS NULL OR p.birth_date = $4) AND ($5::uuid IS NULL OR c.id <> $5)
    ORDER BY c.created_at, c.id LIMIT 1
  `, [phone, shivirId, name, birthDate, except]);
  return rows[0] ?? null;
}

// Registering, renaming and changing a number happen one after another within a Shivir, so two people cannot add the same child at once.
async function organizes(client: PoolClient, accountId: string, shivirId: string) {
  const { rowCount } = await client.query(`
    SELECT s.id FROM shivirs s
    WHERE s.id = $2 AND EXISTS (SELECT 1 FROM active_memberships m WHERE m.shivir_id = s.id AND m.account_id = $1 AND m.role = 'organizer')
    FOR NO KEY UPDATE OF s
  `, [accountId, shivirId]);
  return Boolean(rowCount && (await client.query(`
    SELECT 1 FROM active_memberships WHERE account_id = $1 AND shivir_id = $2 AND role = 'organizer' FOR KEY SHARE
  `, [accountId, shivirId])).rowCount);
}

type Locked = Child & { phone: string | null; birthDate: string | null };
async function lockChild(client: PoolClient, shivirId: string, childId: string) {
  const { rows } = await client.query<Locked>(`
    SELECT ${childFields}, c.birth_date::text AS "birthDate",
      (SELECT phone FROM child_parent_phone_access p WHERE p.shivir_id = c.shivir_id AND p.child_id = c.id) AS phone
    FROM children c WHERE c.shivir_id = $1 AND c.id = $2 FOR NO KEY UPDATE OF c
  `, [shivirId, childId]);
  return rows[0] ?? null;
}

export function createChildAccess(database: Pool) {
  return {
    async listShivirs(accountId: string) {
      const { rows } = await database.query<ShivirAccess>(`
        WITH my_roles AS (
          SELECT shivir_id, role FROM memberships WHERE account_id = $1
          UNION
          SELECT shivir_id, 'parent' FROM effective_parent_child_links WHERE parent_account_id = $1
        )
        SELECT s.id, s.slug, s.name, s.archived_at IS NOT NULL AS archived, s.place,
          s.starts_on::text AS "startsOn", s.ends_on::text AS "endsOn", array_agg(m.role ORDER BY m.role) AS roles
        FROM my_roles m
        JOIN shivirs s ON s.id = m.shivir_id
        GROUP BY s.id
        ORDER BY s.name, s.id
      `, [accountId]);
      return rows;
    },

    // "toCheck" counts the children whose number is missing or was refused. "check" lists only them.
    async listRegistrations(accountId: string, shivirId: string, search: string, offset: number, group: string | null = null, check = false) {
      const { rows } = await database.query<{ children: RegisteredChild[]; groups: Group[]; toCheck: number }>(`
        SELECT COALESCE(json_agg(result ORDER BY result."displayName", result.id)
            FILTER (WHERE result.id IS NOT NULL), '[]'::json) AS children, ${groupList("m.shivir_id")} AS groups,
          (SELECT count(*)::int FROM children c WHERE c.shivir_id = m.shivir_id AND (${refusedOpen}
            OR NOT EXISTS (SELECT 1 FROM child_parent_phone_access p WHERE p.shivir_id = c.shivir_id AND p.child_id = c.id))) AS "toCheck"
        FROM memberships m
        LEFT JOIN LATERAL (
          SELECT ${childFields}, p.phone AS "parentPhone", c.group_id AS "groupId",
            EXISTS (SELECT 1 FROM auth_phone_identities i WHERE i.phone = p.phone) AS "parentSignedIn",
            ARRAY(SELECT a.display_name FROM parent_child_links l JOIN accounts a ON a.id = l.parent_account_id
              WHERE l.shivir_id = c.shivir_id AND l.child_id = c.id ORDER BY a.display_name) AS "oldParents",
            ${refusedOpen} AS refused
          FROM children c
          LEFT JOIN child_parent_phone_access p ON p.shivir_id = c.shivir_id AND p.child_id = c.id
          WHERE c.shivir_id = m.shivir_id
            AND strpos(lower(c.display_name), lower($3)) > 0 AND ${inGroup("$6")}
            AND (NOT $7::boolean OR p.phone IS NULL OR ${refusedOpen})
          ORDER BY c.display_name, c.id
          LIMIT $4 OFFSET $5
        ) result ON true
        WHERE m.account_id = $1 AND m.shivir_id = $2 AND m.role = 'organizer'
        GROUP BY m.shivir_id
      `, [accountId, shivirId, search, pageSize + 1, offset, group, check]);
      if (!rows[0]) return null;
      const { children, groups, toCheck } = rows[0];
      return {
        groups, toCheck,
        children: children.slice(0, pageSize),
        nextOffset: children.length > pageSize ? offset + pageSize : null,
      };
    },

    async registerChild(
      accountId: string,
      shivirId: string,
      { displayName, requestId, allowSameName, parentPhone, birthDate }: Registration,
    ): Promise<RegistrationResult> {
      try {
        return await transaction<RegistrationResult>(database, async (client) => {
          if (!await organizes(client, accountId, shivirId)) return { status: "not_found" };

          const { rows: [existing] } = await client.query<Child>(
            `SELECT ${childFields} FROM children c WHERE c.shivir_id = $1 AND c.registration_request_id = $2`, [shivirId, requestId]);
          if (existing) return { status: "replayed", child: existing };

          const twin = await findTwin(client, shivirId, displayName, parentPhone, birthDate);
          if (twin) return { status: "already_registered", child: twin };

          // A birth date is given only after the question about the same name, so it answers this one too.
          const { rows: [child] } = await client.query<Child>(`
            INSERT INTO children AS c (shivir_id, registration_request_id, display_name, birth_date)
            SELECT $1::uuid, $2::uuid, $3::text, $5::date
            WHERE $4::boolean OR $5::date IS NOT NULL OR NOT EXISTS (
              SELECT 1 FROM children WHERE shivir_id = $1 AND ${nameKey("display_name")} = ${nameKey("$3::text")}
            )
            RETURNING ${childFields}
          `, [shivirId, requestId, displayName, allowSameName, birthDate]);
          if (!child) return { status: "same_name" };
          await saveParentPhone(client, shivirId, child.id, parentPhone, accountId);
          return { status: "created", child };
        });
      } catch (error) {
        const twin = isDuplicate(error) && await findTwin(database, shivirId, displayName, parentPhone, birthDate);
        if (twin) return { status: "already_registered", child: twin };
        throw error;
      }
    },

    async getChild(accountId: string, shivirId: string, childId: string) {
      const { rows } = await database.query<Child>(`
        SELECT ${childFields}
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

    updateChildName(accountId: string, shivirId: string, childId: string, displayName: string) {
      return transaction<Saved>(database, async (client) => {
        const child = await organizes(client, accountId, shivirId) ? await lockChild(client, shivirId, childId) : null;
        if (!child) return { status: "not_found" };
        const twin = child.phone && await findTwin(client, shivirId, displayName, child.phone, child.birthDate, childId);
        if (twin) return { status: "already_registered", child: twin };
        const { rows: [saved] } = await client.query<Child>(
          `UPDATE children c SET display_name = $3 WHERE c.shivir_id = $1 AND c.id = $2 RETURNING ${childFields}`, [shivirId, childId, displayName]);
        return { status: "saved", child: saved };
      });
    },

    updateParentPhone(accountId: string, shivirId: string, childId: string, phone: string | null) {
      return transaction<Saved>(database, async (client) => {
        const child = await organizes(client, accountId, shivirId) ? await lockChild(client, shivirId, childId) : null;
        if (!child) return { status: "not_found" };
        const twin = phone && phone !== child.phone && await findTwin(client, shivirId, child.displayName, phone, child.birthDate, childId);
        if (twin) return { status: "already_registered", child: twin };
        await saveParentPhone(client, shivirId, childId, phone, accountId);
        return { status: "saved", child };
      });
    },

    // Ends what an old invitation code still opens. A parent with the saved number keeps access through the number.
    removeOldLinks(accountId: string, shivirId: string, childId: string) {
      return transaction(database, async (client) => {
        if (!await organizes(client, accountId, shivirId) || !await lockChild(client, shivirId, childId)) return false;
        const parents = await endOldLinks(client, shivirId, childId);
        await client.query(`
          INSERT INTO audit_events (account_id, shivir_id, action, subject_id)
          SELECT gone.id, $1, 'child_unlink', $2 FROM unnest($3::uuid[]) gone(id)
          WHERE NOT EXISTS (SELECT 1 FROM effective_parent_child_links l WHERE l.shivir_id = $1 AND l.child_id = $2 AND l.parent_account_id = gone.id)
        `, [shivirId, childId, parents]);
        return true;
      });
    },
  };
}

export type ChildAccess = ReturnType<typeof createChildAccess>;
