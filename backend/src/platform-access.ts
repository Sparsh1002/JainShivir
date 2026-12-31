import type { Pool, PoolClient } from "pg";

type Queryable = Pick<Pool | PoolClient, "query">;

// Who may do what, from the top:
// Super admin: everything. Only a super admin makes Central managers and reads the activity log and feedback.
//   Nobody changes a super admin in the app.
// Central manager: everything else a super admin can.
// Shivir manager (a "shivir_admin" membership): everything inside their own Shivirs, and nothing about who manages them.
// Quiz admin and library admin: quizzes and the library, for the whole app.

// SQL: this account runs the whole app. "account" is a parameter such as "$1".
export const runsTheApp = (account: string) => `(EXISTS (SELECT 1 FROM platform_super_admins p WHERE p.account_id = ${account})
  OR EXISTS (SELECT 1 FROM platform_central_admins p WHERE p.account_id = ${account}))`;

// SQL: this account manages this Shivir. "shivir" is a parameter or a column with its table, such as "s.id".
export const managesShivir = (account: string, shivir: string) => `(${runsTheApp(account)}
  OR EXISTS (SELECT 1 FROM memberships sm WHERE sm.account_id = ${account} AND sm.shivir_id = ${shivir} AND sm.role = 'shivir_admin'))`;

/** Platform super admin — master control. */
export async function isSuperAdmin(db: Queryable, accountId: string) {
  return Boolean((await db.query("SELECT 1 FROM platform_super_admins WHERE account_id = $1", [accountId])).rowCount);
}

/** Central manager — one level below super. */
export async function isCentralAdmin(db: Queryable, accountId: string) {
  return Boolean((await db.query("SELECT 1 FROM platform_central_admins WHERE account_id = $1", [accountId])).rowCount);
}

export async function isSuperOrCentral(db: Queryable, accountId: string) {
  return (await isSuperAdmin(db, accountId)) || (await isCentralAdmin(db, accountId));
}

export async function isQuizAdmin(db: Queryable, accountId: string) {
  return Boolean((await db.query("SELECT 1 FROM platform_quiz_admins WHERE account_id = $1", [accountId])).rowCount);
}

export async function isLibraryAdmin(db: Queryable, accountId: string) {
  return Boolean((await db.query("SELECT 1 FROM platform_library_admins WHERE account_id = $1", [accountId])).rowCount);
}

/** May create Shivirs. A Shivir manager may not. */
export async function canCreateShivirs(db: Queryable, accountId: string) {
  return isSuperOrCentral(db, accountId);
}

/**
 * For a change inside a transaction: may this account change this Shivir now? An archived Shivir is read-only for everyone.
 * The role that lets them in stays locked until the transaction ends, so it cannot be taken away in between.
 */
export async function holdShivirManager(db: Queryable, accountId: string, shivirId: string) {
  const open = "EXISTS (SELECT 1 FROM shivirs WHERE id = $2 AND archived_at IS NULL)";
  for (const sql of [
    "SELECT 1 FROM active_memberships WHERE account_id = $1 AND shivir_id = $2 AND role = 'shivir_admin' FOR KEY SHARE",
    `SELECT 1 FROM platform_super_admins WHERE account_id = $1 AND ${open} FOR KEY SHARE`,
    `SELECT 1 FROM platform_central_admins WHERE account_id = $1 AND ${open} FOR KEY SHARE`,
  ]) {
    if ((await db.query(sql, [accountId, shivirId])).rowCount) return true;
  }
  return false;
}

/** Session flags for the signed-in shell. */
export async function platformFlags(db: Queryable, accountId: string) {
  const { rows: [flags] } = await db.query<{
    superAdmin: boolean; centralAdmin: boolean; quizAdmin: boolean; libraryAdmin: boolean; shivirAdmin: boolean;
  }>(`
    SELECT
      EXISTS (SELECT 1 FROM platform_super_admins WHERE account_id = $1) AS "superAdmin",
      EXISTS (SELECT 1 FROM platform_central_admins WHERE account_id = $1) AS "centralAdmin",
      EXISTS (SELECT 1 FROM platform_quiz_admins WHERE account_id = $1) AS "quizAdmin",
      EXISTS (SELECT 1 FROM platform_library_admins WHERE account_id = $1) AS "libraryAdmin",
      EXISTS (SELECT 1 FROM memberships WHERE account_id = $1 AND role = 'shivir_admin') AS "shivirAdmin"
  `, [accountId]);
  return flags;
}
