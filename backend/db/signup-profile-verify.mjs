import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { test } from "node:test";
import pg from "pg";
import { buildApp } from "../dist/app.js";
import { fixedDemoOtpEnabled } from "../dist/auth/local.js";
import { createAuthService, signupNoticeVersion } from "../dist/auth/service.js";
import { createChildAccess } from "../dist/children/access.js";
import { migrate, seed, withDatabase } from "./operations.mjs";

const local = "http://127.0.0.1:3000";
const staging = "https://shivir.example.invalid";
const fields = {
  displayName: "Sample Profile", birthDate: "1995-04-12", avatar: "young-home-2-white-plain", state: "MH", city: "Pune",
  adultConfirmed: true, noticeVersion: signupNoticeVersion,
};

test("the fixed OTP is opt-in and limited to a named loopback demo database outside production", () => {
  const env = { SHIVIR_AUTH_MODE: "local", SHIVIR_DEMO_FIXED_OTP: "1", PGHOST: "127.0.0.1", PGDATABASE: "shivir_demo_test" };
  assert.equal(fixedDemoOtpEnabled({}, "127.0.0.1", [local]), false);
  assert.equal(fixedDemoOtpEnabled(env, "127.0.0.1", [local]), true);
  for (const unsafe of [
    { NODE_ENV: "production" }, { SHIVIR_AUTH_MODE: "email" }, { PGDATABASE: "shivir" }, { DATABASE_URL: "postgres:///shivir" },
  ]) {
    assert.throws(() => fixedDemoOtpEnabled({ ...env, ...unsafe }, "127.0.0.1", [local]));
  }
  assert.throws(() => fixedDemoOtpEnabled(env, "0.0.0.0", [local]));
  assert.throws(() => fixedDemoOtpEnabled(env, "127.0.0.1", [staging]));
});

test("contact verification grants only a one-use profile step; secondary contacts never grant login", async () => {
  const schema = `shivir_signup_${randomUUID().replaceAll("-", "")}`;
  await withDatabase(async (client) => {
    await client.query(`CREATE SCHEMA "${schema}"`);
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL || undefined, options: `-c search_path=${schema}` });
    const inbox = new Map();
    const deliver = async (id, code) => { inbox.set(id, code); };
    const demo = buildApp({
      webOrigins: [local], auth: createAuthService(pool, deliver, { fixedDemoOtp: true, deliverPhone: deliver }),
      childAccess: createChildAccess(pool),
    });
    const real = buildApp({
      webOrigins: [staging], auth: createAuthService(pool, deliver, { mode: "email", key: randomBytes(32) }),
    });
    const request = (url, payload, cookie, useDemo = true) => (useDemo ? demo : real).inject({
      url, payload, method: payload === undefined ? "GET" : "POST",
      headers: { origin: useDemo ? local : staging, ...(cookie && { cookie }) },
    });
    const cookieFrom = (response, name) => {
      const headers = [response.headers["set-cookie"]].flat();
      const item = headers.find((header) => header?.startsWith(`${name}=`));
      assert.ok(item?.includes("HttpOnly"));
      return item.split(";")[0];
    };
    const start = (contact, useDemo = true) => request("/auth/registration/contact/start", contact, undefined, useDemo);
    const verify = (id, code, useDemo = true) => request("/auth/otp/verify", { challengeId: id, code }, undefined, useDemo);
    const finish = (cookie, payload) => request("/auth/registration/profile", payload, cookie);
    async function demoProof(contact) {
      const result = await start(contact);
      assert.equal(result.statusCode, 202);
      const id = result.json().challengeId;
      assert.equal(inbox.has(id), false);
      assert.equal((await verify(id, "111111")).statusCode, 401);
      const verified = await verify(id, "000000");
      assert.equal(verified.statusCode, 200);
      assert.deepEqual(verified.json(), { next: "profile" });
      assert.equal((await verify(id, "000000")).statusCode, 401);
      return cookieFrom(verified, "shivir_signup");
    }

    try {
      await migrate(client, schema);
      await seed(client, schema);
      assert.equal((await request("/auth/session")).json().demoOtp, "000000");
      assert.equal((await request("/auth/session", undefined, undefined, false)).json().demoOtp, undefined);
      const { states } = (await request("/auth/registration/locations")).json();
      assert.equal(states.length, 36);
      assert.ok((await request("/auth/registration/locations?state=MH")).json().cities.includes("Pune"));
      assert.equal((await request("/auth/registration/locations?state=ZZ")).statusCode, 400);
      assert.equal((await start({ email: "broken" })).statusCode, 400);
      assert.equal((await start({ email: "tester@example.invalid", phone: "+12025550114" })).statusCode, 400);

      const email = "profile-demo@example.invalid";
      const secondaryPhone = "+12025550117";
      const proof = await demoProof({ email });
      assert.equal((await request("/auth/session", undefined, proof)).json().user, null);
      assert.equal((await request("/shivirs", undefined, proof)).statusCode, 401);
      assert.equal((await client.query("SELECT 1 FROM auth_email_identities WHERE email = $1", [email])).rowCount, 0);
      assert.equal((await finish(undefined, { ...fields, contactPhone: secondaryPhone })).statusCode, 401);
      assert.equal((await finish(proof, fields)).json().error, "contact_required");
      assert.equal((await finish(proof, { ...fields, birthDate: `${new Date().getFullYear() - 17}-01-01` })).json().error, "invalid_birth_date");
      assert.equal((await finish(proof, { ...fields, avatar: "dadaji" })).json().error, "invalid_avatar");
      assert.equal((await finish(proof, { ...fields, state: "DL" })).json().error, "invalid_location");
      assert.equal((await finish(proof, { ...fields, adultConfirmed: false })).json().error, "signup_notice_required");
      const signedIn = await finish(proof, { ...fields, contactPhone: secondaryPhone });
      assert.equal(signedIn.statusCode, 204);
      assert.equal((await finish(proof, { ...fields, contactPhone: secondaryPhone })).statusCode, 401);
      const session = cookieFrom(signedIn, "shivir_session");
      const viewer = (await request("/auth/session", undefined, session)).json();
      assert.equal(viewer.user.displayName, fields.displayName);
      assert.equal(viewer.phoneLinked, false);
      const { rows: [saved] } = await client.query(`
        SELECT p.avatar, a.birth_date::text, p.state_code, p.city, p.contact_phone FROM account_profiles p JOIN accounts a ON a.id = p.account_id WHERE p.account_id = $1
      `, [viewer.user.id]);
      assert.deepEqual(saved, { avatar: fields.avatar, birth_date: fields.birthDate, state_code: "MH", city: "Pune", contact_phone: secondaryPhone });
      const fakeLogin = await request("/auth/phone/otp/start", { phone: secondaryPhone });
      assert.equal((await verify(fakeLogin.json().challengeId, "000000")).statusCode, 401);

      const phone = "+12025550118";
      const organizerStart = await start({ email: "organizer@example.test" });
      const organizer = cookieFrom(await verify(organizerStart.json().challengeId, "000000"), "shivir_session");
      const { shivirs: [shivir] } = (await request("/shivirs", undefined, organizer)).json();
      const childPath = `/shivirs/${shivir.id}/children`;
      const added = await request(childPath, {
        displayName: "Sample Phone Child", requestId: randomUUID(), parentPhone: phone, parentPhoneConfirmed: true,
      }, organizer);
      assert.equal(added.statusCode, 201);
      const phoneProof = await demoProof({ phone });
      const fromPhone = await finish(phoneProof, { ...fields, contactEmail: email });
      assert.equal(fromPhone.statusCode, 204);
      const phoneUser = (await request("/auth/session", undefined, cookieFrom(fromPhone, "shivir_session"))).json().user;
      assert.notEqual(phoneUser.id, viewer.user.id);
      assert.equal((await client.query("SELECT 1 FROM auth_email_identities WHERE account_id = $1", [phoneUser.id])).rowCount, 0);
      assert.deepEqual((await request("/shivirs", undefined, cookieFrom(fromPhone, "shivir_session"))).json().shivirs
        .map(({ roles }) => roles), [["parent"]]);

      const noEmail = await demoProof({ phone: "+12025550119" });
      assert.equal((await finish(noEmail, fields)).statusCode, 204);
      const expired = await demoProof({ email: "expired-profile@example.invalid" });
      await client.query("UPDATE auth_otp_challenges SET profile_expires_at = now() - interval '1 second' WHERE destination = 'expired-profile@example.invalid'");
      assert.equal((await finish(expired, { ...fields, contactPhone: secondaryPhone })).statusCode, 401);

      const existing = await start({ email: "parent@example.test" });
      assert.equal((await verify(existing.json().challengeId, "000000")).statusCode, 204);
      const realStart = await start({ email: "live-profile@example.invalid" }, false);
      assert.equal(realStart.statusCode, 202);
      const id = realStart.json().challengeId;
      assert.match(inbox.get(id), /^\d{6}$/);
      const realVerified = await verify(id, inbox.get(id), false);
      assert.deepEqual(realVerified.json(), { next: "profile" });
      assert.match([realVerified.headers["set-cookie"]].flat()[0], /^__Host-shivir_signup=.*Secure/i);
    } finally {
      await Promise.all([demo.close(), real.close()]);
      await pool.end();
      await client.query(`DROP SCHEMA "${schema}" CASCADE`);
    }
  });
});
