import { randomBytes } from "node:crypto";
import type { Pool, PoolClient } from "pg";
import { transaction } from "../transaction.js";

export type TapDraft = { nameEn: string; nameHi: string; position: number | null };
type Refusal = "not_found" | "exists" | "too_many" | "in_use";
type Setup = {
  groups: { id: string; name: string; children: number }[];
  tapTypes: (TapDraft & { code: string; own: boolean; hidden: boolean; used: boolean })[];
  absenceNotices: boolean;
  // Whom parents see on their child's page, with a button to call. Null until someone is chosen.
  contact: Contact | null;
};
export type Contact = { name: string; phone: string };

export const setupLimits = { groups: 20, tapTypes: 20 };

// The same people who may edit the Shivir's details.
const edits = `(EXISTS (SELECT 1 FROM platform_super_admins WHERE account_id = $1)
  OR EXISTS (SELECT 1 FROM memberships WHERE shivir_id = s.id AND account_id = $1 AND role = 'shivir_admin'))`;
const organizes = "EXISTS (SELECT 1 FROM memberships WHERE shivir_id = s.id AND account_id = $1 AND role = 'organizer')";
// Also true for an entry that was chosen once and then cleared, because the history still names it.
const used = `(EXISTS (SELECT 1 FROM tap_marks WHERE shivir_id = $1 AND status = t.code)
  OR EXISTS (SELECT 1 FROM tap_changes WHERE shivir_id = $1 AND t.code IN (status, previous_status)))`;

class Refused extends Error {
  constructor(readonly reason: Refusal) { super(reason); }
}
const codeOf = (error: unknown) => typeof error === "object" && error !== null && "code" in error ? error.code : undefined;

export function createShivirSetup(database: Pool) {
  // Changes to one Shivir happen one after another, so the limits always hold. An archived Shivir cannot be changed.
  async function change<T extends object>(accountId: string, shivirId: string, who: string, work: (client: PoolClient) => Promise<T | void>): Promise<T | { refused: Refusal } | null> {
    try {
      return await transaction(database, async (client) => {
        const { rowCount } = await client.query(
          `SELECT 1 FROM shivirs s WHERE s.id = $2 AND s.archived_at IS NULL AND ${who} FOR NO KEY UPDATE OF s`, [accountId, shivirId]);
        if (!rowCount) throw new Refused("not_found");
        return await work(client) ?? null;
      });
    } catch (error) {
      if (error instanceof Refused) return { refused: error.reason };
      if (codeOf(error) === "23505") return { refused: "exists" };
      if (codeOf(error) === "23503") return { refused: "in_use" };
      throw error;
    }
  }
  const found = (count: number | null) => { if (!count) throw new Refused("not_found"); };

  // A second "Upvas" beside the built-in one would only confuse people.
  async function checkName(client: PoolClient, name: string) {
    if ((await client.query("SELECT 1 FROM tap_types WHERE shivir_id IS NULL AND lower($1) IN (lower(name_en), lower(name_hinglish))", [name])).rowCount) throw new Refused("exists");
  }

  return {
    async read(accountId: string, shivirId: string): Promise<Setup | null> {
      const { rows: [shivir] } = await database.query<Pick<Setup, "absenceNotices" | "contact">>(`
        SELECT s.absence_notices_since IS NOT NULL AS "absenceNotices",
          CASE WHEN s.contact_phone IS NOT NULL THEN json_build_object('name', s.contact_name, 'phone', s.contact_phone) END AS contact FROM shivirs s WHERE s.id = $2 AND s.archived_at IS NULL AND ${edits}
      `, [accountId, shivirId]);
      if (!shivir) return null;
      const [{ rows: groups }, { rows: tapTypes }] = await Promise.all([
        database.query<Setup["groups"][number]>(`
          SELECT g.id, g.name, (SELECT count(*)::int FROM children c WHERE c.shivir_id = g.shivir_id AND c.group_id = g.id) AS children
          FROM child_groups g WHERE g.shivir_id = $1 ORDER BY lower(g.name), g.id
        `, [shivirId]),
        database.query<Setup["tapTypes"][number]>(`
          SELECT t.code, t.name_en AS "nameEn", t.name_hi AS "nameHi", t.position, t.shivir_id IS NOT NULL AS own, ${used} AS used,
            EXISTS (SELECT 1 FROM hidden_tap_types h WHERE h.shivir_id = $1 AND h.code = t.code) AS hidden
          FROM tap_types t WHERE t.shivir_id IS NULL OR t.shivir_id = $1
          ORDER BY t.shivir_id IS NOT NULL, t.position NULLS LAST, lower(t.name_en), t.code
        `, [shivirId]),
      ]);
      return { groups, tapTypes, ...shivir };
    },

    addGroup(accountId: string, shivirId: string, name: string) {
      return change(accountId, shivirId, edits, async (client) => {
        const { rows: [group] } = await client.query<{ id: string }>("INSERT INTO child_groups (shivir_id, name) VALUES ($1, $2) RETURNING id", [shivirId, name]);
        const { rows: [{ count }] } = await client.query<{ count: number }>("SELECT count(*)::int FROM child_groups WHERE shivir_id = $1", [shivirId]);
        if (count > setupLimits.groups) throw new Refused("too_many");
        return group;
      });
    },

    renameGroup(accountId: string, shivirId: string, groupId: string, name: string) {
      return change(accountId, shivirId, edits, async (client) => {
        found((await client.query("UPDATE child_groups SET name = $3 WHERE shivir_id = $1 AND id = $2", [shivirId, groupId, name])).rowCount);
      });
    },

    // The database empties the group first, so no child and no record goes with it.
    removeGroup(accountId: string, shivirId: string, groupId: string) {
      return change(accountId, shivirId, edits, async (client) => {
        found((await client.query("DELETE FROM child_groups WHERE shivir_id = $1 AND id = $2", [shivirId, groupId])).rowCount);
      });
    },

    // All of them or none. A null group takes the children out of theirs.
    assign(accountId: string, shivirId: string, groupId: string | null, childIds: string[]) {
      return change(accountId, shivirId, organizes, async (client) => {
        if (groupId) found((await client.query("SELECT 1 FROM child_groups WHERE shivir_id = $1 AND id = $2", [shivirId, groupId])).rowCount);
        const { rowCount } = await client.query("UPDATE children SET group_id = $3 WHERE shivir_id = $1 AND id = ANY($2::uuid[])", [shivirId, childIds, groupId]);
        if (rowCount !== new Set(childIds.map((id) => id.toLowerCase())).size) throw new Refused("not_found");
      });
    },

    addTapType(accountId: string, shivirId: string, { nameEn, nameHi, position }: TapDraft) {
      return change(accountId, shivirId, edits, async (client) => {
        await checkName(client, nameEn);
        const code = `own-${randomBytes(6).toString("hex")}`;
        await client.query("INSERT INTO tap_types (code, shivir_id, name_en, name_hi, position) VALUES ($1, $2, $3, $4, $5)", [code, shivirId, nameEn, nameHi, position]);
        const { rows: [{ count }] } = await client.query<{ count: number }>("SELECT count(*)::int FROM tap_types WHERE shivir_id = $1", [shivirId]);
        if (count > setupLimits.tapTypes) throw new Refused("too_many");
        return { code };
      });
    },

    // The name is fixed once an entry has a record, or old records would silently say something else. Its place can still change.
    editTapType(accountId: string, shivirId: string, code: string, { nameEn, nameHi, position }: TapDraft) {
      return change(accountId, shivirId, edits, async (client) => {
        const { rows: [saved] } = await client.query<{ nameEn: string; nameHi: string }>(
          `SELECT name_en AS "nameEn", name_hi AS "nameHi" FROM tap_types WHERE shivir_id = $1 AND code = $2 FOR UPDATE`, [shivirId, code]);
        if (!saved) throw new Refused("not_found");
        if (saved.nameEn !== nameEn || saved.nameHi !== nameHi) {
          await checkName(client, nameEn);
          if ((await client.query(`SELECT 1 FROM tap_types t WHERE t.code = $2 AND ${used}`, [shivirId, code])).rowCount) throw new Refused("in_use");
        }
        await client.query("UPDATE tap_types SET name_en = $2, name_hi = $3, position = $4 WHERE code = $1", [code, nameEn, nameHi, position]);
      });
    },

    // Hiding works for built-in entries too. Saved records keep showing the entry.
    hideTapType(accountId: string, shivirId: string, code: string, hidden: boolean) {
      return change(accountId, shivirId, edits, async (client) => {
        found((await client.query("SELECT 1 FROM tap_types WHERE code = $2 AND (shivir_id IS NULL OR shivir_id = $1)", [shivirId, code])).rowCount);
        await client.query(hidden ? "INSERT INTO hidden_tap_types (shivir_id, code) VALUES ($1, $2) ON CONFLICT DO NOTHING"
          : "DELETE FROM hidden_tap_types WHERE shivir_id = $1 AND code = $2", [shivirId, code]);
      });
    },

    // The records themselves refuse this when the entry was ever used.
    removeTapType(accountId: string, shivirId: string, code: string) {
      return change(accountId, shivirId, edits, async (client) => {
        found((await client.query("DELETE FROM tap_types WHERE shivir_id = $1 AND code = $2", [shivirId, code])).rowCount);
      });
    },

    setContact(accountId: string, shivirId: string, contact: Contact | null) {
      return change(accountId, shivirId, edits, async (client) => {
        await client.query("UPDATE shivirs SET contact_name = $2, contact_phone = $3 WHERE id = $1", [shivirId, contact?.name ?? null, contact?.phone ?? null]);
      });
    },

    setAbsenceNotices(accountId: string, shivirId: string, on: boolean) {
      return change(accountId, shivirId, edits, async (client) => {
        await client.query("UPDATE shivirs SET absence_notices_since = CASE WHEN $2 THEN COALESCE(absence_notices_since, now()) END WHERE id = $1", [shivirId, on]);
      });
    },
  };
}

export type ShivirSetup = ReturnType<typeof createShivirSetup>;
