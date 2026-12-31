import { isIP } from "node:net";

const localWebOrigins = "http://localhost:3000,http://127.0.0.1:3000";

export function readConfig(env: NodeJS.ProcessEnv = process.env) {
  const rawPort = env.PORT ?? "4000";
  const port = Number(rawPort);

  if (!/^\d+$/.test(rawPort) || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be a whole number between 1 and 65535.");
  }

  const webOrigins = (env.WEB_ORIGINS ?? localWebOrigins).split(",").map((entry) => {
    const origin = entry.trim();
    const url = URL.parse(origin);

    if (!url || !["http:", "https:"].includes(url.protocol) || url.origin !== origin) {
      throw new Error("WEB_ORIGINS must contain comma-separated HTTP(S) origins without paths or trailing slashes.");
    }

    return url.origin;
  });
  const trustedProxies = env.TRUSTED_PROXIES?.trim() ? env.TRUSTED_PROXIES.split(",").map((ip) => ip.trim()) : [];
  if (trustedProxies.some((ip) => !isIP(ip))) {
    throw new Error("TRUSTED_PROXIES must contain only explicit proxy IP addresses.");
  }

  return {
    host: env.HOST ?? "127.0.0.1",
    port,
    webOrigins: [...new Set(webOrigins)],
    trustedProxies,
  };
}

// How long a leaderboard may be reused before it is counted again. 0 counts every time.
export function readCacheSeconds(env: NodeJS.ProcessEnv) {
  const seconds = Number(env.LEADERBOARD_CACHE_SECONDS ?? 30);
  if (!Number.isInteger(seconds) || seconds < 0 || seconds > 3_600) throw new Error("LEADERBOARD_CACHE_SECONDS must be a whole number from 0 to 3600.");
  return seconds;
}

/** Per-process PostgreSQL pool size. Budget as (db_max - listeners - admin) / api_replicas. */
export function readPoolMax(env: NodeJS.ProcessEnv = process.env) {
  const max = Number(env.PG_POOL_MAX ?? 10);
  if (!Number.isInteger(max) || max < 2 || max > 100) throw new Error("PG_POOL_MAX must be a whole number from 2 to 100.");
  return max;
}

/**
 * Shared HMAC material for companion chat history proofs across API processes.
 * Prefer COMPANION_HISTORY_SECRET (base64url 32 bytes); fall back to AI_API_KEY for older deploys.
 */
export function readCompanionHistorySecret(env: NodeJS.ProcessEnv = process.env) {
  const raw = env.COMPANION_HISTORY_SECRET?.trim();
  if (raw) {
    const key = Buffer.from(raw, "base64url");
    if (key.length !== 32 || key.toString("base64url") !== raw) {
      throw new Error("COMPANION_HISTORY_SECRET must be a base64url-encoded 32-byte key.");
    }
    return raw;
  }
  return env.AI_API_KEY || undefined;
}
