import type { Pool, PoolClient } from "pg";
import { holdShivirManager, managesShivir, runsTheApp } from "../platform-access.js";
import { endOldLinks } from "../parent-links/old-links.js";
import { saveParentPhone } from "../parent-links/phone-access.js";
import { transaction } from "../transaction.js";
import { detailNames, type ChildDetails } from "./details.js";
import { groupList, inGroup, type Group } from "./params.js";

type Role = "parent" | "shivir_admin";
type ShivirAccess = { id: string; slug: string; name: string; archived: boolean; place: string | null; city: string | null; startsOn: string | null; endsOn: string | null; roles: Role[] };
type Child = { id: string; shivirId: string; displayName: string };
type DetailedChild = Child & ChildDetails & { photo: string | null };
type RegisteredChild = DetailedChild & {
  groupId: string | null; parentPhone: string | null;
  // Someone with this number, verified, has an account.
  parentSignedIn: boolean;
  // Parents who were linked by a code before numbers were used.
  oldParents: string[];
  // A parent said "this is not my child", and nobody has looked at the number since.
  refused: boolean;
};
type Registration = Partial<ChildDetails> & {
  displayName: string;
  requestId: string;
  allowSameName: boolean;
  parentPhone: string;
};
// "already_registered" carries the child who is there, for staff of the same Shivir only.
type Saved = { status: "saved"; child: Child } | { status: "already_registered"; child: Child } | { status: "not_found" };
type RegistrationResult = { status: "created" | "replayed" | "already_registered"; child: Child } | { status: "not_found" | "same_name" };

const pageSize = 30;
const childFields = `c.id, c.shivir_id AS "shivirId", c.display_name AS "displayName"`;
const detailFields = `${childFields}, c.guardian_name AS "guardianName", c.gender, c.birth_date::text AS "birthDate",
  c.school_class AS "schoolClass", c.state_code AS state, c.city,
  (SELECT version FROM child_photos f WHERE f.shivir_id = c.shivir_id AND f.child_id = c.id) AS photo`;
// Everyone who may open a child: whoever manages the Shivir, and the child's own parents.
const mayOpen = `(${managesShivir("$1", "c.shivir_id")} OR EXISTS (
    SELECT 1 FROM effective_parent_child_links l WHERE l.shivir_id = c.shivir_id AND l.child_id = c.id AND l.parent_account_id = $1
  ))`;
// The same rule as in the database, where a unique index holds it: see child_parent_phone_once_idx.
const nameKey = (name: string) => `lower(btrim(regexp_replace(normalize(${name}, NFC), '[[:space:]]+', ' ', 'g')))`;
const isDuplicate = (error: unknown) => typeof error === "object" && error !== null && "constraint" in error && error.constraint === "child_parent_phone_once_idx";
const refusedOpen = "EXISTS (SELECT 1 FROM refused_child_links r WHERE r.shivir_id = c.shivir_id AND r.child_id = c.id AND r.checked_at IS NULL)";

// The child who already has this name and number. A birth date that differs means another child of the same name.
// When the other child has no birth date, only a person can tell, so "otherChild" is their answer.
async function findTwin(client: Pick<PoolClient, "query">, shivirId: string, name: string, phone: string, birthDate: string | null, otherChild: boolean, except: string | null = null) {
  const { rows } = await client.query<Child>(`
    SELECT ${childFields} FROM child_parent_phone_access p JOIN children c ON c.shivir_id = p.shivir_id AND c.id = p.child_id
    WHERE p.phone = $1 AND p.shivir_id = $2 AND p.name_key = ${nameKey("$3::text")}
      AND ($4::date IS NULL OR p.birth_date = $4 OR (p.birth_date IS NULL AND NOT $6::boolean)) AND ($5::uuid IS NULL OR c.id <> $5)
    ORDER BY p.birth_date IS NOT DISTINCT FROM $4 DESC, c.created_at, c.id LIMIT 1
  `, [phone, shivirId, name, birthDate, except, otherChild]);
  return rows[0] ?? null;
}

// Registering, renaming and changing a number happen one after another within a Shivir, so two people cannot add the same child at once.
async function organizes(client: PoolClient, accountId: string, shivirId: string) {
  const { rowCount } = await client.query(`
    SELECT s.id FROM shivirs s
    WHERE s.id = $2 AND s.archived_at IS NULL AND ${managesShivir("$1", "s.id")}
    FOR NO KEY UPDATE OF s
  `, [accountId, shivirId]);
  // Read again now that the lock is held, because the role may have gone while waiting for it.
  return Boolean(rowCount) && holdShivirManager(client, accountId, shivirId);
}

// A parent may change their own child until the Shivir is archived. The same lock as above, and the link is read again once it is held.
async function isParent(client: PoolClient, accountId: string, shivirId: string, childId: string) {
  const link = "SELECT 1 FROM effective_parent_child_links l WHERE l.shivir_id = $2 AND l.child_id = $3 AND l.parent_account_id = $1";
  const { rowCount } = await client.query(
    `SELECT s.id FROM shivirs s WHERE s.id = $2 AND s.archived_at IS NULL AND EXISTS (${link}) FOR NO KEY UPDATE OF s`, [accountId, shivirId, childId]);
  return Boolean(rowCount && (await client.query(link, [accountId, shivirId, childId])).rowCount);
}

type Changes = Record<string, { old: string | null; new: string | null }>;
async function saveChanges(client: PoolClient, as: "staff" | "parent", accountId: string, shivirId: string, childId: string, changes: Changes) {
  await client.query("INSERT INTO child_changes (shivir_id, child_id, changed_by, changed_as, changes) VALUES ($1, $2, $3, $4, $5)",
    [shivirId, childId, accountId, as, JSON.stringify(changes)]);
}

type Locked = DetailedChild & { phone: string | null };
async function lockChild(client: PoolClient, shivirId: string, childId: string) {
  const { rows } = await client.query<Locked>(`
    SELECT ${detailFields},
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
          UNION
          -- Super admins and Central managers manage every Shivir, so the app shows them its tools.
          SELECT id, 'shivir_admin' FROM shivirs WHERE ${runsTheApp("$1")}
        )
        SELECT s.id, s.slug, s.name, s.archived_at IS NOT NULL AS archived, s.place, s.city,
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
        FROM (SELECT s.id AS shivir_id FROM shivirs s WHERE s.id = $2 AND ${managesShivir("$1", "s.id")}) m
        LEFT JOIN LATERAL (
          SELECT ${detailFields}, p.phone AS "parentPhone", c.group_id AS "groupId",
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
      { displayName, requestId, allowSameName, parentPhone, birthDate = null, guardianName, gender, schoolClass, state, city }: Registration,
    ): Promise<RegistrationResult> {
      try {
        return await transaction<RegistrationResult>(database, async (client) => {
          if (!await organizes(client, accountId, shivirId)) return { status: "not_found" };

          const { rows: [existing] } = await client.query<Child>(
            `SELECT ${childFields} FROM children c WHERE c.shivir_id = $1 AND c.registration_request_id = $2`, [shivirId, requestId]);
          if (existing) return { status: "replayed", child: existing };

          const twin = await findTwin(client, shivirId, displayName, parentPhone, birthDate, allowSameName);
          if (twin) return { status: "already_registered", child: twin };

          const { rows: [child] } = await client.query<Child>(`
            INSERT INTO children AS c (shivir_id, registration_request_id, display_name, birth_date, guardian_name, gender, school_class, state_code, city)
            SELECT $1::uuid, $2::uuid, $3::text, $5::date, $6::text, $7::text, $8::text, $9::text, $10::text
            WHERE $4::boolean OR NOT EXISTS (
              SELECT 1 FROM children WHERE shivir_id = $1 AND ${nameKey("display_name")} = ${nameKey("$3::text")}
            )
            RETURNING ${childFields}
          `, [shivirId, requestId, displayName, allowSameName, birthDate, guardianName, gender, schoolClass, state, city]);
          if (!child) return { status: "same_name" };
          await saveParentPhone(client, shivirId, child.id, parentPhone, accountId);
          return { status: "created", child };
        });
      } catch (error) {
        const twin = isDuplicate(error) && await findTwin(database, shivirId, displayName, parentPhone, birthDate, allowSameName);
        if (twin) return { status: "already_registered", child: twin };
        throw error;
      }
    },

    async getChild(accountId: string, shivirId: string, childId: string) {
      const { rows } = await database.query<Child>(`
        SELECT ${childFields}
        FROM children c
        WHERE c.shivir_id = $2 AND c.id = $3 AND ${mayOpen}
      `, [accountId, shivirId, childId]);
      return rows[0] ?? null;
    },

    // For the child's own parent only. Staff get the same from the roster.
    async childDetails(accountId: string, shivirId: string, childId: string) {
      const { rows } = await database.query<DetailedChild>(`
        SELECT ${detailFields} FROM effective_parent_child_links l JOIN children c ON c.shivir_id = l.shivir_id AND c.id = l.child_id
        WHERE l.parent_account_id = $1 AND l.shivir_id = $2 AND l.child_id = $3
      `, [accountId, shivirId, childId]);
      return rows[0] ?? null;
    },

    // Only the details are written here. The guardian's number has its own way, for staff only.
    updateChild(as: "staff" | "parent", accountId: string, shivirId: string, childId: string, details: Partial<ChildDetails>) {
      return transaction<Saved>(database, async (client) => {
        const allowed = as === "staff" ? await organizes(client, accountId, shivirId) : await isParent(client, accountId, shivirId, childId);
        const child = allowed ? await lockChild(client, shivirId, childId) : null;
        if (!child) return { status: "not_found" };
        const next = { ...child, ...details };
        const changed = detailNames.filter((name) => next[name] !== child[name]);
        const twin = child.phone && (changed.includes("displayName") || changed.includes("birthDate"))
          && await findTwin(client, shivirId, next.displayName, child.phone, next.birthDate, true, childId);
        if (twin) return { status: "already_registered", child: twin };
        const { rows: [saved] } = await client.query<Child>(`
          UPDATE children c SET display_name = $3, guardian_name = $4, gender = $5, birth_date = $6, school_class = $7, state_code = $8, city = $9
          WHERE c.shivir_id = $1 AND c.id = $2 RETURNING ${childFields}
        `, [shivirId, childId, ...detailNames.map((name) => next[name])]);
        if (changed.length) {
          await saveChanges(client, as, accountId, shivirId, childId, Object.fromEntries(changed.map((name) => [name, { old: child[name], new: next[name] }])));
        }
        return { status: "saved", child: saved };
      });
    },

    async photo(accountId: string, shivirId: string, childId: string) {
      const { rows } = await database.query<{ content: Buffer }>(`
        SELECT f.content FROM child_photos f JOIN children c ON c.shivir_id = f.shivir_id AND c.id = f.child_id
        WHERE c.shivir_id = $2 AND c.id = $3 AND ${mayOpen}
      `, [accountId, shivirId, childId]);
      return rows[0]?.content ?? null;
    },

    // For staff and for the child's own parent. null removes the photo.
    savePhoto(accountId: string, shivirId: string, childId: string, content: Buffer | null) {
      return transaction(database, async (client) => {
        const as = await organizes(client, accountId, shivirId) ? "staff" : await isParent(client, accountId, shivirId, childId) ? "parent" : null;
        const child = as && await lockChild(client, shivirId, childId);
        if (!child) return null;
        const { rows } = content ? await client.query<{ version: string }>(`
          INSERT INTO child_photos (shivir_id, child_id, content) VALUES ($1, $2, $3)
          ON CONFLICT (shivir_id, child_id) DO UPDATE SET content = excluded.content, version = gen_random_uuid(), updated_at = now()
          RETURNING version
        `, [shivirId, childId, content]) : await client.query("DELETE FROM child_photos WHERE shivir_id = $1 AND child_id = $2", [shivirId, childId]);
        const photo = rows[0]?.version ?? null;
        if (photo !== child.photo) await saveChanges(client, as, accountId, shivirId, childId, { photo: { old: child.photo, new: photo } });
        return { photo };
      });
    },

    updateParentPhone(accountId: string, shivirId: string, childId: string, phone: string | null) {
      return transaction<Saved>(database, async (client) => {
        const child = await organizes(client, accountId, shivirId) ? await lockChild(client, shivirId, childId) : null;
        if (!child) return { status: "not_found" };
        const twin = phone && phone !== child.phone && await findTwin(client, shivirId, child.displayName, phone, child.birthDate, true, childId);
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
