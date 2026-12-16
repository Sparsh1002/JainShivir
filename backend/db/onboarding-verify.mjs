import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { test } from "node:test";
import pg from "pg";
import { buildApp } from "../dist/app.js";
import { provisionOrganizer, provisionSuperAdmin } from "../dist/auth/accounts.js";
import { createAuthService, signupNoticeVersion } from "../dist/auth/service.js";
import { readEmailAuthConfig } from "../dist/auth/smtp.js";
import { createChildAccess } from "../dist/children/access.js";
import { createParentLinks } from "../dist/parent-links/service.js";
import { createStaffAccess } from "../dist/staff-roles/service.js";
import { migrate, seed, withDatabase } from "./operations.mjs";

const origin = "https://shivir.example.invalid";
const staffEmail = "organizer@example.invalid";
const parentEmail = "new-parent@example.invalid";
const memberEmail = "new-member@example.invalid";
const shivirId = "10000000-0000-4000-8000-000000000001";
const otherShivirId = "10000000-0000-4000-8000-000000000002";
const childId = "30000000-0000-4000-8000-000000000001";
const shivir = `/shivirs/${shivirId}`;
const child = `${shivir}/children/${childId}`;

test("SMTP mode requires explicit TLS configuration and a shared key", () => {
  const env = {
    SHIVIR_AUTH_KEY: randomBytes(32).toString("base64url"),
    SMTP_HOST: "smtp.example.invalid",
    SMTP_USER: "mock",
    SMTP_PASSWORD: "mock",
    SMTP_FROM: "sender@example.invalid",
  };
  assert.equal(readEmailAuthConfig(env, [origin]).port, 587);
  assert.equal(readEmailAuthConfig({ ...env, SMTP_PORT: "465" }, [origin]).port, 465);
  assert.throws(() => readEmailAuthConfig({ ...env, SMTP_PORT: "25" }, [origin]), /465 or 587/);
  assert.throws(() => readEmailAuthConfig({ ...env, SHIVIR_AUTH_KEY: "short" }, [origin]), /32-byte key/);
  assert.throws(() => readEmailAuthConfig(env, ["http://localhost:3000"]), /HTTPS/);
});

test("open sign-up, optional parent linking, and scoped staff permissions work across API instances", async () => {
  const schema = `shivir_onboarding_${randomUUID().replaceAll("-", "")}`;
  await withDatabase(async (client) => {
    await client.query(`CREATE SCHEMA "${schema}"`);
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL || undefined, options: `-c search_path=${schema}` });
    const inbox = new Map();
    let deliveryFailures = 0;
    let failDelivery = false;
    let beforeDelivery;
    const makeApp = (key) => buildApp({
      webOrigins: [origin],
      auth: createAuthService(pool, async (id, code, email) => {
        if (failDelivery) throw new Error("Synthetic mail failure");
        await beforeDelivery?.(email);
        inbox.set(id, { code, email });
      }, { mode: "email", key, onDeliveryError: () => { deliveryFailures++; } }),
      childAccess: createChildAccess(pool),
      parentLinks: createParentLinks(pool),
      staffAccess: createStaffAccess(pool),
    });
    const key = randomBytes(32);
    const first = makeApp(key);
    const second = makeApp(key);
    const rotated = makeApp(randomBytes(32));

    try {
      await migrate(client, schema);
      await seed(client, schema);
      await client.query("BEGIN");
      assert.equal(await provisionOrganizer(client, staffEmail, "Pilot Organizer", "missing"), false);
      assert.equal(await provisionOrganizer(client, staffEmail, "Pilot Organizer", "demo-shivir-one"), true);
      assert.equal(await provisionOrganizer(client, staffEmail, "Do Not Rename", "demo-shivir-one"), true);
      await client.query("COMMIT");

      const call = (app, url, method = "GET", payload, cookie, requestOrigin = origin) => app.inject({
        url, method, payload, headers: { origin: requestOrigin, ...(cookie && { cookie }) },
      });
      const start = (email, registration) => call(first, `/auth/${registration ? "registration" : "otp"}/start`,
        "POST", {
          email,
          ...(registration && { birthDate: "1990-01-01", adultConfirmed: true, noticeVersion: signupNoticeVersion, ...registration }),
        });
      const verify = (app, challengeId, code) => call(app, "/auth/otp/verify", "POST", { challengeId, code });
      const signOut = (cookie) => call(first, "/auth/sign-out", "POST", undefined, cookie);
      const invite = async (parentEmail, cookie) => {
        const response = await call(first, `${child}/parent-invitations`, "POST", { parentEmail }, cookie);
        assert.equal(response.statusCode, 201);
        return response.json().code;
      };
      const throttleBack = (email) => client.query(
        "UPDATE auth_otp_challenges SET resend_after = clock_timestamp() - interval '1 second' WHERE destination = $1", [email],
      );
      const expectCode = (response, email) => {
        assert.equal(response.statusCode, 202);
        const { challengeId } = response.json();
        const code = inbox.get(challengeId)?.code;
        assert.ok(code && /^\d{6}$/.test(code));
        assert.equal(inbox.get(challengeId).email, email);
        return { challengeId, code };
      };
      const cookieFrom = (response, status = 204) => {
        assert.equal(response.statusCode, status);
        const header = response.headers["set-cookie"];
        assert.ok(header?.startsWith("__Host-shivir_session="));
        assert.ok(header.includes("Secure") && header.includes("HttpOnly") && header.includes("SameSite=Strict"));
        assert.ok(!header.includes("Domain="));
        return header.split(";")[0];
      };
      const verifyWithoutLink = async ({ challengeId, code }) => {
        const response = await verify(second, challengeId, code);
        const cookie = cookieFrom(response, 200);
        assert.deepEqual(response.json(), { childLink: "not_linked" });
        return cookie;
      };

      assert.deepEqual((await call(first, "/auth/session")).json(), { user: null, mode: "email" });
      const unknown = await start("unknown@example.invalid");
      assert.equal(unknown.statusCode, 202);
      assert.ok(!inbox.has(unknown.json().challengeId));
      const delayedEmail = "delayed-signup@example.invalid";
      const started = Promise.withResolvers();
      const release = Promise.withResolvers();
      beforeDelivery = async (email) => {
        if (email === delayedEmail) {
          started.resolve();
          await release.promise;
        }
      };
      const delayed = start(delayedEmail, { displayName: "Pilot Delayed" });
      try {
        await Promise.race([started.promise, delayed.then(() => assert.fail("Delivery did not wait"))]);
        await client.query("UPDATE auth_otp_challenges SET issued_at = now() - interval '61 seconds' WHERE destination = $1", [delayedEmail]);
        const competing = await call(second, "/auth/otp/start", "POST", { email: delayedEmail });
        assert.equal(competing.statusCode, 429);
        assert.equal(competing.headers["retry-after"], String(competing.json().retryAfterSeconds));
        assert.equal(competing.json().retryAfterSeconds, 60);
        assert.ok(!("challengeId" in competing.json()));
        assert.equal(inbox.size, 0);
      } finally {
        release.resolve();
        beforeDelivery = undefined;
      }
      const delivered = await delayed;
      expectCode(delivered, delayedEmail);
      assert.equal(delivered.json().retryAfterSeconds, 60);
      const { rows: [{ seconds }] } = await client.query(`
        SELECT EXTRACT(EPOCH FROM (resend_after - clock_timestamp())) AS seconds
        FROM auth_otp_challenges WHERE destination = $1
      `, [delayedEmail]);
      assert.ok(Number(seconds) > 55);
      const immediate = await start(delayedEmail, { displayName: "Pilot Delayed" });
      assert.equal(immediate.statusCode, 429);
      assert.ok(immediate.json().retryAfterSeconds > 0 && immediate.json().retryAfterSeconds <= 60);
      await throttleBack(delayedEmail);
      assert.equal((await start(delayedEmail, { displayName: "Pilot Delayed" })).statusCode, 202);

      failDelivery = true;
      const failedSend = await start(staffEmail);
      assert.equal(failedSend.statusCode, 202);
      assert.equal(deliveryFailures, 1);
      assert.ok(!inbox.has(failedSend.json().challengeId));
      failDelivery = false;
      await throttleBack(staffEmail);

      const login = expectCode(await start("ORGANIZER@EXAMPLE.INVALID"), staffEmail);
      const staffCookie = cookieFrom(await verify(second, login.challengeId, login.code));
      assert.equal((await call(first, "/auth/session", "GET", undefined, staffCookie)).json().user.displayName, "Pilot Organizer");
      assert.equal((await call(rotated, "/auth/session", "GET", undefined, staffCookie)).json().user, null);
      const [scope] = (await call(first, "/shivirs", "GET", undefined, staffCookie)).json().shivirs;
      assert.deepEqual(scope.roles, ["organizer"]);

      const requestRole = (cookie, shivirId, email, role, action = "grant") =>
        call(first, `/admin/shivirs/${shivirId}/staff-roles`, "POST", { email, role, action }, cookie);
      assert.equal((await requestRole(staffCookie, shivirId, staffEmail, "shivir_admin")).statusCode, 404);
      const missingConsent = await call(first, "/auth/registration/start", "POST", { email: memberEmail, displayName: "Pilot Member" });
      assert.equal(missingConsent.statusCode, 400);
      assert.equal((await start(memberEmail, { displayName: "Pilot Member", adultConfirmed: false })).statusCode, 400);
      assert.equal((await start(memberEmail, { displayName: "Pilot Member", adultConfirmed: "true" })).statusCode, 400);
      assert.equal((await start(memberEmail, { displayName: "Pilot Member", noticeVersion: "old-notice" })).statusCode, 400);

      const member = expectCode(await start(memberEmail, { displayName: "Pilot Member", role: "super_admin" }), memberEmail);
      assert.equal((await client.query("SELECT 1 FROM auth_email_identities WHERE email = $1", [memberEmail])).rowCount, 0);
      const memberCookie = cookieFrom(await verify(second, member.challengeId, member.code));
      const memberSession = (await call(second, "/auth/session", "GET", undefined, memberCookie)).json();
      assert.equal(memberSession.user.displayName, "Pilot Member");
      assert.equal(memberSession.canManageStaff, undefined);
      assert.deepEqual((await call(first, "/shivirs", "GET", undefined, memberCookie)).json(), { shivirs: [] });
      assert.deepEqual((await call(first, "/parent/children", "GET", undefined, memberCookie)).json(), { children: [] });
      assert.equal((await call(first, `/parent${child}/history`, "GET", undefined, memberCookie)).statusCode, 404);
      assert.equal((await requestRole(memberCookie, shivirId, memberEmail, "organizer")).statusCode, 404);
      const { rows: [acknowledgement] } = await client.query(`
        SELECT e.verified_at, a.notice_version FROM auth_email_identities e
        JOIN account_signup_acknowledgements a ON a.account_id = e.account_id WHERE e.email = $1
      `, [memberEmail]);
      assert.ok(acknowledgement.verified_at instanceof Date);
      assert.equal(acknowledgement.notice_version, signupNoticeVersion);

      const code = await invite(parentEmail, staffCookie);
      const registration = { invitationCode: code, displayName: "  Pilot   Parent ", role: "organizer" };
      const wrongEmail = "wrong@example.invalid";
      const wrongAddress = expectCode(await start(wrongEmail, registration), wrongEmail);
      const wrongCookie = await verifyWithoutLink(wrongAddress);
      assert.deepEqual((await call(first, "/parent/children", "GET", undefined, wrongCookie)).json(), { children: [] });
      assert.equal((await call(first, "/auth/registration/start", "POST", {
        email: parentEmail, birthDate: "1990-01-01", adultConfirmed: true, noticeVersion: signupNoticeVersion, ...registration,
      },
        undefined, "https://other.example.invalid")).statusCode, 403);
      const parent = expectCode(await start(parentEmail, registration), parentEmail);
      const invalidCode = parent.code === "000000" ? "999999" : "000000";
      assert.equal((await verify(first, parent.challengeId, invalidCode)).statusCode, 401);
      const attempts = await Promise.all([verify(first, parent.challengeId, parent.code), verify(second, parent.challengeId, parent.code)]);
      assert.deepEqual(attempts.map(({ statusCode }) => statusCode).sort(), [204, 401]);
      const parentCookie = cookieFrom(attempts.find(({ statusCode }) => statusCode === 204));
      const user = (await call(second, "/auth/session", "GET", undefined, parentCookie)).json().user;
      assert.equal(user.displayName, "Pilot Parent");
      assert.deepEqual((await call(first, "/shivirs", "GET", undefined, parentCookie)).json().shivirs[0].roles, ["parent"]);
      assert.deepEqual((await call(first, "/parent/children", "GET", undefined, parentCookie)).json().children
        .map(({ childId }) => childId), [childId]);
      assert.equal((await call(first, `${shivir}/children`, "GET", undefined, parentCookie)).statusCode, 404);
      assert.equal((await call(first, `${child}/parent-invitations`, "POST", { parentEmail }, parentCookie)).statusCode, 404);

      const other = "expired-parent@example.invalid";
      const expiringInvite = await invite(other, staffCookie);
      const expiring = expectCode(await start(other, { invitationCode: expiringInvite, displayName: "Expired Parent" }), other);
      await client.query("UPDATE parent_invitations SET expires_at = now() - interval '1 second' WHERE code_hash = $1",
        [createHash("sha256").update(expiringInvite).digest()]);
      const expiredInviteCookie = await verifyWithoutLink(expiring);
      assert.equal((await call(first, "/auth/session", "GET", undefined, expiredInviteCookie)).json().user.displayName, "Expired Parent");
      assert.deepEqual((await call(first, "/parent/children", "GET", undefined, expiredInviteCookie)).json(), { children: [] });

      const typoEmail = "typo@example.invalid";
      const typo = { displayName: "Pilot Typo", invitationCode: "not-a-code" };
      const oldCode = expectCode(await start(typoEmail, typo), typoEmail);
      assert.equal((await start(typoEmail, typo)).statusCode, 429);
      await throttleBack(typoEmail);
      const resent = expectCode(await start(typoEmail, typo), typoEmail);
      assert.equal((await verify(second, oldCode.challengeId, oldCode.code)).statusCode, 401);
      const typoCookie = await verifyWithoutLink(resent);
      assert.deepEqual((await call(first, "/parent/children", "GET", undefined, typoCookie)).json(), { children: [] });

      assert.equal((await signOut(parentCookie)).statusCode, 204);
      assert.equal((await call(second, "/auth/session", "GET", undefined, parentCookie)).json().user, null);
      await throttleBack(parentEmail);
      const spentCookie = await verifyWithoutLink(expectCode(await start(parentEmail, registration), parentEmail));
      assert.deepEqual((await call(first, "/parent/children", "GET", undefined, spentCookie)).json().children
        .map(({ childId }) => childId), [childId]);
      await throttleBack(parentEmail);
      const returning = expectCode(await start(parentEmail), parentEmail);
      const returningCookie = cookieFrom(await verify(second, returning.challengeId, returning.code));
      assert.equal((await call(first, "/auth/session", "GET", undefined, returningCookie)).json().user.id, user.id);
      const unverifiedEmail = "unverified-parent@example.invalid";
      await client.query("INSERT INTO auth_email_identities (account_id, email) VALUES ($1, $2)", [user.id, unverifiedEmail]);
      const unverifiedInvite = await invite(unverifiedEmail, staffCookie);
      const unverifiedClaim = await call(first, "/parent-invitations/claim", "POST", { code: unverifiedInvite }, returningCookie);
      assert.equal(unverifiedClaim.statusCode, 404);
      assert.deepEqual(unverifiedClaim.json(), { error: "invalid_invitation" });

      assert.equal(await provisionSuperAdmin(client, "organizer@example.test"), false);
      assert.equal(await provisionSuperAdmin(client, staffEmail), true);
      assert.equal(await provisionSuperAdmin(client, staffEmail), true);
      assert.equal((await call(first, "/auth/session", "GET", undefined, staffCookie)).json().canManageStaff, true);
      const allScopes = (await call(first, "/admin/shivirs", "GET", undefined, staffCookie)).json().shivirs;
      assert.equal(allScopes.length, 2);
      assert.ok(allScopes.every(({ canManageAdmins }) => canManageAdmins));
      const superSelf = await requestRole(staffCookie, otherShivirId, staffEmail, "organizer");
      assert.equal(superSelf.statusCode, 403);
      assert.deepEqual(superSelf.json(), { error: "self_grant" });
      assert.equal((await requestRole(staffCookie, shivirId, "parent@example.test", "organizer")).json().error, "account_not_found");
      assert.equal((await requestRole(staffCookie, shivirId, memberEmail, "super_admin")).statusCode, 400);
      const delegated = await requestRole(staffCookie, shivirId, memberEmail, "shivir_admin");
      assert.equal(delegated.statusCode, 200);
      assert.deepEqual(delegated.json(), { changed: true });
      assert.equal((await call(first, "/auth/session", "GET", undefined, memberCookie)).json().canManageStaff, true);
      const ownScopes = (await call(first, "/admin/shivirs", "GET", undefined, memberCookie)).json().shivirs;
      assert.deepEqual(ownScopes.map(({ id, canManageAdmins }) => ({ id, canManageAdmins })), [{ id: shivirId, canManageAdmins: false }]);
      assert.equal((await call(first, `${shivir}/children`, "GET", undefined, memberCookie)).statusCode, 404);
      assert.equal((await requestRole(memberCookie, otherShivirId, parentEmail, "organizer")).statusCode, 404);
      assert.equal((await requestRole(memberCookie, shivirId, parentEmail, "shivir_admin")).statusCode, 404);
      const adminSelf = await requestRole(memberCookie, shivirId, memberEmail, "organizer");
      assert.equal(adminSelf.statusCode, 403);
      assert.deepEqual(adminSelf.json(), { error: "self_grant" });

      assert.deepEqual((await requestRole(memberCookie, shivirId, parentEmail, "organizer")).json(), { changed: true });
      assert.deepEqual((await requestRole(memberCookie, shivirId, parentEmail, "organizer")).json(), { changed: false });
      assert.equal((await call(first, `${shivir}/children`, "GET", undefined, returningCookie)).statusCode, 200);
      assert.deepEqual((await requestRole(memberCookie, shivirId, parentEmail, "organizer", "revoke")).json(), { changed: true });
      assert.equal((await call(first, `${shivir}/children`, "GET", undefined, returningCookie)).statusCode, 404);
      assert.deepEqual((await call(first, "/parent/children", "GET", undefined, returningCookie)).json().children
        .map(({ childId }) => childId), [childId]);
      assert.deepEqual((await requestRole(staffCookie, shivirId, memberEmail, "shivir_admin", "revoke")).json(), { changed: true });
      assert.equal((await requestRole(memberCookie, shivirId, parentEmail, "organizer")).statusCode, 404);
      const laterInvite = await invite(memberEmail, staffCookie);
      assert.equal((await call(first, "/parent-invitations/claim", "POST", { code: laterInvite }, memberCookie)).statusCode, 204);
      assert.deepEqual((await call(first, "/parent/children", "GET", undefined, memberCookie)).json().children
        .map(({ childId }) => childId), [childId]);
      assert.equal((await call(first, "/auth/session", "GET", undefined, memberCookie)).json().user.id, memberSession.user.id);
      assert.deepEqual((await client.query("SELECT role, action FROM staff_role_changes ORDER BY id")).rows, [
        { role: "shivir_admin", action: "grant" }, { role: "organizer", action: "grant" },
        { role: "organizer", action: "revoke" }, { role: "shivir_admin", action: "revoke" },
      ]);

      await client.query("UPDATE auth_request_limits SET request_count = 120");
      assert.equal((await start("rate-limited@example.invalid")).statusCode, 429);
    } finally {
      await Promise.all([first.close(), second.close(), rotated.close()]);
      await pool.end();
      await client.query(`DROP SCHEMA "${schema}" CASCADE`);
    }
  });
});
