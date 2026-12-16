import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import pg from "pg";
import { buildApp } from "../dist/app.js";
import { localAuthEnabled, localDelivery } from "../dist/auth/local.js";
import { createAuthService } from "../dist/auth/service.js";
import { createChildAccess } from "../dist/children/access.js";
import { createParentLinks } from "../dist/parent-links/service.js";
import { migrate, seed, withDatabase } from "./operations.mjs";

const origin = "http://localhost:3000";
const parent = "parent@example.test";
const organizer = "organizer@example.test";
const organizerId = "20000000-0000-4000-8000-000000000001";
const firstShivir = "10000000-0000-4000-8000-000000000001";
const otherShivir = "10000000-0000-4000-8000-000000000002";
const linkedChild = "30000000-0000-4000-8000-000000000001";
const otherChild = "30000000-0000-4000-8000-000000000002";
const childPath = (shivirId, childId) => `/shivirs/${shivirId}/children/${childId}`;

test("local auth can only be enabled with a database on loopback outside production", () => {
  const local = { SHIVIR_AUTH_MODE: "local" };
  assert.equal(localAuthEnabled({}, "127.0.0.1", [origin], true), false);
  assert.equal(localAuthEnabled(local, "127.0.0.1", [origin], true), true);
  assert.throws(() => localAuthEnabled({ ...local, NODE_ENV: "production" }, "127.0.0.1", [origin], true));
  assert.throws(() => localAuthEnabled(local, "0.0.0.0", [origin], true));
  assert.throws(() => localAuthEnabled(local, "127.0.0.1", ["https://other.invalid"], true));
  assert.throws(() => localAuthEnabled(local, "127.0.0.1", [origin], false));
});

test("local OTP, scoped child registration, and one-time parent linking", async () => {
  const schema = `shivir_auth_${randomUUID().replaceAll("-", "")}`;
  const outbox = await mkdtemp(join(tmpdir(), "shivir-otp-test-"));

  try {
    await withDatabase(async (client) => {
      await client.query(`CREATE SCHEMA "${schema}"`);
      const pool = new pg.Pool({
        connectionString: process.env.DATABASE_URL || undefined,
        options: `-c search_path=${schema}`,
      });
      const app = buildApp({
        webOrigins: [origin],
        auth: createAuthService(pool, localDelivery(outbox)),
        childAccess: createChildAccess(pool),
        parentLinks: createParentLinks(pool),
      });
      try {
        await migrate(client, schema);
        await seed(client, schema);
        const { rows: [{ id: unlinkedChild }] } = await client.query(
          "INSERT INTO children (shivir_id, display_name) VALUES ($1, 'Unlinked Demo Child') RETURNING id",
          [firstShivir],
        );
        await client.query(
          "INSERT INTO memberships (shivir_id, account_id, role) VALUES ($1, $2, 'parent')",
          [otherShivir, organizerId],
        );
        await client.query(
          "INSERT INTO parent_child_links (shivir_id, child_id, parent_account_id) VALUES ($1, $2, $3)",
          [otherShivir, otherChild, organizerId],
        );

        const request = (url, payload, headers = {}) => app.inject({
          method: "POST",
          url: `/auth/${url}`,
          headers: { origin, ...headers },
          payload,
        });
        const session = (cookie) => app.inject({
          url: "/auth/session",
          headers: { origin, ...(cookie && { cookie }) },
        });
        const scoped = (url, cookie, payload, requestOrigin = origin) => app.inject({
          method: payload ? "PATCH" : "GET",
          url,
          headers: { origin: requestOrigin, ...(cookie && { cookie }) },
          payload,
        });
        const rosterPath = (shivirId) => `/shivirs/${shivirId}/children`;
        const register = (shivirId, cookie, payload, requestOrigin = origin) => app.inject({
          method: "POST",
          url: rosterPath(shivirId),
          headers: { origin: requestOrigin, ...(cookie && { cookie }) },
          payload,
        });
        const invite = (path, cookie, parentEmail, requestOrigin = origin) => app.inject({
          method: "POST",
          url: `${path}/parent-invitations`,
          headers: { origin: requestOrigin, ...(cookie && { cookie }) },
          payload: { parentEmail },
        });
        const redeem = (code, cookie, requestOrigin = origin) => app.inject({
          method: "POST",
          url: "/parent-invitations/claim",
          headers: { origin: requestOrigin, ...(cookie && { cookie }) },
          payload: { code },
        });
        const start = (email) => request("otp/start", { email });
        const verify = (id, code) => request("otp/verify", { challengeId: id, code });
        const issue = async (email) => {
          const response = await start(email);
          assert.equal(response.statusCode, 202);
          assert.ok(response.json().retryAfterSeconds >= 60);
          const id = response.json().challengeId;
          assert.match(id, /^[\da-f-]{36}$/);
          const code = (await readFile(join(outbox, `${id}.txt`), "utf8")).trim();
          assert.ok(/^\d{6}$/.test(code));
          return { id, code };
        };
        const ageSend = () => client.query(
          "UPDATE auth_otp_challenges SET resend_after = clock_timestamp() - interval '1 second' WHERE destination = $1",
          [organizer],
        );

        assert.equal((await request("otp/start", { email: parent }, { origin: "http://other.invalid" })).statusCode, 403);
        assert.equal((await start("parent@example.com")).statusCode, 400);
        const unknown = await start("unknown@example.test");
        assert.equal(unknown.statusCode, 202);
        assert.deepEqual(await readdir(outbox), []);
        assert.equal((await start("unknown@example.test")).statusCode, 429);

        const first = await issue("  PARENT@EXAMPLE.TEST  ");
        assert.equal((await start(parent)).statusCode, 429);
        assert.deepEqual((await session()).json(), { user: null });
        const attempts = await Promise.all([verify(first.id, first.code), verify(first.id, first.code)]);
        assert.deepEqual(attempts.map((r) => r.statusCode).sort(), [204, 401]);
        const success = attempts.find((r) => r.statusCode === 204);
        const header = success.headers["set-cookie"];
        assert.ok(typeof header === "string" && header.includes("HttpOnly") && header.includes("SameSite=Strict"));
        const cookie = header.split(";")[0];
        const signedIn = await session(cookie);
        assert.equal(signedIn.headers["access-control-allow-credentials"], "true");
        assert.equal(signedIn.json().user.displayName, "Sample Parent");

        const localPath = childPath(firstShivir, linkedChild);
        const foreignPath = childPath(otherShivir, otherChild);
        const missing = await scoped(childPath(firstShivir, randomUUID()), cookie);
        const denied = async (response) => {
          const result = await response;
          assert.equal(missing.statusCode, 404);
          assert.equal(result.statusCode, 404);
          assert.deepEqual(result.json(), missing.json());
        };
        assert.equal((await scoped(localPath)).statusCode, 401);
        const parentShivirs = await scoped("/shivirs", cookie);
        assert.equal(parentShivirs.headers["cache-control"], "no-store");
        assert.deepEqual(parentShivirs.json().shivirs.map(({ id, roles }) => [id, roles]), [[firstShivir, ["parent"]]]);
        assert.equal((await scoped(localPath, cookie)).json().child.displayName, "Sample Child One");
        await denied(scoped(childPath(firstShivir, unlinkedChild), cookie));
        await denied(scoped(foreignPath, cookie));
        await denied(scoped(localPath, cookie, { displayName: "Parent edit" }));
        await denied(scoped(foreignPath, cookie, { displayName: "Parent edit" }));
        await denied(scoped(rosterPath(firstShivir), cookie));
        await denied(invite(localPath, cookie, parent));
        const originalLinks = await scoped("/parent/children", cookie);
        assert.deepEqual(originalLinks.json().children.map(({ childId }) => childId), [linkedChild]);
        const sampleRegistration = { requestId: randomUUID(), displayName: "New Demo Child" };
        assert.equal((await register(firstShivir, undefined, sampleRegistration)).statusCode, 401);
        await denied(register(firstShivir, cookie, sampleRegistration));

        assert.equal((await request("sign-out", undefined, { cookie, origin: "http://other.invalid" })).statusCode, 403);
        assert.equal((await request("sign-out", undefined, { cookie })).statusCode, 204);
        assert.deepEqual((await session(cookie)).json(), { user: null });
        assert.equal((await scoped(localPath, cookie)).statusCode, 401);

        const expired = await issue(organizer);
        await client.query("UPDATE auth_otp_challenges SET expires_at = now() - interval '1 second' WHERE id = $1", [expired.id]);
        assert.equal((await verify(expired.id, expired.code)).statusCode, 401);
        await ageSend();
        const limited = await issue(organizer);
        const wrong = limited.code === "000000" ? "999999" : "000000";
        for (let attempt = 0; attempt < 5; attempt++) {
          assert.equal((await verify(limited.id, wrong)).statusCode, 401);
        }
        assert.equal((await verify(limited.id, limited.code)).statusCode, 401);

        for (let send = 3; send <= 5; send++) {
          await ageSend();
          await issue(organizer);
        }
        await ageSend();
        assert.equal((await start(organizer)).statusCode, 429);
        await client.query("UPDATE auth_otp_challenges SET window_started_at = now() - interval '16 minutes' WHERE destination = $1", [organizer]);
        const newest = await issue(organizer);
        const login = await verify(newest.id, newest.code);
        assert.equal(login.statusCode, 204);
        const expiringCookie = login.headers["set-cookie"].split(";")[0];
        assert.equal((await session(expiringCookie)).json().user.displayName, "Sample Organizer");
        const organizerShivirs = (await scoped("/shivirs", expiringCookie)).json().shivirs;
        const roles = Object.fromEntries(organizerShivirs.map(({ id, roles }) => [id, roles]));
        assert.deepEqual(roles, { [firstShivir]: ["organizer"], [otherShivir]: ["parent"] });
        assert.equal((await scoped(childPath(firstShivir, unlinkedChild), expiringCookie)).statusCode, 200);
        assert.equal((await scoped(foreignPath, expiringCookie)).statusCode, 200);
        await denied(scoped(childPath(firstShivir, otherChild), expiringCookie));
        await denied(scoped(foreignPath, expiringCookie, { displayName: "Outside edit" }));
        await denied(scoped(childPath(firstShivir, otherChild), expiringCookie, { displayName: "Incorrect scope" }));
        assert.equal((await scoped(localPath, expiringCookie, { displayName: "Outside origin" }, "http://other.invalid")).statusCode, 403);
        const preflight = await app.inject({
          method: "OPTIONS",
          url: localPath,
          headers: { origin, "access-control-request-method": "PATCH", "access-control-request-headers": "content-type" },
        });
        assert.equal(preflight.statusCode, 204);
        assert.match(preflight.headers["access-control-allow-methods"], /\bPATCH\b/);
        assert.equal((await scoped(localPath, expiringCookie, { displayName: "  " })).statusCode, 400);
        assert.equal((await scoped("/shivirs/not-a-uuid/children/not-a-uuid", expiringCookie)).statusCode, 400);
        const updated = await scoped(localPath, expiringCookie, { displayName: "  Updated Demo Child  " });
        assert.equal(updated.statusCode, 200);
        assert.deepEqual(updated.json().child, { id: linkedChild, shivirId: firstShivir, displayName: "Updated Demo Child" });
        assert.equal((await scoped(localPath, expiringCookie)).json().child.displayName, "Updated Demo Child");
        assert.equal((await scoped(foreignPath, expiringCookie)).json().child.displayName, "Sample Child Two");

        const roster = rosterPath(firstShivir);
        const list = (query = "") => scoped(`${roster}${query}`, expiringCookie);
        const create = (payload) => register(firstShivir, expiringCookie, payload);
        await denied(scoped(rosterPath(otherShivir), expiringCookie));
        await denied(register(otherShivir, expiringCookie, sampleRegistration));
        assert.equal((await register(firstShivir, expiringCookie, sampleRegistration, "http://other.invalid")).statusCode, 403);
        assert.equal((await create({ ...sampleRegistration, displayName: "   " })).statusCode, 400);
        assert.equal((await create({ ...sampleRegistration, displayName: 123 })).statusCode, 400);
        assert.equal((await create({ ...sampleRegistration, displayName: "a\0b" })).statusCode, 400);
        assert.equal((await create({ ...sampleRegistration, displayName: "x".repeat(121) })).statusCode, 400);
        assert.equal((await create({ ...sampleRegistration, requestId: "invalid" })).statusCode, 400);
        assert.equal((await create({ ...sampleRegistration, allowSameName: "true" })).statusCode, 400);
        assert.equal((await list("?offset=-1")).statusCode, 400);

        const match = await create({ ...sampleRegistration, displayName: " updated   DEMO child " });
        assert.equal(match.statusCode, 409);
        assert.deepEqual(match.json(), { error: "same_name" });
        const confirmedBody = { ...sampleRegistration, displayName: "Updated Demo Child", allowSameName: true };
        const confirmed = await create(confirmedBody);
        assert.equal(confirmed.statusCode, 201);
        const replay = await create({ ...confirmedBody, allowSameName: false });
        assert.equal(replay.statusCode, 200);
        assert.deepEqual(replay.json(), confirmed.json());
        assert.equal((await list("?search=UPDATED")).json().children.length, 2);
        assert.deepEqual((await list("?search=missing")).json(), { children: [], nextOffset: null });
        assert.equal((await create({ requestId: randomUUID(), displayName: "Sample Child Two" })).statusCode, 201);

        const concurrent = { requestId: randomUUID(), displayName: "समान नाम" };
        const submissions = await Promise.all([
          create(concurrent),
          create({ ...concurrent, requestId: randomUUID() }),
          create(concurrent),
        ]);
        assert.equal(submissions.filter((response) => response.statusCode === 201).length, 1);
        assert.ok(submissions.every((response) => [200, 201, 409].includes(response.statusCode)));
        assert.equal((await list(`?search=${encodeURIComponent(concurrent.displayName)}`)).json().children.length, 1);

        await client.query(`
          INSERT INTO children (shivir_id, display_name)
          SELECT $1, 'Paging Child ' || lpad(number::text, 2, '0')
          FROM generate_series(1, 32) AS number
        `, [firstShivir]);
        const firstPage = (await list("?search=paging")).json();
        const secondPage = (await list(`?search=paging&offset=${firstPage.nextOffset}`)).json();
        assert.equal(firstPage.nextOffset, 30);
        assert.equal(secondPage.nextOffset, null);
        assert.equal(new Set([...firstPage.children, ...secondPage.children].map(({ id }) => id)).size, 32);

        const invitedEmail = "second-parent@example.test";
        const { rows: [{ id: invitedAccount }] } = await client.query(
          "INSERT INTO accounts (display_name) VALUES ('Second Demo Parent') RETURNING id",
        );
        await client.query("INSERT INTO auth_email_identities (email, account_id) VALUES ($1, $2)", [invitedEmail, invitedAccount]);
        const verification = await issue(invitedEmail);
        const invitedLogin = await verify(verification.id, verification.code);
        assert.equal(invitedLogin.statusCode, 204);
        const invitedCookie = invitedLogin.headers["set-cookie"].split(";")[0];
        const linkedPath = childPath(firstShivir, unlinkedChild);
        assert.equal((await scoped("/parent/children")).statusCode, 401);
        assert.equal((await invite(linkedPath, undefined, invitedEmail)).statusCode, 401);
        assert.equal((await invite(linkedPath, expiringCookie, invitedEmail, "http://other.invalid")).statusCode, 403);
        assert.equal((await invite(linkedPath, expiringCookie, "parent@example.com")).statusCode, 400);
        await denied(invite(foreignPath, expiringCookie, invitedEmail));
        await denied(invite(childPath(firstShivir, otherChild), expiringCookie, invitedEmail));
        await denied(scoped(linkedPath, invitedCookie));
        assert.deepEqual((await scoped("/parent/children", invitedCookie)).json(), { children: [] });
        assert.deepEqual((await scoped("/shivirs", invitedCookie)).json(), { shivirs: [] });

        const issueInvitation = async () => {
          const response = await invite(linkedPath, expiringCookie, "  SECOND-PARENT@EXAMPLE.TEST  ");
          assert.equal(response.statusCode, 201);
          assert.equal(response.headers["cache-control"], "no-store");
          const data = response.json();
          assert.ok(/^[A-Za-z0-9_-]{43}$/.test(data.code));
          assert.ok(Date.parse(data.expiresAt) > Date.now());
          return data.code;
        };
        const expiredInvitation = await issueInvitation();
        await client.query(
          "UPDATE parent_invitations SET expires_at = now() - interval '1 second' WHERE code_hash = $1",
          [createHash("sha256").update(expiredInvitation).digest()],
        );
        const expiredClaim = await redeem(expiredInvitation, invitedCookie);
        const unknownClaim = await redeem(randomBytes(32).toString("base64url"), invitedCookie);
        assert.equal(expiredClaim.statusCode, 404);
        assert.equal(unknownClaim.statusCode, 404);
        assert.deepEqual(expiredClaim.json(), unknownClaim.json());
        assert.equal((await redeem("malformed", invitedCookie)).statusCode, 400);

        const code = await issueInvitation();
        assert.equal((await redeem(code)).statusCode, 401);
        assert.equal((await redeem(code, invitedCookie, "http://other.invalid")).statusCode, 403);
        const wrongIdentity = await redeem(code, expiringCookie);
        assert.equal(wrongIdentity.statusCode, 404);
        assert.deepEqual(wrongIdentity.json(), unknownClaim.json());
        const parallelClaims = await Promise.all([redeem(code, invitedCookie), redeem(code, invitedCookie)]);
        assert.deepEqual(parallelClaims.map(({ statusCode }) => statusCode).sort(), [204, 404]);
        const repeatedClaim = await redeem(code, invitedCookie);
        assert.equal(repeatedClaim.statusCode, 404);
        assert.deepEqual(repeatedClaim.json(), unknownClaim.json());
        assert.equal((await redeem(await issueInvitation(), invitedCookie)).statusCode, 204);
        const linkedResponse = await scoped("/parent/children", invitedCookie);
        assert.equal(linkedResponse.headers["cache-control"], "no-store");
        assert.deepEqual(linkedResponse.json().children.map(({ shivirId, childId }) => [shivirId, childId]), [[firstShivir, unlinkedChild]]);
        assert.deepEqual((await scoped("/shivirs", invitedCookie)).json().shivirs.map(({ id, roles }) => [id, roles]), [[firstShivir, ["parent"]]]);
        assert.equal((await scoped(linkedPath, invitedCookie)).statusCode, 200);
        await denied(scoped(localPath, invitedCookie));
        await denied(scoped(foreignPath, invitedCookie));
        await denied(scoped(linkedPath, invitedCookie, { displayName: "Parent edit" }));

        await client.query("DELETE FROM memberships WHERE shivir_id = $1 AND account_id = $2 AND role = 'organizer'", [firstShivir, organizerId]);
        await denied(scoped(localPath, expiringCookie));
        await denied(scoped(localPath, expiringCookie, { displayName: "Revoked organizer edit" }));
        await denied(list());
        await denied(create(sampleRegistration));
        await denied(invite(linkedPath, expiringCookie, invitedEmail));
        await client.query("UPDATE auth_sessions SET expires_at = now() - interval '1 second'");
        assert.deepEqual((await session(expiringCookie)).json(), { user: null });
        assert.equal((await scoped(foreignPath, expiringCookie)).statusCode, 401);
      } finally {
        await app.close();
        await pool.end();
        await client.query(`DROP SCHEMA "${schema}" CASCADE`);
      }
    });
  } finally {
    await rm(outbox, { recursive: true, force: true });
  }
});
