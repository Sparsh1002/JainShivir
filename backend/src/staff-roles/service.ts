import type { Pool } from "pg";
import { isSuperAdmin, isSuperOrCentral, managesShivir, platformFlags, runsTheApp } from "../platform-access.js";
import { transaction } from "../transaction.js";

/** Shivir manager: a "shivir_admin" membership in one Shivir. */
export type ShivirStaffRole = "shivir_admin";
/** Roles for the whole app. */
export type PlatformRole = "central_admin" | "quiz_admin" | "library_admin";
export type PeopleRoleFilter = PlatformRole | ShivirStaffRole;
export type AssignableRole = ShivirStaffRole | PlatformRole;
export type RoleAction = "grant" | "revoke";
export type Target = { email: string } | { phone: string } | { accountId: string };
type Result = { kind: "saved"; changed: boolean } | { kind: "not_found" | "account_not_found" | "self_change" | "forbidden" };

export const platformRoles: PlatformRole[] = ["central_admin", "quiz_admin", "library_admin"];
export const peopleRoles: PeopleRoleFilter[] = [...platformRoles, "shivir_admin"];
// Super admin is shown and counted, and never given in the app. "normal" means no staff role at all.
export const userRoleFilters = ["all", "super", "central_admin", "shivir_admin", "quiz_admin", "library_admin", "normal"] as const;
export const userPageSizes = [12, 24, 48];
export type UsersQuery = { q: string; role: typeof userRoleFilters[number]; page: number; pageSize: number };

const platformTables: Record<PlatformRole, string> = {
  central_admin: "platform_central_admins",
  quiz_admin: "platform_quiz_admins",
  library_admin: "platform_library_admins",
};

// Who holds each staff role, where "a" is the account. Someone who manages any Shivir counts once as a Shivir manager.
const listed = (table: string) => `EXISTS (SELECT 1 FROM ${table} x WHERE x.account_id = a.id)`;
const holds = {
  super: listed("platform_super_admins"),
  central_admin: listed(platformTables.central_admin),
  shivir_admin: "EXISTS (SELECT 1 FROM memberships x WHERE x.account_id = a.id AND x.role = 'shivir_admin')",
  quiz_admin: listed(platformTables.quiz_admin),
  library_admin: listed(platformTables.library_admin),
} satisfies Record<"super" | PeopleRoleFilter, string>;
const normalUser = `NOT (${Object.values(holds).join(" OR ")})`;

// What a person types is searched as it is. "%" and "_" are not wildcards.
const containing = (text: string) => `%${text.replace(/[%_\\]/g, "\\$&")}%`;

function maskEmail(email: string) {
  const [name, domain] = email.split("@");
  return `${name.slice(0, name.length > 3 ? 2 : 1)}***@${domain}`;
}

function maskPhone(phone: string) {
  return phone.length < 6 ? "***" : `${phone.slice(0, 3)}***${phone.slice(-2)}`;
}

export function createStaffAccess(database: Pool) {
  async function findScope(accountId: string, shivirId: string) {
    const { rows: [scope] } = await database.query<{ archived: boolean; platform: boolean }>(`
      SELECT s.archived_at IS NOT NULL AS archived, ${runsTheApp("$1")} AS platform
      FROM shivirs s WHERE s.id = $2 AND ${managesShivir("$1", "s.id")}
    `, [accountId, shivirId]);
    return scope ?? null;
  }

  return {
    async canManage(accountId: string) {
      const flags = await platformFlags(database, accountId);
      return flags.superAdmin || flags.centralAdmin || flags.shivirAdmin;
    },

    async capabilities(accountId: string) {
      return platformFlags(database, accountId);
    },

    /** The Shivirs whose team this person may see. "roles" lists what they may give there: only super and central appoint managers. */
    async listScopes(accountId: string) {
      const { rows } = await database.query<{ id: string; name: string; archived: boolean; platform: boolean }>(`
        SELECT s.id, s.name, s.archived_at IS NOT NULL AS archived, ${runsTheApp("$1")} AS platform
        FROM shivirs s WHERE ${managesShivir("$1", "s.id")}
        ORDER BY archived, s.name, s.id
      `, [accountId]);
      return rows.map(({ id, name, archived, platform }) => ({
        id, name, archived,
        roles: platform ? ["shivir_admin" as const] : [] as ShivirStaffRole[],
      }));
    },

    /** One page of all accounts for the Users page, with a count for each role. Only super/central may read it. */
    async listUsers(actor: string, { q, role, page, pageSize }: UsersQuery) {
      if (!(await isSuperOrCentral(database, actor))) return null;
      const term = q.trim();
      // A phone number may be typed with spaces, dashes, or the 0 dialled before it. Saved numbers look like +919876543210.
      const digits = /^[+\d\s().-]+$/.test(term) ? term.replace(/\D/g, "").replace(/^0(?=\d{10}$)/, "") : "";
      const search = [term ? containing(term) : null, digits.length >= 4 ? containing(digits) : null];
      const roleClause = role === "all" ? "" : ` AND ${role === "normal" ? normalUser : holds[role]}`;
      const where = `($1::text IS NULL OR a.display_name ILIKE $1
        OR EXISTS (SELECT 1 FROM auth_email_identities e WHERE e.account_id = a.id AND e.verified_at IS NOT NULL AND e.email ILIKE $1)
        OR EXISTS (SELECT 1 FROM auth_phone_identities p WHERE p.account_id = a.id AND p.phone LIKE $2))${roleClause}`;

      const [{ rows: [counts] }, { rows: [{ total }] }] = await Promise.all([
        database.query<{ total: number; super: number; central: number; shivirAdmins: number; quizAdmins: number; libraryAdmins: number; normal: number }>(`
          SELECT count(*)::int AS total,
            count(*) FILTER (WHERE ${holds.super})::int AS super,
            count(*) FILTER (WHERE ${holds.central_admin})::int AS central,
            count(*) FILTER (WHERE ${holds.shivir_admin})::int AS "shivirAdmins",
            count(*) FILTER (WHERE ${holds.quiz_admin})::int AS "quizAdmins",
            count(*) FILTER (WHERE ${holds.library_admin})::int AS "libraryAdmins",
            count(*) FILTER (WHERE ${normalUser})::int AS normal
          FROM accounts a
        `),
        database.query<{ total: number }>(`SELECT count(*)::int AS total FROM accounts a WHERE ${where}`, search),
      ]);
      // A page past the end shows the last one, for example after the only person on it lost the role that is filtered.
      const current = Math.min(page, Math.max(1, Math.ceil(total / pageSize)));
      const { rows } = await database.query<{
        id: string; name: string; self: boolean; superAdmin: boolean; shivirs: { id: string; name: string; archived: boolean }[];
        avatar: string | null; email: string | null; phone: string | null;
      } & Record<PlatformRole, boolean>>(`
        SELECT a.id, a.display_name AS name, a.id = $3::uuid AS self, ${holds.super} AS "superAdmin",
          ${platformRoles.map((name) => `${holds[name]} AS ${name}`).join(", ")},
          (SELECT COALESCE(json_agg(json_build_object('id', s.id, 'name', s.name, 'archived', s.archived_at IS NOT NULL)
              ORDER BY s.archived_at IS NOT NULL, s.name, s.id), '[]'::json)
            FROM memberships m JOIN shivirs s ON s.id = m.shivir_id WHERE m.account_id = a.id AND m.role = 'shivir_admin') AS shivirs,
          -- The drawn avatar only. A photo is never sent to other people.
          (SELECT f.avatar FROM account_profiles f WHERE f.account_id = a.id) AS avatar,
          (SELECT min(e.email) FROM auth_email_identities e WHERE e.account_id = a.id AND e.verified_at IS NOT NULL) AS email,
          (SELECT min(p.phone) FROM auth_phone_identities p WHERE p.account_id = a.id) AS phone
        FROM accounts a
        WHERE ${where}
        ORDER BY a.display_name, a.id
        LIMIT $4 OFFSET $5
      `, [...search, actor, pageSize, (current - 1) * pageSize]);
      return {
        users: rows.map(({ id, name, self, superAdmin, shivirs, avatar, email, phone, ...held }) => ({
          id, name, self, superAdmin, shivirs, avatar,
          roles: platformRoles.filter((role) => held[role]),
          email: email && maskEmail(email),
          phone: phone && maskPhone(phone),
        })),
        total, page: current, pageSize, counts,
      };
    },

    /** Fast search for choosing one person. Exact email/phone first; name only for super/central. */
    async searchPeople(actor: string, query: string, role?: PeopleRoleFilter) {
      if (!(await isSuperOrCentral(database, actor))) return null;
      const q = query.trim();
      if (q.length < 3) return [];
      const email = q.includes("@") ? q.toLowerCase() : null;
      const digits = q.replace(/\D/g, "");
      const phone = digits.length >= 10 ? (digits.startsWith("91") && digits.length === 12 ? `+${digits}` : digits.length === 10 ? `+91${digits}` : `+${digits}`) : null;

      const { rows } = await database.query<{
        id: string; name: string; email: string | null; phone: string | null; self: boolean; superAdmin: boolean;
        central: boolean; quiz: boolean; library: boolean; shivirs: { id: string; name: string }[];
      }>(`
        SELECT a.id, a.display_name AS name, a.id = $4::uuid AS self,
          EXISTS (SELECT 1 FROM platform_super_admins WHERE account_id = a.id) AS "superAdmin",
          EXISTS (SELECT 1 FROM platform_central_admins WHERE account_id = a.id) AS central,
          EXISTS (SELECT 1 FROM platform_quiz_admins WHERE account_id = a.id) AS quiz,
          EXISTS (SELECT 1 FROM platform_library_admins WHERE account_id = a.id) AS library,
          (SELECT COALESCE(json_agg(json_build_object('id', s.id, 'name', s.name) ORDER BY s.name, s.id), '[]'::json)
            FROM memberships m JOIN shivirs s ON s.id = m.shivir_id WHERE m.account_id = a.id AND m.role = 'shivir_admin') AS shivirs,
          (SELECT min(e.email) FROM auth_email_identities e WHERE e.account_id = a.id AND e.verified_at IS NOT NULL) AS email,
          (SELECT min(p.phone) FROM auth_phone_identities p WHERE p.account_id = a.id) AS phone
        FROM accounts a
        WHERE (($2::text IS NOT NULL AND EXISTS (
            SELECT 1 FROM auth_email_identities e WHERE e.account_id = a.id AND e.verified_at IS NOT NULL AND e.email = $2))
          OR ($3::text IS NOT NULL AND EXISTS (
            SELECT 1 FROM auth_phone_identities p WHERE p.account_id = a.id AND p.phone = $3))
          OR ($2::text IS NULL AND $3::text IS NULL AND a.display_name ILIKE $1))${role ? ` AND ${holds[role]}` : ""}
        ORDER BY a.display_name, a.id
        LIMIT 20
      `, [containing(q), email, phone, actor]);
      return rows.map(({ email: mail, phone: mobile, central, quiz, library, ...person }) => ({
        ...person,
        roles: platformRoles.filter((role) => ({ central_admin: central, quiz_admin: quiz, library_admin: library })[role]),
        email: mail ? maskEmail(mail) : null,
        phone: mobile ? maskPhone(mobile) : null,
      }));
    },

    async team(accountId: string, shivirId: string) {
      const scope = await findScope(accountId, shivirId);
      if (!scope) return null;
      const { rows: people } = await database.query<{ id: string; name: string; email: string | null; roles: ShivirStaffRole[]; superAdmin: boolean }>(`
        SELECT a.id, a.display_name AS name, array_agg(m.role ORDER BY m.role) AS roles,
          (SELECT min(e.email) FROM auth_email_identities e WHERE e.account_id = a.id AND e.verified_at IS NOT NULL) AS email,
          EXISTS (SELECT 1 FROM platform_super_admins s WHERE s.account_id = a.id) AS "superAdmin"
        FROM memberships m JOIN accounts a ON a.id = m.account_id
        WHERE m.shivir_id = $1 AND m.role = 'shivir_admin' GROUP BY a.id ORDER BY a.display_name, a.id LIMIT 200
      `, [shivirId]);
      const { rows: [totals] } = await database.query<{ children: number; present: number; documents: number }>(`
        SELECT (SELECT count(*)::int FROM children WHERE shivir_id = $1) AS children,
          (SELECT count(*)::int FROM attendance_marks WHERE shivir_id = $1 AND status = 'present'
            AND event_date = (now() AT TIME ZONE 'Asia/Kolkata')::date) AS present,
          (SELECT count(*)::int FROM library_documents WHERE shivir_id = $1 AND published_at IS NULL) AS documents
      `, [shivirId]);
      const { rows: changes } = await database.query<{ person: string | null; by: string | null; role: string; action: RoleAction; at: Date }>(`
        SELECT t.display_name AS person, b.display_name AS by, c.role, c.action, c.changed_at AS at
        FROM staff_role_changes c LEFT JOIN accounts t ON t.id = c.assigned_to LEFT JOIN accounts b ON b.id = c.changed_by
        WHERE c.shivir_id = $1 ORDER BY c.changed_at DESC, c.id DESC LIMIT 10
      `, [shivirId]);
      return {
        totals, changes,
        people: people.map(({ email, superAdmin, ...person }) => {
          const self = person.id === accountId;
          return { ...person, email: email && maskEmail(email), self, removable: scope.platform && !self && !superAdmin ? person.roles : [] };
        }),
      };
    },

    /** Add or remove a Shivir manager. Only super admins and Central managers may. */
    change(actor: string, shivirId: string, target: Target, role: ShivirStaffRole, action: RoleAction): Promise<Result> {
      return transaction(database, async (client): Promise<Result> => {
        if (role !== "shivir_admin" || !await isSuperOrCentral(client, actor)
          || !(await client.query("SELECT id FROM shivirs WHERE id = $1 FOR KEY SHARE", [shivirId])).rowCount) {
          return { kind: "not_found" };
        }

        const { rows: [found] } = "email" in target
          ? await client.query<{ id: string }>("SELECT account_id AS id FROM auth_email_identities WHERE email = $1 AND verified_at IS NOT NULL FOR SHARE", [target.email])
          : "phone" in target
            ? await client.query<{ id: string }>("SELECT account_id AS id FROM auth_phone_identities WHERE phone = $1 FOR SHARE", [target.phone])
            // By id: anyone may be appointed, and only someone on the team may be removed.
            : action === "grant"
              ? await client.query<{ id: string }>("SELECT id FROM accounts WHERE id = $1 FOR SHARE", [target.accountId])
              : await client.query<{ id: string }>("SELECT account_id AS id FROM memberships WHERE account_id = $1 AND shivir_id = $2 AND role = $3", [target.accountId, shivirId, role]);
        if (!found) return { kind: "account_not_found" };
        if (found.id === actor) return { kind: "self_change" };
        if (await isSuperAdmin(client, found.id)) return { kind: "forbidden" };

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

    /** Give or take a role for the whole app. Only super appoints Central managers; super and central give quiz and library admin. */
    changePlatform(actor: string, target: Target, role: PlatformRole, action: RoleAction): Promise<Result> {
      return transaction(database, async (client): Promise<Result> => {
        if (!platformRoles.includes(role)) return { kind: "forbidden" };
        if (!await (role === "central_admin" ? isSuperAdmin : isSuperOrCentral)(client, actor)) return { kind: "forbidden" };

        const { rows: [found] } = "email" in target
          ? await client.query<{ id: string }>("SELECT account_id AS id FROM auth_email_identities WHERE email = $1 AND verified_at IS NOT NULL FOR SHARE", [target.email])
          : "phone" in target
            ? await client.query<{ id: string }>("SELECT account_id AS id FROM auth_phone_identities WHERE phone = $1 FOR SHARE", [target.phone])
            : await client.query<{ id: string }>("SELECT id FROM accounts WHERE id = $1 FOR SHARE", [target.accountId]);
        if (!found) return { kind: "account_not_found" };
        if (found.id === actor) return { kind: "self_change" };
        if (await isSuperAdmin(client, found.id)) return { kind: "forbidden" };

        const table = platformTables[role];
        const { rowCount } = await client.query(action === "grant"
          ? `INSERT INTO ${table} (account_id) VALUES ($1) ON CONFLICT (account_id) DO NOTHING`
          : `DELETE FROM ${table} WHERE account_id = $1`, [found.id]);
        if (rowCount) await client.query(
          "INSERT INTO platform_role_changes (assigned_to, changed_by, role, action) VALUES ($1, $2, $3, $4)",
          [found.id, actor, role, action]);
        return { kind: "saved", changed: Boolean(rowCount) };
      });
    },
  };
}

export type StaffAccess = ReturnType<typeof createStaffAccess>;
/** @deprecated use ShivirStaffRole — kept for older route imports during rollout */
export type StaffRole = ShivirStaffRole;
