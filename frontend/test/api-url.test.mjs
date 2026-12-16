import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveApiUrl } from "../app/api-url.ts";

test("staging uses the same HTTPS origin and keeps the API prefix for every locale", () => {
  const page = "https://stage.example.test/hi/";
  assert.equal(resolveApiUrl("/auth/session", page, "/api").href, "https://stage.example.test/api/auth/session");
  assert.equal(resolveApiUrl("/auth/registration/locations?state=MH", page, "/api").href,
    "https://stage.example.test/api/auth/registration/locations?state=MH");
});

test("local and split-origin previews keep their configured backend", () => {
  assert.equal(resolveApiUrl("/health", "http://127.0.0.1:3000").href, "http://127.0.0.1:4000/health");
  assert.equal(resolveApiUrl("/health", "http://127.0.0.1:3003", "http://127.0.0.1:4004").href, "http://127.0.0.1:4004/health");
  assert.equal(resolveApiUrl("/ready", "https://stage.example.test", "https://api.example.test").href, "https://api.example.test/ready");
});
