import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import pg from "pg";
import { buildApp } from "../dist/app.js";
import { createAttendance } from "../dist/attendance/service.js";
import { createAuthService } from "../dist/auth/service.js";
import { createChildAccess } from "../dist/children/access.js";
import { createParentLinks } from "../dist/parent-links/service.js";
import { createTap } from "../dist/tap/service.js";
import { migrate, seed, withDatabase } from "./operations.mjs";

const origin = "http://localhost:3000";
const shivir = "10000000-0000-4000-8000-000000000001";
const otherShivir = "10000000-0000-4000-8000-000000000002";
const linked = "30000000-0000-4000-8000-000000000001";
const otherChild = "30000000-0000-4000-8000-000000000002";
const parentId = "20000000-0000-4000-8000-000000000002";
const organizerId = "20000000-0000-4000-8000-000000000001";
const summary = (shivirId, childId) => `/parent/shivirs/${shivirId}/children/${childId}/summary`;
const history = (shivirId, childId, month) => `/parent/shivirs/${shivirId}/children/${childId}/history?month=${month}`;
// Days in India, counted back from today.
const today = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const back = (days) => new Date(Date.parse(today) - days * 86_400_000).toISOString().slice(0, 10);

test("a child's page joins attendance and Tap by date, counts them, and requires a current link", async () => {
  const schema = `shivir_history_${randomUUID().replaceAll("-", "")}`;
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
      parentLinks: createParentLinks(pool), attendance: createAttendance(pool), tap: createTap(pool),
    });
    try {
      await migrate(client, schema);
      await seed(client, schema);
      const signIn = async (email) => {
        const { challengeId: id } = await auth.start(email);
        const session = await auth.verify(id, codes.get(id));
        assert.ok(session?.token);
        return `shivir_session=${session.token}`;
      };
      const staff = await signIn("organizer@example.test");
      const parent = await signIn("parent@example.test");
      const get = (url, cookie = parent) => app.inject({ url, headers: { origin, ...(cookie && { cookie }) } });
      const save = async (kind, date, status, expectedRevision = 0, childId = linked) => {
        const response = await app.inject({
          method: "PATCH",
          url: `/shivirs/${shivir}/${kind}/${date}`,
          headers: { origin, cookie: staff },
          payload: { marks: [{ childId, status, expectedRevision }] },
        });
        assert.equal(response.statusCode, 200);
      };
      const linkedPath = summary(shivir, linked);
      const missing = await get(summary(shivir, randomUUID()));
      assert.equal(missing.statusCode, 404);
      const deny = async (result) => {
        const response = await result;
        assert.equal(response.statusCode, 404);
        assert.deepEqual(response.json(), missing.json());
      };

      assert.equal((await get(linkedPath, null)).statusCode, 401);
      await deny(get(linkedPath, staff));
      await deny(get(history(shivir, linked, "2026-12"), staff));
      await deny(get(summary(otherShivir, linked)));
      const empty = await get(linkedPath);
      assert.equal(empty.statusCode, 200);
      assert.equal(empty.headers["cache-control"], "no-store");
      const { child, today: day, month, days, totals, taps } = empty.json();
      assert.deepEqual({ child, day, month, days, totals, taps }, {
        child: { displayName: "Sample Child One", group: null }, day: today, month: today.slice(0, 7), days: [],
        totals: { present: 0, absent: 0, row: 0, bestRow: 0, tapDays: 0, firstDay: null }, taps: [],
      });
      for (const wrong of ["", "2026-13", "2026-1", "0000-01", "2026-12-01"]) assert.equal((await get(history(shivir, linked, wrong))).statusCode, 400);
      assert.equal((await get(history(shivir, linked, "2026-12").replace(/\?.*/, ""))).statusCode, 400);

      const { rows: [{ id: unlinked }] } = await client.query(
        "INSERT INTO children (shivir_id, display_name) VALUES ($1, 'Another Child') RETURNING id", [shivir],
      );
      await save("attendance", today, "present", 0, unlinked);
      await deny(get(summary(shivir, unlinked)));
      await deny(get(history(shivir, unlinked, today.slice(0, 7))));

      // Corrected and cleared marks count only as they are now.
      await save("attendance", today, "absent");
      await save("attendance", today, "present", 1);
      await save("tap", today, "ayambil");
      await save("tap", back(1), "ekasana");
      await save("attendance", back(2), "present");
      await save("attendance", back(3), "absent");
      await save("tap", back(3), "upvas");
      await save("tap", back(3), null, 1);
      await save("attendance", back(4), "present");
      await save("attendance", back(4), null, 1);
      for (const ago of [5, 6, 7]) await save("attendance", back(ago), "present");
      await save("tap", back(6), "ayambil");
      const ayambil = { code: "ayambil", labels: { en: "Ayambil", hi: "आयंबिल", hinglish: "Ayambil" } };
      const ekasana = { code: "ekasana", labels: { en: "Ekasana", hi: "एकासन", hinglish: "Ekasan" } };
      const saved = (await get(linkedPath)).json();
      assert.deepEqual(saved.days, [
        { date: back(7), attendance: "present", tap: null }, { date: back(6), attendance: "present", tap: ayambil },
        { date: back(5), attendance: "present", tap: null }, { date: back(3), attendance: "absent", tap: null },
        { date: back(2), attendance: "present", tap: null }, { date: back(1), attendance: null, tap: ekasana },
        { date: today, attendance: "present", tap: ayambil },
      ]);
      // Yesterday has no mark, so it breaks no row.
      assert.deepEqual(saved.totals, { present: 5, absent: 1, row: 2, bestRow: 3, tapDays: 3, firstDay: back(7) });
      assert.deepEqual(saved.taps, [{ ...ayambil, count: 2 }, { ...ekasana, count: 1 }]);

      await client.query(`
        INSERT INTO attendance_marks (shivir_id, child_id, event_date, status, revision, updated_by, updated_at)
        SELECT $1, $2, DATE '2026-01-30' + n, 'present', 1, $3, now() FROM generate_series(0, 4) n
      `, [shivir, linked, organizerId]);
      const month1 = (await get(history(shivir, linked, "2026-01"))).json();
      assert.deepEqual(month1, { days: ["2026-01-30", "2026-01-31"].map((date) => ({ date, attendance: "present", tap: null })) });
      assert.equal((await get(history(shivir, linked, "2026-02"))).json().days.length, 3);
      assert.deepEqual((await get(history(shivir, linked, "2025-12"))).json(), { days: [] });
      const long = (await get(linkedPath)).json();
      assert.equal(long.days[0].date, back(7), "older months are read only when asked for");
      assert.equal(long.totals.bestRow, 8);
      // A mark for a day that has not come yet stays out of the numbers.
      await client.query(`
        INSERT INTO attendance_marks (shivir_id, child_id, event_date, status, revision, updated_by, updated_at) VALUES ($1, $2, $3, 'absent', 1, $4, now())
      `, [shivir, linked, back(-2), organizerId]);
      assert.deepEqual((await get(linkedPath)).json().totals, long.totals);

      // An ended Shivir opens on its last month, and shows its contact person only when there is one.
      await deny(get(summary(otherShivir, otherChild)));
      await client.query("INSERT INTO memberships (shivir_id, account_id, role) VALUES ($1, $2, 'parent')", [otherShivir, parentId]);
      await client.query("INSERT INTO parent_child_links (shivir_id, child_id, parent_account_id) VALUES ($1, $2, $3)", [otherShivir, otherChild, parentId]);
      await client.query("UPDATE shivirs SET starts_on = '2026-05-01', ends_on = '2026-05-05', contact_name = 'Office', contact_phone = '+12025550150' WHERE id = $1", [otherShivir]);
      await client.query(`
        INSERT INTO attendance_marks (shivir_id, child_id, event_date, status, revision, updated_by, updated_at) VALUES ($1, $2, '2026-05-03', 'absent', 1, $3, now())
      `, [otherShivir, otherChild, organizerId]);
      const ended = (await get(summary(otherShivir, otherChild))).json();
      assert.equal(ended.month, "2026-05");
      assert.deepEqual(ended.days, [{ date: "2026-05-03", attendance: "absent", tap: null }]);
      assert.equal(ended.shivir.endsOn, "2026-05-05");
      assert.deepEqual(ended.shivir.contact, { name: "Office", phone: "+12025550150" });
      assert.equal(saved.shivir.contact, null);

      const { children } = (await get("/parent/children")).json();
      assert.deepEqual(children.map(({ childId, today }) => [childId, today]).sort(), [[linked, "present"], [otherChild, null]].sort());
      await client.query("DELETE FROM memberships WHERE shivir_id = $1 AND account_id = $2 AND role = 'parent'", [shivir, parentId]);
      await deny(get(linkedPath));
      await deny(get(history(shivir, linked, "2026-01")));
      assert.equal((await get(summary(otherShivir, otherChild))).statusCode, 200);
    } finally {
      await app.close();
      await pool.end();
      await client.query(`DROP SCHEMA "${schema}" CASCADE`);
    }
  });
});
