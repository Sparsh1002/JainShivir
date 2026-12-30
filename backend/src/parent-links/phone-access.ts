import type { PoolClient } from "pg";

type Client = Pick<PoolClient, "query">;

// Who may see a child is decided by the view effective_parent_child_links on every read. Nothing here grants access.
// This writes the first meeting of a number and its verified account into the activity log, whichever of the two came first.
export async function noteParentLinks(client: Client, phone: string) {
  await client.query(`
    WITH met AS (
      UPDATE child_parent_phone_access p SET parent_account_id = i.account_id
      FROM auth_phone_identities i
      WHERE p.phone = $1 AND i.phone = p.phone AND p.parent_account_id IS DISTINCT FROM i.account_id
        AND NOT EXISTS (SELECT 1 FROM refused_child_links r WHERE r.shivir_id = p.shivir_id AND r.child_id = p.child_id AND r.account_id = i.account_id)
      RETURNING p.shivir_id, p.child_id, i.account_id
    )
    INSERT INTO audit_events (account_id, shivir_id, action, subject_id) SELECT account_id, shivir_id, 'child_link', child_id FROM met
  `, [phone]);
}

// Call with the child's row locked. "phone" is null when the number is taken away.
export async function saveParentPhone(client: Client, shivirId: string, childId: string, phone: string | null, actor: string) {
  // The parent who can no longer see the child is in the activity log too, not only the person who changed the number.
  await client.query(`
    INSERT INTO audit_events (account_id, shivir_id, action, subject_id)
    SELECT i.account_id, p.shivir_id, 'child_unlink', p.child_id
    FROM child_parent_phone_access p JOIN auth_phone_identities i ON i.phone = p.phone
    WHERE p.shivir_id = $1 AND p.child_id = $2 AND p.phone IS DISTINCT FROM $3
      AND NOT EXISTS (SELECT 1 FROM parent_child_links l WHERE l.shivir_id = p.shivir_id AND l.child_id = p.child_id AND l.parent_account_id = i.account_id)
      AND NOT EXISTS (SELECT 1 FROM refused_child_links r WHERE r.shivir_id = p.shivir_id AND r.child_id = p.child_id AND r.account_id = i.account_id)
  `, [shivirId, childId, phone]);
  await client.query("UPDATE refused_child_links SET checked_at = COALESCE(checked_at, now()) WHERE shivir_id = $1 AND child_id = $2", [shivirId, childId]);
  if (!phone) {
    await client.query("DELETE FROM child_parent_phone_access WHERE shivir_id = $1 AND child_id = $2", [shivirId, childId]);
    return;
  }
  // Staff have just checked this number with the parent, so an earlier "not my child" from the same number was a mistake.
  await client.query(`
    DELETE FROM refused_child_links r USING auth_phone_identities i
    WHERE r.shivir_id = $1 AND r.child_id = $2 AND i.account_id = r.account_id AND i.phone = $3
  `, [shivirId, childId, phone]);
  await client.query(`
    INSERT INTO child_parent_phone_access (shivir_id, child_id, phone, recorded_by) VALUES ($1, $2, $3, $4)
    ON CONFLICT (shivir_id, child_id) DO UPDATE SET phone = EXCLUDED.phone, recorded_by = EXCLUDED.recorded_by,
      parent_account_id = CASE WHEN child_parent_phone_access.phone = EXCLUDED.phone THEN child_parent_phone_access.parent_account_id END
  `, [shivirId, childId, phone, actor]);
  await noteParentLinks(client, phone);
}
