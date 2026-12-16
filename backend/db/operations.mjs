import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { runner } from "node-pg-migrate";
import pg from "pg";

const migrationsDir = fileURLToPath(new URL("./migrations/", import.meta.url));

export async function withDatabase(run) {
  const connectionString = process.env.DATABASE_URL || undefined;
  if (!connectionString && !process.env.PGDATABASE) {
    throw new Error("Set DATABASE_URL or PGDATABASE and the PostgreSQL connection settings in backend/.env.");
  }

  const client = new pg.Client({ connectionString, connectionTimeoutMillis: 5_000 });
  try {
    await client.connect();
    const { rows } = await client.query("SHOW server_encoding");
    if (rows[0].server_encoding !== "UTF8") {
      throw new Error("The Shivir database must use UTF-8 to store Hindi text. See the PostgreSQL setup in README.md.");
    }
    return await run(client);
  } finally {
    await client.end();
  }
}

export function migrate(client, schema = "public", count) {
  return runner({
    dbClient: client,
    dir: migrationsDir,
    schema,
    migrationsTable: "schema_migrations",
    direction: "up",
    count,
    checkOrder: true,
    singleTransaction: true,
    log: () => {},
  });
}

export async function seed(client, schema = "public") {
  const sql = await readFile(new URL("./seed.sql", import.meta.url), "utf8");
  await client.query("BEGIN");
  try {
    await client.query("SELECT set_config('search_path', quote_ident($1), true)", [schema]);
    await client.query(sql);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}
