import type { PoolClient } from "pg";

type Client = Pick<PoolClient, "query">;

export async function findEmailAccount(client: Client, email: string) {
  const { rows } = await client.query<{ account_id: string }>(
    "SELECT account_id FROM auth_email_identities WHERE email = $1 FOR SHARE",
    [email],
  );
  return rows[0]?.account_id ?? null;
}

export async function findPhoneAccount(client: Client, phone: string) {
  const { rows } = await client.query<{ account_id: string }>(
    "SELECT account_id FROM auth_phone_identities WHERE phone = $1 FOR SHARE",
    [phone],
  );
  return rows[0]?.account_id ?? null;
}

// Call inside a transaction. A concurrent creator can win the unique email.
export async function ensureEmailAccount(client: Client, email: string, displayName: string, birthDate?: string | null) {
  return ensureAccount(client, "email", email, displayName, birthDate);
}

export async function ensurePhoneAccount(client: Client, phone: string, displayName: string, birthDate: string | null) {
  return ensureAccount(client, "phone", phone, displayName, birthDate);
}

async function ensureAccount(client: Client, channel: "email" | "phone", destination: string, displayName: string, birthDate?: string | null) {
  const findAccount = channel === "email" ? findEmailAccount : findPhoneAccount;
  const existing = await findAccount(client, destination);
  if (existing) return existing;

  const { rows: [{ id }] } = await client.query<{ id: string }>(
    "INSERT INTO accounts (display_name, birth_date) VALUES ($1, $2) RETURNING id",
    [displayName, birthDate ?? null],
  );
  const inserted = await client.query(channel === "email" ? `
    INSERT INTO auth_email_identities (email, account_id) VALUES ($1, $2)
    ON CONFLICT (email) DO NOTHING
  ` : `
    INSERT INTO auth_phone_identities (phone, account_id) VALUES ($1, $2)
    ON CONFLICT (phone) DO NOTHING
  `, [destination, id]);
  if (inserted.rowCount) return id;
  await client.query("DELETE FROM accounts WHERE id = $1", [id]);

  const winner = await findAccount(client, destination);
  if (!winner) throw new Error("Identity changed during account creation.");
  return winner;
}

export async function provisionOrganizer(client: Client, email: string, displayName: string, shivirSlug: string) {
  const { rows: [scope] } = await client.query<{ id: string }>(
    "SELECT id FROM shivirs WHERE slug = $1 FOR KEY SHARE",
    [shivirSlug],
  );
  if (!scope) return false;
  const accountId = await ensureEmailAccount(client, email, displayName);
  await client.query(`
    WITH granted AS (
      INSERT INTO memberships (shivir_id, account_id, role) VALUES ($1, $2, 'shivir_admin')
      ON CONFLICT (shivir_id, account_id, role) DO NOTHING RETURNING shivir_id, account_id
    )
    INSERT INTO audit_events (account_id, shivir_id, action) SELECT account_id, shivir_id, 'shivir_admin_granted' FROM granted
  `, [scope.id, accountId]);
  return true;
}

export async function provisionSuperAdmin(client: Client, email: string) {
  const { rows: [{ found }] } = await client.query<{ found: boolean }>(`
    WITH target AS (
      SELECT account_id FROM auth_email_identities WHERE email = $1 AND verified_at IS NOT NULL
    ), granted AS (
      INSERT INTO platform_super_admins (account_id)
      SELECT account_id FROM target ON CONFLICT DO NOTHING RETURNING account_id
    ), noted AS (
      INSERT INTO audit_events (account_id, action) SELECT account_id, 'super_admin_granted' FROM granted
    )
    SELECT EXISTS (SELECT 1 FROM target) AS found
  `, [email]);
  return found;
}
