import type { Pool } from "pg";
import { liveChannel } from "../modules/live.js";
import { transaction } from "../transaction.js";

export const maxPhotoBytes = 512 * 1024;
export type ProfileDetails = {
  displayName: string; about: string; birthDate: string | null; state: string | null; city: string | null;
  contactEmail: string | null; contactPhone: string | null;
};
type Profile = ProfileDetails & {
  avatar: string | null; photo: string | null; email: string | null; phone: string | null; memberSince: string; otherSessions: number; quizzesFinished: number;
};

// Trust the bytes, not the header the browser sent.
export function photoType(content: Buffer) {
  if (content.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "image/jpeg";
  if (content.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (content.toString("latin1", 0, 4) === "RIFF" && content.toString("latin1", 8, 12) === "WEBP") return "image/webp";
  return null;
}

export function createProfiles(database: Pool) {
  return {
    async get(accountId: string) {
      const { rows } = await database.query<Profile>(`
        SELECT a.display_name AS "displayName", COALESCE(p.about, '') AS about, a.birth_date::text AS "birthDate",
          p.state_code AS state, p.city, p.contact_email AS "contactEmail", p.contact_phone AS "contactPhone", p.avatar,
          (SELECT version FROM account_photos WHERE account_id = a.id) AS photo,
          (SELECT email FROM auth_email_identities WHERE account_id = a.id ORDER BY verified_at NULLS LAST, email LIMIT 1) AS email,
          (SELECT phone FROM auth_phone_identities WHERE account_id = a.id) AS phone,
          to_char(a.created_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') AS "memberSince",
          GREATEST(0, (SELECT count(*) FROM auth_sessions WHERE account_id = a.id AND expires_at > now()) - 1)::int AS "otherSessions",
          ((SELECT count(*) FROM quiz_attempts WHERE account_id = a.id AND counted AND finished_at IS NOT NULL)
            + (SELECT count(*) FROM live_players player JOIN live_sessions room ON room.id = player.session_id
              WHERE player.account_id = a.id AND room.status = 'finished'))::int AS "quizzesFinished"
        FROM accounts a LEFT JOIN account_profiles p ON p.account_id = a.id WHERE a.id = $1
      `, [accountId]);
      return rows[0] ?? null;
    },

    save(accountId: string, details: ProfileDetails) {
      return transaction(database, async (client) => {
        await client.query("UPDATE accounts SET display_name = $2, birth_date = $3 WHERE id = $1",
          [accountId, details.displayName, details.birthDate]);
        // A contact detail never signs anyone in. It is only kept for the method that is not verified yet.
        await client.query(`
          INSERT INTO account_profiles (account_id, about, state_code, city, contact_email, contact_phone)
          SELECT $1, $2, $3, $4,
            CASE WHEN NOT EXISTS (SELECT 1 FROM auth_email_identities WHERE account_id = $1) THEN $5 END,
            CASE WHEN NOT EXISTS (SELECT 1 FROM auth_phone_identities WHERE account_id = $1) THEN $6 END
          ON CONFLICT (account_id) DO UPDATE SET about = excluded.about, state_code = excluded.state_code, city = excluded.city,
            contact_email = excluded.contact_email, contact_phone = excluded.contact_phone, updated_at = now()
        `, [accountId, details.about, details.state, details.city, details.contactEmail, details.contactPhone]);
      });
    },

    // A drawn avatar takes the place of a photo.
    chooseAvatar(accountId: string, avatar: string) {
      return transaction(database, async (client) => {
        await client.query("DELETE FROM account_photos WHERE account_id = $1", [accountId]);
        await client.query(`
          INSERT INTO account_profiles (account_id, avatar) VALUES ($1, $2)
          ON CONFLICT (account_id) DO UPDATE SET avatar = excluded.avatar, updated_at = now()
        `, [accountId, avatar]);
      });
    },

    async savePhoto(accountId: string, contentType: string, content: Buffer) {
      const { rows } = await database.query<{ version: string }>(`
        INSERT INTO account_photos (account_id, content_type, content) VALUES ($1, $2, $3)
        ON CONFLICT (account_id) DO UPDATE SET content_type = excluded.content_type, content = excluded.content,
          version = gen_random_uuid(), updated_at = now()
        RETURNING version
      `, [accountId, contentType, content]);
      return rows[0].version;
    },

    async removePhoto(accountId: string) {
      await database.query("DELETE FROM account_photos WHERE account_id = $1", [accountId]);
    },

    async photo(accountId: string) {
      const { rows } = await database.query<{ contentType: string; content: Buffer }>(
        'SELECT content_type AS "contentType", content FROM account_photos WHERE account_id = $1', [accountId]);
      return rows[0] ?? null;
    },

    // False when nobody would be left to run the app. The lock stops the last two super admins from leaving together.
    remove(accountId: string) {
      return transaction(database, async (client) => {
        const { rows: admins } = await client.query<{ id: string }>("SELECT account_id AS id FROM platform_super_admins ORDER BY account_id FOR UPDATE");
        if (admins.length === 1 && admins[0].id === accountId) return false;
        // These rows hold the address or number itself and not the account. The foreign keys take care of everything else.
        await client.query(`
          DELETE FROM auth_otp_challenges WHERE destination IN (
            SELECT email FROM auth_email_identities WHERE account_id = $1 UNION ALL SELECT phone FROM auth_phone_identities WHERE account_id = $1)
        `, [accountId]);
        await client.query("DELETE FROM parent_invitations WHERE parent_email IN (SELECT email FROM auth_email_identities WHERE account_id = $1)", [accountId]);
        await client.query("DELETE FROM child_parent_phone_access WHERE phone IN (SELECT phone FROM auth_phone_identities WHERE account_id = $1)", [accountId]);
        // A live quiz goes on by itself without its host. The phones in the room are told, so that nobody waits.
        await client.query("SELECT pg_notify($1, 'phase:' || id) FROM live_sessions WHERE host_id = $2 AND status IN ('lobby', 'question', 'reveal')", [liveChannel, accountId]);
        await client.query("DELETE FROM accounts WHERE id = $1", [accountId]);
        return true;
      });
    },
  };
}

export type Profiles = ReturnType<typeof createProfiles>;
