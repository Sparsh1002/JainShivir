import { createHash, randomBytes } from "node:crypto";
import type { Pool } from "pg";
import { attachParent, type LinkTarget } from "./attach.js";
import { listChildHistory } from "./history.js";

type LinkedChild = LinkTarget & { shivirName: string; displayName: string };
const hashCode = (code: string) => createHash("sha256").update(code).digest();

export function createParentLinks(database: Pool) {
  return {
    async issue(accountId: string, shivirId: string, childId: string, parentEmail: string) {
      const code = randomBytes(32).toString("base64url");
      const { rows } = await database.query<{ expiresAt: Date }>(`
        WITH scope AS MATERIALIZED (
          SELECT c.shivir_id, c.id
          FROM children c
          JOIN memberships m ON m.shivir_id = c.shivir_id
          WHERE m.account_id = $1 AND m.role = 'organizer' AND c.shivir_id = $2 AND c.id = $3
          FOR KEY SHARE OF c, m
        )
        INSERT INTO parent_invitations (code_hash, shivir_id, child_id, parent_email)
        SELECT $4, shivir_id, id, $5 FROM scope
        RETURNING expires_at AS "expiresAt"
      `, [accountId, shivirId, childId, hashCode(code), parentEmail]);
      return rows[0] ? { code, expiresAt: rows[0].expiresAt } : null;
    },

    async claim(accountId: string, code: string) {
      const client = await database.connect();
      try {
        await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
        const { rows: [claimed] } = await client.query<LinkTarget>(`
          UPDATE parent_invitations i
          SET claimed_at = clock_timestamp()
          WHERE i.code_hash = $1
            AND i.claimed_at IS NULL
            AND i.expires_at > clock_timestamp()
            AND EXISTS (
              SELECT 1 FROM auth_email_identities e
              WHERE e.email = i.parent_email AND e.account_id = $2 AND e.verified_at IS NOT NULL
              FOR SHARE OF e
            )
          RETURNING i.shivir_id AS "shivirId", i.child_id AS "childId"
        `, [hashCode(code), accountId]);

        if (!claimed) {
          await client.query("ROLLBACK");
          return false;
        }

        await attachParent(client, accountId, claimed);
        await client.query("COMMIT");
        return true;
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    },

    async listLinked(accountId: string) {
      const { rows } = await database.query<LinkedChild>(`
        SELECT c.id AS "childId", s.id AS "shivirId", c.display_name AS "displayName", s.name AS "shivirName"
        FROM effective_parent_child_links l
        JOIN children c ON c.shivir_id = l.shivir_id AND c.id = l.child_id
        JOIN shivirs s ON s.id = l.shivir_id
        WHERE l.parent_account_id = $1
        ORDER BY s.name, c.display_name, c.id
      `, [accountId]);
      return rows;
    },

    history(accountId: string, shivirId: string, childId: string, before: string | null) {
      return listChildHistory(database, accountId, shivirId, childId, before);
    },
  };
}

export type ParentLinks = ReturnType<typeof createParentLinks>;
