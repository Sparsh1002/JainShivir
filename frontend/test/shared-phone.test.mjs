import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { loginReturned, sessionEndedEvent, sessionFetch } from "../app/api-url.ts";
import { companionKey, keepCompanionOf } from "../app/_components/companion-store.ts";
import { confirmedTime, mayRead } from "../app/_components/offline-rules.ts";

const source = (name) => readFile(new URL(`../app/_components/${name}`, import.meta.url), "utf8");

test("after a login ended only the same person finds the chat again", () => {
  const kept = new Map();
  globalThis.window = { sessionStorage: { getItem: (key) => kept.get(key) ?? null, removeItem: (key) => kept.delete(key) } };
  const chat = JSON.stringify({ accountId: "a", messages: [] });
  kept.set(companionKey, chat);
  keepCompanionOf("a");
  assert.equal(kept.get(companionKey), chat);
  keepCompanionOf("b");
  assert.equal(kept.size, 0);
  kept.set(companionKey, "{ broken");
  keepCompanionOf("a");
  assert.equal(kept.size, 0);
});

const answers = (...codes) => {
  const sent = [];
  globalThis.window = Object.assign(new EventTarget(), { location: { origin: "http://127.0.0.1:3000" } });
  globalThis.fetch = async (url, { method = "GET" }) => {
    sent.push(`${method} ${new URL(url).pathname}`);
    return new Response(null, { status: codes.shift() ?? 204 });
  };
  return sent;
};
const soon = () => new Promise((resolve) => setTimeout(resolve, 5));

test("what was being saved when the login ended is sent once the same person is back", async () => {
  const sent = answers(401);
  window.addEventListener(sessionEndedEvent, (event) => event.preventDefault());
  let status;
  const saving = sessionFetch("/marks", { method: "PATCH" }).then((response) => { status = response.status; });
  await soon();
  assert.deepEqual([sent.length, status], [1, undefined]);
  loginReturned(true);
  await saving;
  assert.deepEqual([sent, status], [["PATCH /marks", "PATCH /marks"], 204]);
});

test("nothing of the last person is sent for somebody else, or after its page was left", async () => {
  const sent = answers(401, 401);
  window.addEventListener(sessionEndedEvent, (event) => event.preventDefault());
  const page = new AbortController();
  const saving = assert.rejects(sessionFetch("/marks", { method: "PATCH" }), { name: "AbortError" });
  const reading = assert.rejects(sessionFetch("/marks", { signal: page.signal }), { name: "AbortError" });
  await soon();
  page.abort();
  await reading;
  loginReturned(false);
  await saving;
  assert.equal(sent.length, 2);
});

test("without a page that asks to sign in, or without an answer, a request ends as before", async () => {
  answers(401, 401);
  let ended = 0;
  window.addEventListener(sessionEndedEvent, () => ended++);
  assert.equal((await sessionFetch("/marks")).status, 401);
  assert.equal((await sessionFetch("/auth/otp/verify", { method: "POST" })).status, 401);
  globalThis.fetch = async () => { throw new TypeError("offline"); };
  await assert.rejects(sessionFetch("/marks"), TypeError);
  assert.equal(ended, 1);
});

test("the app stays under the page that asks to sign in, out of sight and out of reach", async () => {
  const signIn = await source("sign-in.tsx");
  assert.match(signIn, /className="signed-in" inert=\{ended\} data-ended=/);
  assert.match(signIn, /if \(app && !ended\) return <>\{app\}\{null\}<\/>;/);
  assert.match(signIn, /if \(app\) return <>\{app\}<LoginCover>/);
  assert.match(await readFile(new URL("../app/_styles/login-cover.css", import.meta.url), "utf8"), /\.signed-in\[data-ended\] \* \{ visibility: hidden !important; \}/);
});

test("a clock that runs ahead does not add days to the downloads", () => {
  const now = Date.parse("2026-12-28T00:00:00Z"), day = 86_400_000, date = new Date(now).toUTCString();
  assert.equal(confirmedTime(now + 30 * day, date), now);
  assert.equal(confirmedTime(now - day, date), now - day);
  assert.equal(confirmedTime(now, null), now);
  const checkedAt = confirmedTime(now + 30 * day, date);
  assert.equal(mayRead({ id: "a", checkedAt, seenAt: checkedAt }, now + 8 * day).books, false);
});

test("every way back from a picture asks before it is lost", async () => {
  const backs = [...(await source("photo-sheet.tsx")).matchAll(/onBack=\{(.+?)\} on/g)].map(([, what]) => what);
  assert.equal(backs.length, 2);
  for (const back of backs) assert.match(back, /mayLeave\(\)/);
});
