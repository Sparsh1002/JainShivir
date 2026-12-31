import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { test } from "node:test";
import pg from "pg";
import { buildApp } from "../dist/app.js";
import { createAuthService, signupNoticeVersion } from "../dist/auth/service.js";
import { normalizePhone } from "../dist/auth/phone.js";
import { readSmsConfig } from "../dist/auth/sms.js";
import { createChildAccess } from "../dist/children/access.js";
import { createParentLinks } from "../dist/parent-links/service.js";
import { migrate, seed, withDatabase } from "./operations.mjs";

const origin = "https://shivir.example.invalid";
const parentPhone = "+12025550115";
const newPhone = "+12025550116";

test("SMS delivery is off by default and rejects a partial configuration", () => {
  assert.equal(readSmsConfig({}), undefined);
  assert.throws(() => readSmsConfig({ TWILIO_ACCOUNT_SID: "invalid" }), /SMS requires/);
});

test("phone normalization validates national numbering plans and rejects extensions", () => {
  // Sign-in accepts 10-digit national numbers (India default); shorter/longer national lengths are refused.
  assert.equal(normalizePhone("98765 43210"), "+919876543210");
  assert.equal(normalizePhone("+1 202 555 0114"), "+12025550114");
  assert.equal(normalizePhone("+33 6 12 34 56 78"), null);
  assert.equal(normalizePhone("+91 12345"), null);
  assert.equal(normalizePhone("+1 202 555 0114 ext 9"), null);
});

test("phone OTP preserves account access and links only confirmed, current guardian numbers", async () => {
  const schema = `shivir_phone_${randomUUID().replaceAll("-", "")}`;
  await withDatabase(async (client) => {
    await client.query(`CREATE SCHEMA "${schema}"`);
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL || undefined, options: `-c search_path=${schema}` });
    const emailCodes = new Map();
    const phoneCodes = new Map();
    const app = buildApp({
      webOrigins: [origin],
      auth: createAuthService(pool, async (id, code) => { emailCodes.set(id, code); }, {
        mode: "email",
        key: randomBytes(32),
        deliverPhone: async (id, code, phone) => { phoneCodes.set(id, { code, phone }); },
      }),
      childAccess: createChildAccess(pool),
      parentLinks: createParentLinks(pool),
    });
    try {
      await migrate(client, schema);
      await seed(client, schema);
      const request = (url, payload, cookie, method = payload === undefined ? "GET" : "POST") => app.inject({
        method, url, payload, headers: { origin, ...(cookie && { cookie }) },
      });
      const session = async (cookie) => (await request("/auth/session", undefined, cookie)).json();
      const cookieFrom = (response) => {
        assert.equal(response.statusCode, 204);
        const header = response.headers["set-cookie"];
        assert.ok(header?.startsWith("__Host-shivir_session="));
        return header.split(";")[0];
      };
      const phoneLogin = (phone) => request("/auth/phone/otp/start", { phone });
      const startLink = (cookie, phone = newPhone) => request("/auth/phone/link/start", { phone }, cookie);
      const verifyLink = (cookie, challengeId, code) => request("/auth/phone/link/verify", { challengeId, code }, cookie);
      const verify = (challengeId, code) => request("/auth/otp/verify", { challengeId, code });
      const challenge = (response) => {
        assert.equal(response.statusCode, 202);
        assert.ok(response.json().retryAfterSeconds >= 60);
        return response.json().challengeId;
      };
      const letResend = (phone) => client.query(
        "UPDATE auth_otp_challenges SET resend_after = now() - interval '1 second' WHERE destination = $1", [phone],
      );

      assert.equal((await session()).phoneEnabled, true);
      assert.equal((await phoneLogin("not-a-phone")).statusCode, 400);
      assert.equal((await phoneLogin(9876543210)).statusCode, 400);
      assert.equal((await request("/auth/otp/start", { email: "broken@example" })).statusCode, 400);
      assert.equal((await request("/auth/registration/start", {
        email: "phone-member@example.invalid", displayName: 123, adultConfirmed: true, noticeVersion: signupNoticeVersion,
      })).statusCode, 400);
      const unknown = challenge(await phoneLogin("+12025550119"));
      assert.ok(!phoneCodes.has(unknown));
      const parentOtp = challenge(await phoneLogin("+1 (202) 555-0115"));
      assert.equal(phoneCodes.get(parentOtp).phone, parentPhone);
      assert.equal((await verify(parentOtp, 123456)).statusCode, 400);
      assert.equal((await phoneLogin(parentPhone)).statusCode, 429);
      const parentCookie = cookieFrom(await verify(parentOtp, phoneCodes.get(parentOtp).code));
      assert.equal((await session(parentCookie)).user.displayName, "Sample Parent");
      assert.equal((await session(parentCookie)).phoneLinked, true);
      const { children } = (await request("/parent/children", undefined, parentCookie)).json();
      assert.equal(children.length, 1);
      assert.equal((await request("/shivirs")).statusCode, 401);
      const emailOtp = challenge(await request("/auth/otp/start", { email: "parent@example.test", role: "organizer" }));
      const emailCookie = cookieFrom(await verify(emailOtp, emailCodes.get(emailOtp)));
      assert.equal((await session(emailCookie)).user.id, (await session(parentCookie)).user.id);
      const phoneScopes = (await request("/shivirs", undefined, parentCookie)).json().shivirs;
      assert.deepEqual((await request("/shivirs", undefined, emailCookie)).json().shivirs, phoneScopes);
      assert.deepEqual(phoneScopes.map(({ roles }) => roles), [["parent"]]);
      assert.equal((await request(`/shivirs/${phoneScopes[0].id}/children`, undefined, emailCookie)).statusCode, 404);
      assert.equal((await startLink()).statusCode, 401);
      assert.deepEqual((await startLink(parentCookie)).json(), { error: "email_reauth_required" });

      async function signup(email) {
        const otp = challenge(await request("/auth/registration/start", {
          email, displayName: "Pilot Phone", birthDate: "1990-01-01", adultConfirmed: true, noticeVersion: signupNoticeVersion,
        }));
        return cookieFrom(await verify(otp, emailCodes.get(otp)));
      }

      const memberCookie = await signup("phone-member@example.invalid");
      const otherCookie = await signup("other-member@example.invalid");
      const original = await session(memberCookie);
      assert.equal(original.phoneLinked, false);
      await letResend(parentPhone);
      const beforeTaken = phoneCodes.size;
      assert.deepEqual((await startLink(memberCookie, parentPhone)).json(), { error: "contact_taken" });
      assert.equal(phoneCodes.size, beforeTaken, "taken numbers must not send a code");

      const linking = challenge(await startLink(memberCookie));
      const code = phoneCodes.get(linking).code;
      assert.equal((await verify(linking, code)).statusCode, 401);
      assert.equal((await verifyLink(otherCookie, linking, code)).statusCode, 401);
      assert.equal((await verifyLink(memberCookie, linking, code)).statusCode, 204);
      assert.equal((await verifyLink(memberCookie, linking, code)).statusCode, 401);
      assert.equal((await session(memberCookie)).phoneLinked, true);

      await letResend(newPhone);
      const memberOtp = challenge(await phoneLogin(newPhone));
      const memberByPhone = cookieFrom(await verify(memberOtp, phoneCodes.get(memberOtp).code));
      assert.equal((await session(memberByPhone)).user.id, original.user.id);
      assert.deepEqual((await request("/shivirs", undefined, memberByPhone)).json(), { shivirs: [] });

      const organizerOTP = challenge(await request("/auth/otp/start", { email: "organizer@example.test" }));
      const organizer = cookieFrom(await verify(organizerOTP, emailCodes.get(organizerOTP)));
      const shivir = `/shivirs/${phoneScopes[0].id}`;
      const add = (name, phone, cookie = organizer, confirmed = true) => request(`${shivir}/children`, {
        displayName: name, requestId: randomUUID(), parentPhone: phone,
        ...(confirmed && { parentPhoneConfirmed: true }),
      }, cookie);
      assert.equal((await add("Unconfirmed", newPhone, organizer, false)).statusCode, 400);
      assert.equal((await add("Out of scope", newPhone, memberByPhone)).statusCode, 404);
      const firstRegistration = await add("Phone Child A", newPhone);
      const secondRegistration = await add("Phone Child B", newPhone);
      assert.equal(firstRegistration.statusCode, 201);
      assert.equal(secondRegistration.statusCode, 201);
      const firstChild = firstRegistration.json().child.id;
      const secondChild = secondRegistration.json().child.id;
      const elsewhere = (await add("Somebody Else", "+12025550118")).json().child.id;
      const history = (child) => `/parent${shivir}/children/${child}/summary`;
      // The number was verified before the child was registered, so nobody has to sign in again.
      assert.equal((await request(history(firstChild), undefined, memberByPhone)).statusCode, 200);

      await letResend(newPhone);
      const nextOtp = challenge(await phoneLogin(newPhone));
      const parentWithChildren = cookieFrom(await verify(nextOtp, phoneCodes.get(nextOtp).code));
      const linked = (await request("/parent/children", undefined, parentWithChildren)).json().children;
      assert.deepEqual(linked.map(({ childId }) => childId), [firstChild, secondChild]);
      assert.ok(linked.every((child) => !("parentPhone" in child)));
      assert.equal((await request(history(elsewhere), undefined, parentWithChildren)).statusCode, 404);
      assert.deepEqual((await request("/shivirs", undefined, parentWithChildren)).json().shivirs[0].roles, ["parent"]);
      assert.equal((await request(history(firstChild), undefined, parentWithChildren)).statusCode, 200);
      assert.equal((await request(`${shivir}/children/${firstChild}/parent-phone`, { parentPhone: null }, parentWithChildren, "PATCH")).statusCode, 404);

      const replacementPhone = "+12025550117";
      const update = (child, parentPhone) => request(`${shivir}/children/${child}/parent-phone`, {
        parentPhone, ...(parentPhone && { parentPhoneConfirmed: true }),
      }, organizer, "PATCH");
      assert.equal((await update(firstChild, newPhone)).statusCode, 204);
      assert.equal((await request(history(firstChild), undefined, parentWithChildren)).statusCode, 200);
      assert.equal((await update(firstChild, replacementPhone)).statusCode, 204);
      assert.equal((await request(history(firstChild), undefined, parentWithChildren)).statusCode, 404);
      assert.equal((await request(history(secondChild), undefined, parentWithChildren)).statusCode, 200);
      assert.equal((await update(secondChild, null)).statusCode, 204);
      assert.equal((await request(history(secondChild), undefined, parentWithChildren)).statusCode, 404);

      const registerByPhone = (birthDate) => request("/auth/registration/start", {
        phone: replacementPhone, displayName: "Pilot Phone Parent", birthDate,
        adultConfirmed: true, noticeVersion: signupNoticeVersion,
      });
      assert.equal((await registerByPhone("2020-12-01")).statusCode, 400);
      assert.equal((await registerByPhone("1990-02-31")).statusCode, 400);
      const newParentOtp = challenge(await registerByPhone("1990-02-28"));
      assert.equal((await client.query("SELECT 1 FROM auth_phone_identities WHERE phone = $1", [replacementPhone])).rowCount, 0);
      const newParent = cookieFrom(await verify(newParentOtp, phoneCodes.get(newParentOtp).code));
      assert.equal((await request(history(firstChild), undefined, newParent)).statusCode, 200);
      assert.equal((await request(`${shivir}/children`, undefined, newParent)).statusCode, 404);
      assert.deepEqual((await request("/parent/children", undefined, newParent)).json().children.map(({ childId }) => childId), [firstChild]);
      const newSession = await session(newParent);
      assert.ok(!("birthDate" in newSession.user));
      assert.equal((await client.query("SELECT birth_date::text AS dob FROM accounts WHERE id = $1", [newSession.user.id])).rows[0].dob, "1990-02-28");
    } finally {
      await app.close();
      await pool.end();
      await client.query(`DROP SCHEMA "${schema}" CASCADE`);
    }
  });
});
