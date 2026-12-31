import { Redis } from "ioredis";

export type RedisClient = Redis;

/** Shared ephemeral store. Empty REDIS_URL keeps a single-process in-memory setup. */
export function readRedisUrl(env: NodeJS.ProcessEnv = process.env) {
  const url = env.REDIS_URL?.trim();
  return url || undefined;
}

export function openRedis(env: NodeJS.ProcessEnv = process.env): Redis | undefined {
  const url = readRedisUrl(env);
  if (!url) return undefined;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("REDIS_URL must be a redis:// or rediss:// URL.");
  }
  if (!["redis:", "rediss:"].includes(parsed.protocol) || !parsed.hostname) {
    throw new Error("REDIS_URL must be a redis:// or rediss:// URL with a host.");
  }
  // Tight timeouts: rate limits and caches must fail fast rather than hang the API.
  const redis = new Redis(url, {
    connectTimeout: 500,
    commandTimeout: 250,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    autoResendUnfulfilledCommands: false,
    lazyConnect: true,
    keepAlive: 10_000,
  });
  let lastError = 0;
  redis.on("error", () => {
    // Throttle: ioredis otherwise floods stderr on every reconnect attempt.
    if (Date.now() - lastError < 30_000) return;
    lastError = Date.now();
  });
  return redis;
}

export async function connectRedis(redis: Redis) {
  if (redis.status === "wait") await redis.connect();
  const pong = await redis.ping();
  if (pong !== "PONG") throw new Error("Redis did not answer PONG.");
}

export async function closeRedis(redis: Redis | undefined) {
  if (!redis) return;
  try {
    await redis.quit();
  } catch {
    redis.disconnect();
  }
}

/** Best-effort get; treats Redis errors as a miss. */
export async function redisGet(redis: Redis | undefined, key: string) {
  if (!redis) return null;
  try {
    return await redis.get(key);
  } catch {
    return null;
  }
}

/** Best-effort set with TTL in seconds. */
export async function redisSetEx(redis: Redis | undefined, key: string, seconds: number, value: string) {
  if (!redis || seconds <= 0) return;
  try {
    await redis.setex(key, seconds, value);
  } catch {
    // Cache is optional.
  }
}

export async function redisDel(redis: Redis | undefined, ...keys: string[]) {
  if (!redis || !keys.length) return;
  try {
    await redis.del(...keys);
  } catch {
    // Invalidation is best-effort; TTL still expires.
  }
}

/**
 * Release a live-quiz presence lease only if this connection still owns it.
 * Returns true when this connection should mark the player/host as gone in Postgres.
 */
export async function releaseLivePresence(redis: Redis | undefined, key: string, connectionId: string) {
  if (!redis) return true;
  try {
    const result = await redis.eval(
      `if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) else return 0 end`,
      1,
      key,
      connectionId,
    );
    return result === 1;
  } catch {
    // Without Redis we cannot safely coordinate across replicas — skip the Postgres gone write.
    return false;
  }
}
