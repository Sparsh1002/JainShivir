import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { migrate, seed, withDatabase } from "./operations.mjs";

const shivir = "10000000-0000-4000-8000-000000000001";
const organizer = "20000000-0000-4000-8000-000000000001";
const parent = "20000000-0000-4000-8000-000000000002";
const child = "30000000-0000-4000-8000-000000000001";
const otherShivirChild = "30000000-0000-4000-8000-000000000002";
const link = `INSERT INTO parent_child_links (shivir_id, child_id, parent_account_id)
              VALUES ($1, $2, $3)`;

test("migrations preserve older registrations, seed retries, and Shivir membership constraints", async () => {
  const schema = `shivir_test_${randomUUID().replaceAll("-", "")}`;

  await withDatabase(async (client) => {
    // The identifier is generated locally rather than supplied as user input.
    await client.query(`CREATE SCHEMA "${schema}"`);
    try {
      assert.equal((await migrate(client, schema, 2)).length, 2);
      await client.query(`
        WITH old_shivir AS (
          INSERT INTO shivirs (slug, name) VALUES ('before-registration', 'Before Registration') RETURNING id
        )
        INSERT INTO children (shivir_id, display_name) SELECT id, 'Existing Child' FROM old_shivir
      `);
      const { rows: previousChildren } = await client.query("SELECT * FROM children ORDER BY id");
      assert.equal(previousChildren.length, 1);
      assert.ok((await migrate(client, schema)).length > 0);
      const { rows: migratedChildren } = await client.query("SELECT * FROM children ORDER BY id");
      assert.deepEqual(migratedChildren, previousChildren.map((row) => ({
        ...row, registration_request_id: null, group_id: null, birth_date: null, guardian_name: null, gender: null, school_class: null, state_code: null, city: null,
      })));
      assert.deepEqual(await migrate(client, schema), []);

      await seed(client, schema);
      await seed(client, schema);
      const demoShivir = await client.query("SELECT name FROM shivirs WHERE slug = 'demo-shivir-two'");
      assert.deepEqual(demoShivir.rows, [{ name: "डेमो शिविर दो" }]);

      const { rows } = await client.query(
        "SELECT shivir_id, child_id, parent_account_id FROM parent_child_links",
      );
      assert.deepEqual(rows, [{
        shivir_id: shivir,
        child_id: child,
        parent_account_id: parent,
      }]);

      await assert.rejects(client.query(link, [shivir, child, parent]), { code: "23505" });
      await assert.rejects(client.query(link, [shivir, otherShivirChild, parent]), {
        code: "23503",
        constraint: "parent_child_same_shivir_fk",
      });
      await assert.rejects(client.query(link, [shivir, child, organizer]), {
        code: "23503",
        constraint: "parent_child_parent_membership_fk",
      });

      await client.query("INSERT INTO memberships (shivir_id, account_id, role) VALUES ($1, $2, 'parent')", [shivir, organizer]);
      await client.query(link, [shivir, child, organizer]);
      await client.query("DELETE FROM memberships WHERE shivir_id = $1 AND account_id = $2 AND role = 'parent'", [shivir, organizer]);
      const remaining = await client.query("SELECT parent_account_id FROM parent_child_links");
      assert.deepEqual(remaining.rows, [{ parent_account_id: parent }]);
    } finally {
      await client.query(`DROP SCHEMA "${schema}" CASCADE`);
    }
  });
});
