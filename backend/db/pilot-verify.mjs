import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import pg from "pg";
import { buildApp } from "../dist/app.js";
import { createAttendance } from "../dist/attendance/service.js";
import { localDelivery } from "../dist/auth/local.js";
import { createAuthService } from "../dist/auth/service.js";
import { createChildAccess } from "../dist/children/access.js";
import { createParentLinks } from "../dist/parent-links/service.js";
import { createTap } from "../dist/tap/service.js";
import { migrate, seed, withDatabase } from "./operations.mjs";

const origin = "http://127.0.0.1:3000";
const parentEmail = "parent@example.test";
const pilotDate = "2026-12-09";

test("pilot journey: demo login, child registration, interrupted save, and parent access over HTTP", async () => {
  const schema = `shivir_pilot_${randomUUID().replaceAll("-", "")}`;
  const inbox = await mkdtemp(join(tmpdir(), "shivir-pilot-otp-"));
  try {
    await withDatabase(async (client) => {
      await client.query(`CREATE SCHEMA "${schema}"`);
      const pool = new pg.Pool({
        connectionString: process.env.DATABASE_URL || undefined,
        options: `-c search_path=${schema}`,
      });
      const app = buildApp({
        webOrigins: [origin],
        auth: createAuthService(pool, localDelivery(inbox)),
        childAccess: createChildAccess(pool),
        parentLinks: createParentLinks(pool),
        attendance: createAttendance(pool),
        tap: createTap(pool),
      });
      let interruptAttendance = false;
      app.addHook("onSend", async (request, reply, payload) => {
        if (interruptAttendance && request.method === "PATCH" &&
          request.url.endsWith(`/attendance/${pilotDate}`) && reply.statusCode === 200) {
          // The database committed, but the client never received confirmation.
          interruptAttendance = false;
          reply.hijack();
          reply.raw.destroy();
        }
        return payload;
      });

      try {
        await migrate(client, schema);
        await seed(client, schema);
        const baseUrl = await app.listen({ host: "127.0.0.1", port: 0 });

        async function request(path, { method = "GET", cookie, json, status } = {}) {
          const response = await fetch(new URL(path, baseUrl), {
            method,
            headers: { origin, ...(cookie && { cookie }), ...(json && { "content-type": "application/json" }) },
            body: json && JSON.stringify(json),
            signal: AbortSignal.timeout(5_000),
          });
          const data = response.status === 204 ? null : await response.json();
          if (status !== undefined) assert.equal(response.status, status, `${method} ${path}`);
          return { data, headers: response.headers };
        }

        async function signIn(email, displayName, again = false) {
          if (again) await client.query("UPDATE auth_otp_challenges SET resend_after = now() - interval '1 second' WHERE destination = $1", [email]);
          const { data: { challengeId } } = await request("/auth/otp/start", { method: "POST", json: { email }, status: 202 });
          const code = (await readFile(join(inbox, `${challengeId}.txt`), "utf8")).trim();
          const { headers } = await request("/auth/otp/verify", {
            method: "POST", json: { challengeId, code }, status: 204,
          });
          const cookieHeader = headers.get("set-cookie");
          assert.ok(cookieHeader?.includes("HttpOnly") && cookieHeader.includes("SameSite=Strict"));
          assert.equal(headers.get("access-control-allow-origin"), origin);
          const cookie = cookieHeader.split(";")[0];
          const { data } = await request("/auth/session", { cookie, status: 200 });
          assert.equal(data.user.displayName, displayName);
          return cookie;
        }

        const staff = await signIn("organizer@example.test", "Sample Organizer");
        const { data: { shivirs: [shivir] } } = await request("/shivirs", { cookie: staff, status: 200 });
        assert.deepEqual(shivir.roles, ["shivir_admin"]);
        const shivirPath = `/shivirs/${shivir.id}`;
        const registration = { requestId: randomUUID(), displayName: "Pilot Sample Child", parentPhone: "+1 202 555 0122", parentPhoneConfirmed: true };
        const { data: { child } } = await request(`${shivirPath}/children`, {
          method: "POST", cookie: staff, json: registration, status: 201,
        });
        const { data: found } = await request(`${shivirPath}/children?search=Pilot`, { cookie: staff, status: 200 });
        assert.deepEqual(found.children.map(({ id }) => id), [child.id]);

        const attendancePath = `${shivirPath}/attendance/${pilotDate}`;
        const attendance = { marks: [{ childId: child.id, status: "present", expectedRevision: 0 }] };
        interruptAttendance = true;
        await assert.rejects(request(attendancePath, { method: "PATCH", cookie: staff, json: attendance }),
          (error) => ["UND_ERR_SOCKET", "ECONNRESET"].includes(error?.cause?.code));
        assert.equal(interruptAttendance, false);
        const { data: retry } = await request(attendancePath, { method: "PATCH", cookie: staff, json: attendance, status: 200 });
        assert.deepEqual(retry.marks, [{ childId: child.id, status: "present", revision: 1 }]);
        const { rows: [{ changes }] } = await client.query(
          "SELECT count(*)::int AS changes FROM attendance_changes WHERE child_id = $1 AND event_date = $2",
          [child.id, pilotDate],
        );
        assert.equal(changes, 1);
        await request(`${shivirPath}/tap/${pilotDate}`, {
          method: "PATCH", cookie: staff, json: { marks: [{ childId: child.id, status: "ayambil", expectedRevision: 0 }] }, status: 200,
        });

        await request("/auth/sign-out", { method: "POST", cookie: staff, status: 204 });
        await request(attendancePath, { cookie: staff, status: 401 });

        const parent = await signIn(parentEmail, "Sample Parent");
        const history = `/parent${shivirPath}/children/${child.id}/summary`;
        await request(history, { cookie: parent, status: 404 });
        await request(`${shivirPath}/children`, { method: "POST", cookie: parent, json: registration, status: 404 });
        const correct = await signIn("organizer@example.test", "Sample Organizer", true);
        await request(`${shivirPath}/children/${child.id}/parent-phone`, {
          method: "PATCH", cookie: correct, json: { parentPhone: "+1 202 555 0115", parentPhoneConfirmed: true }, status: 204,
        });
        const { data: { children } } = await request("/parent/children", { cookie: parent, status: 200 });
        assert.ok(children.some(({ childId }) => childId === child.id));
        const { data: progress, headers } = await request(history, { cookie: parent, status: 200 });
        assert.equal(headers.get("cache-control"), "no-store");
        assert.deepEqual(progress.days, [{
          date: pilotDate, attendance: "present", tap: { code: "ayambil", labels: { en: "Ayambil", hi: "आयंबिल", hinglish: "Ayambil" } },
        }]);
        await request(attendancePath, { method: "PATCH", cookie: parent, json: attendance, status: 404 });
        await request("/auth/sign-out", { method: "POST", cookie: parent, status: 204 });
        await request(history, { cookie: parent, status: 401 });
      } finally {
        await app.close();
        await pool.end();
        await client.query(`DROP SCHEMA "${schema}" CASCADE`);
      }
    });
  } finally {
    await rm(inbox, { recursive: true, force: true });
  }
});
