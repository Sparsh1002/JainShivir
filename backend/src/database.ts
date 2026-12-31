import pg from "pg";
import { readPoolMax } from "./config.js";

export function openDatabase(env: NodeJS.ProcessEnv = process.env) {
  const connectionString = env.DATABASE_URL || undefined;
  if (!connectionString && !env.PGDATABASE) {
    return undefined;
  }

  const max = readPoolMax(env);
  // statement_timeout stops work in Postgres (query_timeout alone only abandons the client).
  // Live LISTEN holds one pooled client for the process lifetime — budget max accordingly.
  return new pg.Pool({
    connectionString,
    max,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 2_500,
    query_timeout: 2_500,
    allowExitOnIdle: true,
    keepAlive: true,
    application_name: env.PGAPPNAME || "shivir-api",
    options: "-c statement_timeout=2000 -c idle_in_transaction_session_timeout=5000",
  });
}
