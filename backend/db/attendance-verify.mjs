import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import pg from "pg";
import { buildApp } from "../dist/app.js";
import { createAttendance } from "../dist/attendance/service.js";
import { createAuthService } from "../dist/auth/service.js";
import { createChildAccess } from "../dist/children/access.js";
import { createTap } from "../dist/tap/service.js";
import { migrate, seed, withDatabase } from "./operations.mjs";

const origin = "http://localhost:3000";
const shivir = "10000000-0000-4000-8000-000000000001";
const otherShivir = "10000000-0000-4000-8000-000000000002";
const firstChild = "30000000-0000-4000-8000-000000000001";
const secondChild = "30000000-0000-4000-8000-00000000aabb";
const outsideChild = "30000000-0000-4000-8000-000000000002";
const organizer = "20000000-0000-4000-8000-000000000001";
const day = "2028-02-29";
const otherDay = "2028-03-01";
const path = (shivirId, eventDate) => `/shivirs/${shivirId}/attendance/${eventDate}`;
const mark = (childId, status, expectedRevision = 0) => ({ childId, status, expectedRevision });

test("attendance and daily Tap are scoped, atomic, versioned, and auditable", async () => {
  const schema = `shivir_attendance_${randomUUID().replaceAll("-", "")}`;
  await withDatabase(async (client) => {
    await client.query(`CREATE SCHEMA "${schema}"`);
    const pool = new pg.Pool({
      connectionString: process.env.DATABASE_URL || undefined,
      options: `-c search_path=${schema}`,
    });
    const codes = new Map();
    const auth = createAuthService(pool, async (id, code) => { codes.set(id, code); });
    const app = buildApp({
      webOrigins: [origin], auth, childAccess: createChildAccess(pool),
      attendance: createAttendance(pool), tap: createTap(pool),
    });
    try {
      await migrate(client, schema);
      await seed(client, schema);
      await client.query("INSERT INTO children (id, shivir_id, display_name) VALUES ($1, $2, 'Second Demo Child')", [secondChild, shivir]);
      const { rows: [{ id: otherOrganizer }] } = await client.query(
        "INSERT INTO accounts (display_name) VALUES ('Second Organizer') RETURNING id",
      );
      await client.query("INSERT INTO auth_email_identities (email, account_id) VALUES ('second-organizer@example.test', $1)", [otherOrganizer]);
      await client.query("INSERT INTO memberships (shivir_id, account_id, role) VALUES ($1, $2, 'shivir_admin')", [shivir, otherOrganizer]);
      const { rows: [{ id: emptyShivir }] } = await client.query(
        "INSERT INTO shivirs (slug, name) VALUES ('empty', 'Empty Shivir') RETURNING id",
      );
      await client.query("INSERT INTO memberships (shivir_id, account_id, role) VALUES ($1, $2, 'shivir_admin')", [emptyShivir, organizer]);

      const signIn = async (email) => {
        const { challengeId: id } = await auth.start(email);
        const session = await auth.verify(id, codes.get(id));
        assert.ok(session?.token);
        return `shivir_session=${session.token}`;
      };
      const staff = await signIn("organizer@example.test");
      const secondStaff = await signIn("second-organizer@example.test");
      const parent = await signIn("parent@example.test");
      const request = (url, cookie, payload, requestOrigin = origin) => app.inject({
        method: payload === undefined ? "GET" : "PATCH",
        url,
        headers: { origin: requestOrigin, ...(cookie && { cookie }) },
        payload,
      });
      const save = (marks, cookie = staff, eventDate = day) => request(path(shivir, eventDate), cookie, { marks });
      const roster = (eventDate = day, query = "") => request(`${path(shivir, eventDate)}${query}`, staff);
      const entry = async (childId, eventDate) => (await roster(eventDate)).json().children.find((value) => value.childId === childId);

      assert.equal((await request(path(shivir, day))).statusCode, 401);
      assert.equal((await request(path(shivir, day), undefined, { marks: [mark(firstChild, "present")] })).statusCode, 401);
      assert.equal((await request(path(shivir, day), staff, { marks: [mark(firstChild, "present")] }, "http://other.invalid")).statusCode, 403);
      const denied = await request(path(otherShivir, day), staff);
      assert.equal(denied.statusCode, 404);
      for (const response of [
        await request(path(shivir, day), parent),
        await save([mark(firstChild, "present")], parent),
        await request(path(otherShivir, day), staff, { marks: [mark(outsideChild, "present")] }),
      ]) {
        assert.equal(response.statusCode, 404);
        assert.deepEqual(response.json(), denied.json());
      }

      for (const invalidDate of ["2026-02-29", "2028-02-30", "2028-13-01", "0000-01-01", "2028-2-29"]) {
        assert.equal((await roster(invalidDate)).statusCode, 400);
        assert.equal((await save([mark(firstChild, "present")], staff, invalidDate)).statusCode, 400);
      }
      assert.equal((await roster(day, "?offset=-1")).statusCode, 400);
      assert.deepEqual((await request(path(emptyShivir, day), staff)).json(), { eventDate: day, groups: [], children: [], nextOffset: null });
      const initial = await roster();
      assert.equal(initial.headers["cache-control"], "no-store");
      assert.ok(initial.json().children.every(({ status, revision }) => status === null && revision === 0));
      for (const invalid of [
        [], [null], [mark(firstChild, "late")], [mark(firstChild, "present", "0")],
        [mark(firstChild, "present", -1)], [mark(firstChild, "present", 0.1)],
        [mark("not-an-id", "present")], [mark(secondChild, "absent"), mark(secondChild.toUpperCase(), "present")],
        Array.from({ length: 101 }, () => mark(randomUUID(), "present")),
      ]) {
        assert.equal((await save(invalid)).statusCode, 400);
      }
      assert.equal((await save([mark(firstChild, "present"), mark(outsideChild, "present")])).statusCode, 404);
      assert.equal((await save([mark(firstChild, "present"), mark(randomUUID(), "present")])).statusCode, 404);
      assert.equal((await entry(firstChild)).revision, 0);
      assert.equal((await save([mark(firstChild, null)])).json().marks[0].revision, 0);

      const firstBatch = [mark(firstChild, "present"), mark(secondChild.toUpperCase(), "absent")];
      const saved = await save(firstBatch);
      assert.equal(saved.statusCode, 200);
      assert.deepEqual(saved.json().marks, [
        { childId: firstChild, status: "present", revision: 1 },
        { childId: secondChild, status: "absent", revision: 1 },
      ]);
      assert.deepEqual((await save(firstBatch)).json(), saved.json());
      const correction = await save([mark(firstChild, "absent", 1)], secondStaff);
      assert.equal(correction.statusCode, 200);
      assert.equal(correction.json().marks[0].revision, 2);
      const conflict = await save([mark(firstChild, "present", 1), mark(secondChild, "present", 1)]);
      assert.equal(conflict.statusCode, 409);
      assert.deepEqual(conflict.json().conflicts, [{ childId: firstChild, status: "absent", revision: 2 }]);
      assert.equal((await entry(secondChild)).status, "absent");
      assert.equal((await save([mark(firstChild, "absent", 3)])).statusCode, 409);

      assert.equal((await save([mark(firstChild, null, 2)])).json().marks[0].revision, 3);
      assert.deepEqual(await entry(firstChild), { childId: firstChild, displayName: "Sample Child One", sameName: null, status: null, revision: 3 });
      assert.equal((await save(firstBatch)).statusCode, 409);
      assert.equal((await entry(firstChild, otherDay)).revision, 0);
      assert.equal((await save([mark(firstChild, "present")], staff, otherDay)).statusCode, 200);

      const parallel = await Promise.all([
        save([mark(secondChild, "present", 1)], staff),
        save([mark(secondChild, null, 1)], secondStaff),
      ]);
      assert.deepEqual(parallel.map(({ statusCode }) => statusCode).sort(), [200, 409]);
      assert.equal((await entry(secondChild)).revision, 2);
      const { rows: audit } = await client.query(`
        SELECT revision, previous_status, status, changed_by
        FROM attendance_changes WHERE shivir_id = $1 AND event_date = $2 AND child_id = $3
        ORDER BY revision
      `, [shivir, day, firstChild]);
      assert.deepEqual(audit, [
        { revision: 1, previous_status: null, status: "present", changed_by: organizer },
        { revision: 2, previous_status: "present", status: "absent", changed_by: otherOrganizer },
        { revision: 3, previous_status: "absent", status: null, changed_by: organizer },
      ]);

      await client.query("ALTER TABLE attendance_changes ADD CHECK (event_date <> DATE '2028-03-02')");
      const failedSave = await save([mark(firstChild, "present"), mark(secondChild, "present")], staff, "2028-03-02");
      assert.equal(failedSave.statusCode, 503);
      assert.equal((await entry(firstChild, "2028-03-02")).revision, 0);
      assert.equal((await entry(secondChild, "2028-03-02")).revision, 0);
      assert.equal((await save([mark(firstChild, "present")], staff, "2028-03-03")).statusCode, 200);

      const tapPath = (shivirId, eventDate) => `/shivirs/${shivirId}/tap/${eventDate}`;
      const tapRoster = (eventDate = otherDay) => request(tapPath(shivir, eventDate), staff);
      const saveTap = (marks, cookie = staff) => request(tapPath(shivir, otherDay), cookie, { marks });
      assert.equal((await request(tapPath(shivir, otherDay))).statusCode, 401);
      assert.equal((await request(tapPath(shivir, otherDay), parent)).statusCode, 404);
      assert.equal((await saveTap([mark(firstChild, "ayambil")], parent)).statusCode, 404);
      assert.equal((await saveTap([mark(firstChild, "not-in-catalog")], parent)).statusCode, 404);
      assert.equal((await request(tapPath(otherShivir, otherDay), staff)).statusCode, 404);
      assert.equal((await request(tapPath(shivir, otherDay), staff, { marks: [mark(firstChild, "ayambil")] }, "http://other.invalid")).statusCode, 403);
      assert.equal((await tapRoster("2028-02-30")).statusCode, 400);
      const tapBefore = await tapRoster();
      assert.equal(tapBefore.statusCode, 200);
      assert.equal(tapBefore.headers["cache-control"], "no-store");
      assert.deepEqual(tapBefore.json().catalog.map(({ code }) => code), ["ekasana", "ayambil", "upvas"]);
      assert.equal(tapBefore.json().catalog[1].labels.hi, "आयंबिल");
      const invalid = await saveTap([mark(firstChild, "ayambil"), mark(secondChild, "not-in-catalog")]);
      assert.equal(invalid.statusCode, 400);
      assert.deepEqual(invalid.json(), { error: "invalid_tap" });
      assert.equal((await saveTap([mark(firstChild, "ayambil"), mark(outsideChild, "ekasana")])).statusCode, 404);
      assert.equal((await tapRoster()).json().children.find(({ childId }) => childId === firstChild).revision, 0);

      const tapBatch = [mark(firstChild, "ayambil"), mark(secondChild, "ekasana")];
      const tapSaved = await saveTap(tapBatch);
      assert.equal(tapSaved.statusCode, 200);
      assert.deepEqual((await saveTap(tapBatch)).json(), tapSaved.json());
      const tapCorrection = await saveTap([mark(firstChild, "upvas", 1)], secondStaff);
      assert.deepEqual(tapCorrection.json().marks, [{ childId: firstChild, status: "upvas", revision: 2 }]);
      const tapConflict = await saveTap(tapBatch);
      assert.equal(tapConflict.statusCode, 409);
      assert.deepEqual(tapConflict.json(), {
        error: "tap_conflict", conflicts: [{ childId: firstChild, status: "upvas", revision: 2 }],
      });
      assert.equal((await tapRoster()).json().children.find(({ childId }) => childId === firstChild).status, "upvas");
      assert.equal((await tapRoster(day)).json().children.find(({ childId }) => childId === firstChild).revision, 0);
      assert.equal((await entry(firstChild, otherDay)).status, "present");
      const cleared = await saveTap([mark(firstChild, null, 2)]);
      assert.deepEqual(cleared.json().marks, [{ childId: firstChild, status: null, revision: 3 }]);
      const { rows: tapAudit } = await client.query(`
        SELECT revision, previous_status, status, changed_by
        FROM tap_changes WHERE shivir_id = $1 AND event_date = $2 AND child_id = $3 ORDER BY revision
      `, [shivir, otherDay, firstChild]);
      assert.deepEqual(tapAudit, [
        { revision: 1, previous_status: null, status: "ayambil", changed_by: organizer },
        { revision: 2, previous_status: "ayambil", status: "upvas", changed_by: otherOrganizer },
        { revision: 3, previous_status: "upvas", status: null, changed_by: organizer },
      ]);

      assert.ok((await roster()).json().children.every(({ sameName }) => sameName === null), "different names need no help");
      const { rows: twins } = await client.query(
        "INSERT INTO children (shivir_id, display_name) VALUES ($1, 'Asha Jain'), ($1, 'asha  jain') RETURNING id", [shivir]);
      await client.query("INSERT INTO child_parent_phone_access (shivir_id, child_id, phone, recorded_by) VALUES ($1, $2, '+919800004321', $3)", [shivir, twins[0].id, organizer]);
      const same = (await roster()).json().children.filter(({ sameName }) => sameName);
      assert.deepEqual(same.map(({ sameName }) => [sameName.number, sameName.total]).sort(), [[1, 2], [2, 2]]);
      assert.equal(same.find(({ childId }) => childId === twins[0].id).sameName.phoneEnd, "4321");
      assert.equal(same.find(({ childId }) => childId === twins[1].id).sameName.phoneEnd, null);
      assert.deepEqual((await tapRoster()).json().children.filter(({ sameName }) => sameName).length, 2);
      await client.query("DELETE FROM children WHERE id = ANY($1::uuid[])", [twins.map(({ id }) => id)]);

      const { rows: pagingChildren } = await client.query(`
        INSERT INTO children (shivir_id, display_name)
        SELECT $1, 'Paging Child ' || lpad(number::text, 3, '0') FROM generate_series(1, 101) number
        RETURNING id
      `, [shivir]);
      const fullBatch = pagingChildren.slice(0, 100).map(({ id }) => mark(id, "present"));
      const fullSave = await save(fullBatch);
      assert.equal(fullSave.statusCode, 200);
      assert.equal(fullSave.json().marks.length, 100);
      assert.deepEqual((await save(fullBatch)).json(), fullSave.json());
      const page1 = (await roster()).json();
      const page2 = (await roster(day, `?offset=${page1.nextOffset}`)).json();
      const page3 = (await roster(day, `?offset=${page2.nextOffset}`)).json();
      assert.equal(page1.children.length, 50);
      assert.equal(page1.nextOffset, 50);
      assert.equal(page2.nextOffset, 100);
      assert.equal(page3.nextOffset, null);
      assert.equal(new Set([...page1.children, ...page2.children, ...page3.children].map(({ childId }) => childId)).size, 103);

      await client.query("DELETE FROM memberships WHERE account_id = $1 AND shivir_id = $2 AND role = 'shivir_admin'", [organizer, shivir]);
      assert.equal((await roster()).statusCode, 404);
      assert.equal((await save([mark(firstChild, "present", 3)])).statusCode, 404);
      assert.equal((await tapRoster()).statusCode, 404);
      assert.equal((await saveTap([mark(firstChild, "upvas", 3)])).statusCode, 404);
    } finally {
      await app.close();
      await pool.end();
      await client.query(`DROP SCHEMA "${schema}" CASCADE`);
    }
  });
});
