import assert from "node:assert/strict";
import { test } from "node:test";
import { buildApp } from "../src/app.js";

const webOrigin = "http://localhost:3000";

test("health returns the API status and is not cacheable", async (t) => {
  const app = buildApp({ webOrigins: [webOrigin] });
  t.after(() => app.close());

  const response = await app.inject({ method: "GET", url: "/health" });

  assert.equal(response.statusCode, 200);
  assert.equal(response.headers["cache-control"], "no-store");
  assert.deepEqual(response.json(), { status: "ok" });
});

test("only configured web origins receive CORS permission", async (t) => {
  const app = buildApp({ webOrigins: [webOrigin] });
  t.after(() => app.close());

  const allowed = await app.inject({ url: "/health", headers: { origin: webOrigin } });
  const other = await app.inject({
    url: "/health",
    headers: { origin: "https://other.invalid" },
  });

  assert.equal(allowed.headers["access-control-allow-origin"], webOrigin);
  assert.equal(other.headers["access-control-allow-origin"], undefined);
});

test("one address cannot flood the readiness check, and health keeps answering", async (t) => {
  const app = buildApp({ webOrigins: [], checkDatabase: async () => {} });
  t.after(() => app.close());
  const statuses = await Promise.all(Array.from({ length: 125 }, async () => (await app.inject({ url: "/ready" })).statusCode));
  assert.deepEqual([statuses.filter((status) => status === 200).length, statuses.filter((status) => status === 429).length], [120, 5]);
  assert.equal((await app.inject({ url: "/health" })).statusCode, 200);
});

test("readiness requires a working database while liveness stays independent", async (t) => {
  const missing = buildApp({ webOrigins: [] });
  let databaseUp = true;
  const configured = buildApp({
    webOrigins: [],
    async checkDatabase() {
      if (!databaseUp) throw new Error("Internal connection details");
    },
  });
  t.after(() => Promise.all([missing.close(), configured.close()]));

  const unconfigured = await missing.inject({ url: "/ready" });
  assert.equal(unconfigured.statusCode, 503);
  assert.deepEqual(unconfigured.json(), { status: "not_ready" });

  const ready = await configured.inject({ url: "/ready" });
  assert.equal(ready.statusCode, 200);
  assert.equal(ready.headers["cache-control"], "no-store");
  assert.deepEqual(ready.json(), { status: "ready" });

  databaseUp = false;
  const unavailable = await configured.inject({ url: "/ready" });
  assert.equal(unavailable.statusCode, 503);
  assert.deepEqual(unavailable.json(), { status: "not_ready" });
  assert.equal((await configured.inject({ url: "/health" })).statusCode, 200);
});
