import pg from "pg";

export function openDatabase() {
  const connectionString = process.env.DATABASE_URL || undefined;
  if (!connectionString && !process.env.PGDATABASE) {
    return undefined;
  }

  return new pg.Pool({
    connectionString,
    connectionTimeoutMillis: 2_500,
    query_timeout: 2_500,
  });
}
