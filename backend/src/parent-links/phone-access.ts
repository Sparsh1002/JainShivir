import type { PoolClient } from "pg";

export async function activateParentPhone(client: PoolClient, phone: string, accountId: string) {
  await client.query(`
    UPDATE child_parent_phone_access SET parent_account_id = $2
    WHERE phone = $1 AND parent_account_id IS NULL AND expires_at > clock_timestamp()
  `, [phone, accountId]);
}

export async function saveParentPhone(client: PoolClient, shivirId: string, childId: string, phone: string | null, actor: string) {
  if (!phone) {
    await client.query("DELETE FROM child_parent_phone_access WHERE shivir_id = $1 AND child_id = $2", [shivirId, childId]);
    return;
  }
  // Re-saving a linked number does not break access; changing it requires a fresh OTP.
  await client.query(`
    INSERT INTO child_parent_phone_access (shivir_id, child_id, phone, recorded_by)
    VALUES ($1, $2, $3, $4)
    ON CONFLICT (shivir_id, child_id) DO UPDATE SET
      phone = EXCLUDED.phone, recorded_by = EXCLUDED.recorded_by,
      expires_at = EXCLUDED.expires_at, parent_account_id = NULL
    WHERE child_parent_phone_access.phone <> EXCLUDED.phone OR child_parent_phone_access.parent_account_id IS NULL
  `, [shivirId, childId, phone, actor]);
}
