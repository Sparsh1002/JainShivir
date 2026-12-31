import assert from "node:assert/strict";
import { test } from "node:test";
import { readCacheSeconds, readCompanionHistorySecret, readPoolMax } from "./config.js";
import { openRedis, readRedisUrl, releaseLivePresence } from "./redis.js";

test("REDIS_URL is optional and trimmed", () => {
  assert.equal(readRedisUrl({}), undefined);
  assert.equal(readRedisUrl({ REDIS_URL: "  " }), undefined);
  assert.equal(readRedisUrl({ REDIS_URL: " redis://127.0.0.1:6379 " }), "redis://127.0.0.1:6379");
});

test("openRedis rejects non-redis URLs and stays optional", () => {
  assert.equal(openRedis({}), undefined);
  assert.throws(() => openRedis({ REDIS_URL: "http://127.0.0.1:6379" }), /REDIS_URL/);
  assert.throws(() => openRedis({ REDIS_URL: "not-a-url" }), /REDIS_URL/);
  const redis = openRedis({ REDIS_URL: "redis://127.0.0.1:6379" });
  assert.ok(redis);
  redis.disconnect();
});

test("releaseLivePresence is single-process safe without Redis", async () => {
  assert.equal(await releaseLivePresence(undefined, "live:presence:s:a", "conn-1"), true);
});

test("releaseLivePresence only clears the owning connection", async () => {
  const store = new Map<string, string>();
  const redis = {
    async eval(_script: string, _n: number, key: string, connectionId: string) {
      if (store.get(key) !== connectionId) return 0;
      store.delete(key);
      return 1;
    },
  } as never;
  store.set("k", "owner");
  assert.equal(await releaseLivePresence(redis, "k", "other"), false);
  assert.equal(store.get("k"), "owner");
  assert.equal(await releaseLivePresence(redis, "k", "owner"), true);
  assert.equal(store.has("k"), false);
});

test("PG_POOL_MAX defaults to 10 and rejects bad values", () => {
  assert.equal(readPoolMax({}), 10);
  assert.equal(readPoolMax({ PG_POOL_MAX: "8" }), 8);
  assert.throws(() => readPoolMax({ PG_POOL_MAX: "1" }));
});

test("companion history secret prefers COMPANION_HISTORY_SECRET", () => {
  const key = Buffer.alloc(32, 7).toString("base64url");
  assert.equal(readCompanionHistorySecret({ COMPANION_HISTORY_SECRET: key, AI_API_KEY: "other" }), key);
  assert.equal(readCompanionHistorySecret({ AI_API_KEY: "legacy" }), "legacy");
  assert.equal(readCompanionHistorySecret({}), undefined);
  assert.throws(() => readCompanionHistorySecret({ COMPANION_HISTORY_SECRET: "short" }));
});

test("leaderboard cache seconds stay in range", () => {
  assert.equal(readCacheSeconds({}), 30);
  assert.equal(readCacheSeconds({ LEADERBOARD_CACHE_SECONDS: "0" }), 0);
  assert.throws(() => readCacheSeconds({ LEADERBOARD_CACHE_SECONDS: "-1" }));
});
