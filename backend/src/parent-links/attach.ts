import type { PoolClient } from "pg";

export type LinkTarget = { shivirId: string; childId: string };

export async function attachParent(client: PoolClient, accountId: string, { shivirId, childId }: LinkTarget) {
  await client.query(`
    INSERT INTO memberships (shivir_id, account_id, role)
    VALUES ($1, $2, 'parent')
    ON CONFLICT (shivir_id, account_id, role) DO NOTHING
  `, [shivirId, accountId]);
  await client.query(`
    INSERT INTO parent_child_links (shivir_id, child_id, parent_account_id)
    VALUES ($1, $2, $3)
    ON CONFLICT (shivir_id, child_id, parent_account_id) DO NOTHING
  `, [shivirId, childId, accountId]);
}
