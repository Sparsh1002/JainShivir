import { createHash, createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import type { Pool, PoolClient } from "pg";
import { attachParent, type LinkTarget } from "../parent-links/attach.js";
import { activateParentPhone } from "../parent-links/phone-access.js";
import { ensureEmailAccount, ensurePhoneAccount, findEmailAccount, findPhoneAccount } from "./accounts.js";
import type { SignupProfile } from "./signup-profile.js";

export type DeliverCode = (challengeId: string, code: string, destination: string) => Promise<void>;
export type SessionUser = { id: string; displayName: string };
export const sessionSeconds = 24 * 60 * 60;
export const signupNoticeVersion = "2026-12-14-v2";
export const otpResendSeconds = 60;
export const profileSeconds = 15 * 60;
export const demoOtp = "000000";

type ServiceOptions = ({ mode?: "local"; fixedDemoOtp?: boolean } | { mode: "email"; key: Buffer }) & {
  deliverPhone?: DeliverCode;
  onDeliveryError?: () => void;
};
type StartOptions = {
  source?: string;
  channel?: "email" | "phone";
  linkAccountId?: string;
  verifiedSignup?: { invitationCode?: string };
  registration?: { invitationCode?: string; displayName: string; noticeVersion: string; birthDate?: string };
};
export type StartResult = { challengeId?: string; retryAfterSeconds: number };
type SignedIn = { token: string; invitationNotLinked: boolean };
type VerifyResult = SignedIn | { linkedPhone: true } | { profileToken: string };

// Reserve the destination while delivery runs. If a worker stops, the reservation expires with the OTP.
const startChallengeSql = `
  WITH eligibility AS (
    SELECT CASE
      WHEN $8::text = 'phone' AND $9::uuid IS NOT NULL THEN
        NOT EXISTS (SELECT 1 FROM auth_phone_identities WHERE phone = $1 OR account_id = $9)
      WHEN $8 = 'phone' THEN $11::boolean OR $7::text IS NOT NULL OR EXISTS (SELECT 1 FROM auth_phone_identities WHERE phone = $1)
      ELSE $11::boolean OR $7::text IS NOT NULL OR EXISTS (SELECT 1 FROM auth_email_identities WHERE email = $1)
    END AS deliver
  )
  INSERT INTO auth_otp_challenges AS previous (
    destination, id, code_hash, issued_at, expires_at, window_started_at, request_count, invitation_hash, registration_name,
    signup_notice_version, resend_after, channel, link_account_id, registration_birth_date, profile_after_otp
  )
  SELECT $1::text, $2::uuid, CASE WHEN deliver THEN $3::bytea ELSE $6::bytea END,
    now(), now() + interval '5 minutes', now(), 1, $4::bytea, $5::text, $7, clock_timestamp() + interval '5 minutes', $8, $9, $10::date, $11
  FROM eligibility
  ON CONFLICT (destination) DO UPDATE SET
    id = excluded.id,
    code_hash = excluded.code_hash,
    issued_at = excluded.issued_at,
    resend_after = clock_timestamp() + interval '5 minutes',
    expires_at = excluded.expires_at,
    failed_attempts = 0,
    consumed_at = NULL,
    invitation_hash = excluded.invitation_hash,
    registration_name = excluded.registration_name,
    signup_notice_version = excluded.signup_notice_version,
    registration_birth_date = excluded.registration_birth_date,
    profile_after_otp = excluded.profile_after_otp,
    profile_token_hash = NULL,
    profile_expires_at = NULL,
    channel = excluded.channel,
    link_account_id = excluded.link_account_id,
    window_started_at = CASE
      WHEN previous.window_started_at <= now() - interval '15 minutes' THEN now()
      ELSE previous.window_started_at
    END,
    request_count = CASE
      WHEN previous.window_started_at <= now() - interval '15 minutes' THEN 1
      ELSE previous.request_count + 1
    END
  WHERE previous.resend_after <= clock_timestamp()
    AND (previous.window_started_at <= now() - interval '15 minutes' OR previous.request_count < 5)
  RETURNING (SELECT deliver FROM eligibility) AS deliver
`;

// Do not expose the in-flight reservation duration as a distinct retry hint.
const destinationWait = `GREATEST(1, CEIL(EXTRACT(EPOCH FROM (
  GREATEST(LEAST(resend_after, clock_timestamp() + make_interval(secs => ${otpResendSeconds})),
    CASE WHEN request_count >= 5 THEN window_started_at + interval '15 minutes' ELSE '-infinity'::timestamptz END
  ) - clock_timestamp()
))))::int AS seconds`;

const limitSourceSql = `
  INSERT INTO auth_request_limits AS previous (source_hash, window_started_at, request_count)
  VALUES ($1, now(), 1)
  ON CONFLICT (source_hash) DO UPDATE SET
    window_started_at = CASE WHEN previous.window_started_at <= now() - interval '15 minutes'
      THEN now() ELSE previous.window_started_at END,
    request_count = CASE WHEN previous.window_started_at <= now() - interval '15 minutes'
      THEN 1 ELSE previous.request_count + 1 END
  WHERE previous.window_started_at <= now() - interval '15 minutes' OR previous.request_count < $2
`;
const sha256 = (value: string) => createHash("sha256").update(value).digest();
const validToken = (token: string | undefined): token is string =>
  typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token);

export function createAuthService(database: Pool, deliver: DeliverCode, options: ServiceOptions = {}) {
  const mode = options.mode ?? "local";
  const fixedDemoOtp = options.mode !== "email" && options.fixedDemoOtp === true;
  const key = options.mode === "email" ? options.key : randomBytes(32);
  const keyedHash = (purpose: string, value: string) =>
    createHmac("sha256", key).update(`${purpose}:${value}`).digest();
  const hashCode = (id: string, code: string) => keyedHash("otp", `${id}:${code}`);
  const tokenHash = (token: string) => mode === "email" ? keyedHash("session", token) : sha256(token);
  const profileHash = (token: string) => keyedHash("signup-profile", token);

  async function createSession(client: PoolClient, accountId: string, channel: string) {
    const token = randomBytes(32).toString("base64url");
    await client.query(`
      INSERT INTO auth_sessions (token_hash, account_id, expires_at, email_verified_at)
      VALUES ($1, $2, now() + make_interval(secs => $3), CASE WHEN $4::text = 'email' THEN now() END)
    `, [tokenHash(token), accountId, sessionSeconds, channel]);
    return token;
  }

  return {
    mode,
    fixedDemoOtp,
    phoneEnabled: Boolean(options.deliverPhone),
    async start(destination: string, { source, registration, verifiedSignup, channel = "email", linkAccountId }: StartOptions = {}): Promise<StartResult> {
      const send = channel === "phone" ? options.deliverPhone : deliver;
      if (!send) throw new Error("Requested OTP delivery channel is disabled.");
      if (mode === "email") {
        const sourceHash = keyedHash(channel === "phone" ? "source-phone" : "source", source ?? "unknown");
        const quota = await database.query(limitSourceSql, [sourceHash, channel === "phone" ? 20 : 120]);
        if (!quota.rowCount) {
          const { rows } = await database.query<{ seconds: number }>(`
            SELECT GREATEST(1, CEIL(EXTRACT(EPOCH FROM (
              window_started_at + interval '15 minutes' - clock_timestamp()
            ))))::int AS seconds
            FROM auth_request_limits WHERE source_hash = $1
          `, [sourceHash]);
          return { retryAfterSeconds: rows[0]?.seconds ?? otpResendSeconds };
        }
      }

      const id = randomUUID();
      const code = fixedDemoOtp ? demoOtp : randomInt(1_000_000).toString().padStart(6, "0");
      const invitationCode = verifiedSignup?.invitationCode ?? registration?.invitationCode;
      const { rows } = await database.query<{ deliver: boolean }>(
        startChallengeSql,
        [destination, id, hashCode(id, code), invitationCode ? sha256(invitationCode) : null,
          registration?.displayName ?? null, randomBytes(32), registration?.noticeVersion ?? null, channel, linkAccountId ?? null,
          registration?.birthDate ?? null, Boolean(verifiedSignup)],
      );
      if (!rows[0]) {
        const wait = await database.query<{ seconds: number }>(
          `SELECT ${destinationWait} FROM auth_otp_challenges WHERE destination = $1`, [destination],
        );
        return { retryAfterSeconds: wait.rows[0]?.seconds ?? otpResendSeconds };
      }

      if (rows[0].deliver && !fixedDemoOtp) {
        try {
          await send(id, code, destination);
        } catch {
          options.onDeliveryError?.();
        }
      }
      const completed = await database.query<{ seconds: number }>(`
        UPDATE auth_otp_challenges
        SET resend_after = clock_timestamp() + make_interval(secs => $2),
          expires_at = clock_timestamp() + interval '5 minutes'
        WHERE id = $1
        RETURNING ${destinationWait}
      `, [id, otpResendSeconds]);
      return { challengeId: id, retryAfterSeconds: Math.max(otpResendSeconds, completed.rows[0]?.seconds ?? 0) };
    },

    async verify(id: string, code: string, linkAccountId?: string): Promise<VerifyResult | null> {
      const client = await database.connect();
      let discard = false;
      try {
        await client.query("BEGIN");
        const { rows: [challenge] } = await client.query<{
          destination: string;
          channel: "email" | "phone";
          link_account_id: string | null;
          code_hash: Buffer;
          invitation_hash: Buffer | null;
          registration_name: string | null;
          birth_date: string | null;
          signup_notice_version: string | null;
          profile_after_otp: boolean;
          valid: boolean;
        }>(`
          SELECT c.destination, c.channel, c.link_account_id, c.code_hash,
            c.invitation_hash, c.registration_name, c.signup_notice_version,
            c.registration_birth_date::text AS birth_date, c.profile_after_otp,
            c.expires_at > clock_timestamp() AND c.consumed_at IS NULL
            AND c.failed_attempts < 5 AS valid
          FROM auth_otp_challenges c
          WHERE c.id = $1
          FOR UPDATE OF c
        `, [id]);

        if (!challenge?.valid || challenge.link_account_id !== (linkAccountId ?? null)
          || (challenge.channel === "phone" && !options.deliverPhone)) {
          await client.query("COMMIT");
          return null;
        }

        if (!timingSafeEqual(challenge.code_hash, hashCode(id, code))) {
          await client.query("UPDATE auth_otp_challenges SET failed_attempts = failed_attempts + 1 WHERE id = $1", [id]);
          await client.query("COMMIT");
          return null;
        }

        if (linkAccountId) {
          const linked = await client.query(`
            INSERT INTO auth_phone_identities (phone, account_id) VALUES ($1, $2) ON CONFLICT DO NOTHING
          `, [challenge.destination, linkAccountId]);
          if (linked.rowCount) await activateParentPhone(client, challenge.destination, linkAccountId);
          await client.query(`
            UPDATE auth_otp_challenges SET consumed_at = now(), link_account_id = NULL WHERE id = $1
          `, [id]);
          await client.query("COMMIT");
          return linked.rowCount ? { linkedPhone: true } : null;
        }

        let accountId: string | null;
        let invitationNotLinked = false;
        if (challenge.profile_after_otp) {
          accountId = challenge.channel === "phone" ? await findPhoneAccount(client, challenge.destination)
            : await findEmailAccount(client, challenge.destination);
          if (!accountId) {
            const profileToken = randomBytes(32).toString("base64url");
            await client.query(`
              UPDATE auth_otp_challenges SET consumed_at = now(), profile_token_hash = $2,
                profile_expires_at = now() + make_interval(secs => $3) WHERE id = $1
            `, [id, profileHash(profileToken), profileSeconds]);
            await client.query("COMMIT");
            return { profileToken };
          }
          if (challenge.channel === "email" && challenge.invitation_hash) {
            const { rows: [invitation] } = await client.query<LinkTarget>(`
              UPDATE parent_invitations SET claimed_at = clock_timestamp()
              WHERE code_hash = $1 AND parent_email = $2 AND claimed_at IS NULL AND expires_at > clock_timestamp()
              RETURNING shivir_id AS "shivirId", child_id AS "childId"
            `, [challenge.invitation_hash, challenge.destination]);
            if (invitation) await attachParent(client, accountId, invitation);
            invitationNotLinked = !invitation;
          }
        } else if (challenge.channel === "phone") {
          accountId = challenge.registration_name && challenge.signup_notice_version && challenge.birth_date
            ? await ensurePhoneAccount(client, challenge.destination, challenge.registration_name, challenge.birth_date)
            : await findPhoneAccount(client, challenge.destination);
        } else if (challenge.registration_name) {
          let invitation: LinkTarget | undefined;
          if (challenge.invitation_hash) {
            const result = await client.query<LinkTarget>(`
              UPDATE parent_invitations SET claimed_at = clock_timestamp()
              WHERE code_hash = $1 AND parent_email = $2 AND claimed_at IS NULL AND expires_at > clock_timestamp()
              RETURNING shivir_id AS "shivirId", child_id AS "childId"
            `, [challenge.invitation_hash, challenge.destination]);
            invitation = result.rows[0];
            if (!invitation && !challenge.signup_notice_version) {
              await client.query("COMMIT");
              return null;
            }
            invitationNotLinked = !invitation;
          }
          accountId = await ensureEmailAccount(client, challenge.destination, challenge.registration_name, challenge.birth_date);
          if (invitation) await attachParent(client, accountId, invitation);
        } else {
          accountId = await findEmailAccount(client, challenge.destination);
        }
        if (!accountId) {
          await client.query("COMMIT");
          return null;
        }
        if (challenge.signup_notice_version) {
          await client.query(`
            INSERT INTO account_signup_acknowledgements (account_id, notice_version)
            VALUES ($1, $2) ON CONFLICT DO NOTHING
          `, [accountId, challenge.signup_notice_version]);
        }

        if (challenge.channel === "phone") {
          await activateParentPhone(client, challenge.destination, accountId);
        } else {
          await client.query(`
            UPDATE auth_email_identities SET verified_at = now()
            WHERE email = $1 AND account_id = $2 AND verified_at IS NULL
          `, [challenge.destination, accountId]);
        }
        await client.query(`
          UPDATE auth_otp_challenges SET consumed_at = now(), invitation_hash = NULL,
            registration_name = NULL, signup_notice_version = NULL, registration_birth_date = NULL WHERE id = $1
        `, [id]);
        const token = await createSession(client, accountId, challenge.channel);
        await client.query("COMMIT");
        return { token, invitationNotLinked };
      } catch (error) {
        try {
          await client.query("ROLLBACK");
        } catch {
          discard = true;
        }
        throw error;
      } finally {
        client.release(discard);
      }
    },

    async finishProfile(proof: string | undefined, profile: SignupProfile): Promise<SignedIn | "contact_required" | "contact_mismatch" | null> {
      if (!validToken(proof)) return null;
      const client = await database.connect();
      let discard = false;
      try {
        await client.query("BEGIN");
        const { rows: [challenge] } = await client.query<{
          id: string; destination: string; channel: "email" | "phone"; invitation_hash: Buffer | null;
        }>(`
          SELECT id, destination, channel, invitation_hash FROM auth_otp_challenges
          WHERE profile_token_hash = $1 AND profile_expires_at > clock_timestamp()
          FOR UPDATE
        `, [profileHash(proof)]);
        if (!challenge || (challenge.channel === "email" && !profile.contactPhone) ||
          (challenge.channel === "email" ? profile.contactEmail : profile.contactPhone)) {
          await client.query("ROLLBACK");
          return !challenge ? null : (challenge.channel === "email" && !profile.contactPhone ? "contact_required" : "contact_mismatch");
        }

        const { destination, channel } = challenge;
        const accountId = channel === "phone"
          ? await ensurePhoneAccount(client, destination, profile.displayName, null)
          : await ensureEmailAccount(client, destination, profile.displayName);
        await client.query(`
          INSERT INTO account_profiles (account_id, age_at_signup, state_code, city, contact_phone, contact_email)
          VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (account_id) DO NOTHING
        `, [accountId, profile.age, profile.state, profile.city, profile.contactPhone, profile.contactEmail]);
        await client.query(`
          INSERT INTO account_signup_acknowledgements (account_id, notice_version)
          VALUES ($1, $2) ON CONFLICT DO NOTHING
        `, [accountId, signupNoticeVersion]);

        let invitationNotLinked = false;
        if (channel === "phone") {
          await activateParentPhone(client, destination, accountId);
        } else {
          await client.query(`
            UPDATE auth_email_identities SET verified_at = now()
            WHERE email = $1 AND account_id = $2 AND verified_at IS NULL
          `, [destination, accountId]);
          if (challenge.invitation_hash) {
            const { rows: [invitation] } = await client.query<LinkTarget>(`
              UPDATE parent_invitations SET claimed_at = clock_timestamp()
              WHERE code_hash = $1 AND parent_email = $2 AND claimed_at IS NULL AND expires_at > clock_timestamp()
              RETURNING shivir_id AS "shivirId", child_id AS "childId"
            `, [challenge.invitation_hash, destination]);
            if (invitation) await attachParent(client, accountId, invitation);
            invitationNotLinked = !invitation;
          }
        }
        await client.query(`
          UPDATE auth_otp_challenges SET profile_token_hash = NULL, profile_expires_at = NULL, invitation_hash = NULL
          WHERE id = $1
        `, [challenge.id]);
        const token = await createSession(client, accountId, channel);
        await client.query("COMMIT");
        return { token, invitationNotLinked };
      } catch (error) {
        try {
          await client.query("ROLLBACK");
        } catch {
          discard = true;
        }
        throw error;
      } finally {
        client.release(discard);
      }
    },

    async getSession(token: string | undefined) {
      if (!validToken(token)) return null;
      const { rows } = await database.query<SessionUser>(`
        SELECT a.id, a.display_name AS "displayName"
        FROM auth_sessions s JOIN accounts a ON a.id = s.account_id
        WHERE s.token_hash = $1 AND s.expires_at > now()
      `, [tokenHash(token)]);
      return rows[0] ?? null;
    },

    async hasPhone(accountId: string) {
      const { rowCount } = await database.query("SELECT 1 FROM auth_phone_identities WHERE account_id = $1", [accountId]);
      return Boolean(rowCount);
    },

    async phoneLinkAccess(token: string | undefined) {
      if (!validToken(token)) return null;
      const { rows } = await database.query<{ accountId: string; recentEmail: boolean }>(`
        SELECT account_id AS "accountId",
          COALESCE(email_verified_at > now() - interval '10 minutes', false) AS "recentEmail"
        FROM auth_sessions WHERE token_hash = $1 AND expires_at > now()
      `, [tokenHash(token)]);
      return rows[0] ?? null;
    },

    async signOut(token: string | undefined) {
      if (validToken(token)) {
        await database.query("DELETE FROM auth_sessions WHERE token_hash = $1", [tokenHash(token)]);
      }
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
