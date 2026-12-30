import type { PoolClient } from "pg";

type Client = Pick<PoolClient, "query">;

// Links made by an invitation code before numbers were used. There are no new ones. They end when staff or the parent end them.
// "accountId" ends the link of one parent. Without it, all old links of the child end. Gives the parents who had one.
export async function endOldLinks(client: Client, shivirId: string, childId: string, accountId: string | null = null) {
  const { rows } = await client.query<{ id: string }>(`
    DELETE FROM parent_child_links WHERE shivir_id = $1 AND child_id = $2 AND ($3::uuid IS NULL OR parent_account_id = $3) RETURNING parent_account_id AS id
  `, [shivirId, childId, accountId]);
  const parents = rows.map(({ id }) => id);
  // The role came with the link, and without it the Shivir's programme and notices would stay open to them.
  if (parents.length) await client.query(`
    DELETE FROM memberships m WHERE m.shivir_id = $1 AND m.role = 'parent' AND m.account_id = ANY($2::uuid[])
      AND NOT EXISTS (SELECT 1 FROM parent_child_links l WHERE l.shivir_id = m.shivir_id AND l.parent_account_id = m.account_id)
  `, [shivirId, parents]);
  return parents;
}
