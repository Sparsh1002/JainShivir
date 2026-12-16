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
const day = "2026-12-08";
const history = (shivirId, childId) => `/parent/shivirs/${shivirId}/children/${childId}/history`;

test("parent history joins current marks by date and requires a current child link", async () => {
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
      const linkedPath = history(shivir, linked);
      const missing = await get(history(shivir, randomUUID()));
      assert.equal(missing.statusCode, 404);
      const deny = async (result) => {
        const response = await result;
        assert.equal(response.statusCode, 404);
        assert.deepEqual(response.json(), missing.json());
      };

      assert.equal((await get(linkedPath, null)).statusCode, 401);
      await deny(get(linkedPath, staff));
      await deny(get(history(otherShivir, linked)));
      const empty = await get(linkedPath);
      assert.equal(empty.statusCode, 200);
      assert.equal(empty.headers["cache-control"], "no-store");
      assert.deepEqual(empty.json(), { days: [], nextBefore: null });
      for (const before of ["", "2026-02-29", "2026-12-8", "0000-01-01"]) {
        assert.equal((await get(`${linkedPath}?before=${before}`)).statusCode, 400);
      }

      const { rows: [{ id: unlinked }] } = await client.query(
        "INSERT INTO children (shivir_id, display_name) VALUES ($1, 'Another Child') RETURNING id", [shivir],
      );
      await save("attendance", day, "present", 0, unlinked);
      await deny(get(history(shivir, unlinked)));

      await save("attendance", day, "absent");
      await save("attendance", day, "present", 1);
      await save("tap", day, "ayambil");
      await save("tap", "2026-12-07", "ekasana");
      await save("attendance", "2026-12-06", "absent");
      await save("tap", "2026-12-06", "upvas");
      await save("tap", "2026-12-06", null, 1);
      await save("attendance", "2026-12-05", "present");
      await save("attendance", "2026-12-05", null, 1);
      const days = [
        { date: day, attendance: "present", tap: { code: "ayambil", labels: { en: "Ayambil", hi: "आयंबिल", hinglish: "Ayambil" } } },
        { date: "2026-12-07", attendance: null, tap: { code: "ekasana", labels: { en: "Ekasana", hi: "एकासन", hinglish: "Ekasana" } } },
        { date: "2026-12-06", attendance: "absent", tap: null },
      ];
      assert.deepEqual((await get(linkedPath)).json(), { days, nextBefore: null });

      await client.query(`
        INSERT INTO attendance_marks (shivir_id, child_id, event_date, status, revision, updated_by, updated_at)
        SELECT $1, $2, DATE '2026-01-01' + n, 'present', 1, $3, now()
        FROM generate_series(0, 34, 2) n
      `, [shivir, linked, organizerId]);
      await client.query(`
        INSERT INTO tap_marks (shivir_id, child_id, event_date, status, revision, updated_by, updated_at)
        SELECT $1, $2, DATE '2026-01-01' + n, 'upvas', 1, $3, now()
        FROM generate_series(1, 34, 2) n
      `, [shivir, linked, organizerId]);
      const first = (await get(linkedPath)).json();
      const next = (await get(`${linkedPath}?before=${first.nextBefore}`)).json();
      const dates = [...first.days, ...next.days].map(({ date }) => date);
      assert.equal(first.days.length, 30);
      assert.equal(first.nextBefore, first.days.at(-1).date);
      assert.equal(next.nextBefore, null);
      assert.equal(new Set(dates).size, 38);
      assert.deepEqual(dates, dates.toSorted().reverse());
      assert.equal(dates.at(-1), "2026-01-01");

      await deny(get(history(otherShivir, otherChild)));
      await client.query("INSERT INTO memberships (shivir_id, account_id, role) VALUES ($1, $2, 'parent')", [otherShivir, parentId]);
      await client.query("INSERT INTO parent_child_links (shivir_id, child_id, parent_account_id) VALUES ($1, $2, $3)", [otherShivir, otherChild, parentId]);
      await client.query(`
        INSERT INTO attendance_marks (shivir_id, child_id, event_date, status, revision, updated_by, updated_at)
        VALUES ($1, $2, $3, 'absent', 1, $4, now())
      `, [otherShivir, otherChild, day, organizerId]);
      assert.deepEqual((await get(history(otherShivir, otherChild))).json(), {
        days: [{ date: day, attendance: "absent", tap: null }], nextBefore: null,
      });
      assert.equal((await get("/parent/children")).json().children.length, 2);
      await client.query("DELETE FROM memberships WHERE shivir_id = $1 AND account_id = $2 AND role = 'parent'", [shivir, parentId]);
      await deny(get(linkedPath));
      await deny(get(`${linkedPath}?before=${first.nextBefore}`));
      assert.equal((await get(history(otherShivir, otherChild))).statusCode, 200);
    } finally {
      await app.close();
      await pool.end();
      await client.query(`DROP SCHEMA "${schema}" CASCADE`);
    }
  });
});
