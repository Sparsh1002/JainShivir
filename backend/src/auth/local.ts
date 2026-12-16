import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { DeliverCode } from "./service.js";

const isLoopback = (hostname: string) =>
  ["localhost", "127.0.0.1", "::1", "[::1]"].includes(hostname);

export function localAuthEnabled(
  env: NodeJS.ProcessEnv,
  host: string,
  webOrigins: string[],
  databaseConfigured: boolean,
) {
  if (env.SHIVIR_AUTH_MODE !== "local") return false;
  if (env.NODE_ENV === "production" || !databaseConfigured || !isLoopback(host)
    || webOrigins.some((origin) => !isLoopback(new URL(origin).hostname))) {
    throw new Error("Local OTP requires a configured database and loopback-only API and web origins outside production.");
  }
  return true;
}

export function localDelivery(outbox = ".local-otp"): DeliverCode {
  return async (challengeId, code) => {
    await mkdir(outbox, { recursive: true, mode: 0o700 });
    await writeFile(join(outbox, `${challengeId}.txt`), `${code}\n`, {
      flag: "wx",
      mode: 0o600,
    });
  };
}

export function fixedDemoOtpEnabled(env: NodeJS.ProcessEnv, host: string, webOrigins: string[]) {
  if (!env.SHIVIR_DEMO_FIXED_OTP || env.SHIVIR_DEMO_FIXED_OTP === "0") return false;
  const isolated = !env.DATABASE_URL && Boolean(env.PGHOST && isLoopback(env.PGHOST)
    && env.PGDATABASE && /^shivir_demo(?:_[a-z0-9_]+)?$/.test(env.PGDATABASE));
  if (env.SHIVIR_DEMO_FIXED_OTP !== "1" || !localAuthEnabled(env, host, webOrigins, isolated)) {
    throw new Error("Fixed demo OTP requires loopback local auth and a shivir_demo PostgreSQL database.");
  }
  return true;
}
