import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { beforeEach, test } from "node:test";
import * as server from "../../backend/src/logs/events.ts";

// The app's files leave out ".ts" when they import each other.
registerHooks({ resolve(name, context, next) {
  try { return next(name, context); } catch (error) { if (name.startsWith(".")) return next(`${name}.ts`, context); throw error; }
} });

const store = () => Object.defineProperties({}, {
  getItem: { value(key) { return this[key] ?? null; } }, setItem: { value(key, text) { this[key] = text; } }, removeItem: { value(key) { delete this[key]; } },
});
const me = "20000000-0000-4000-8000-000000000001";
const page = Object.assign(new EventTarget(), { visibilityState: "visible", documentElement: { dataset: { themePreference: "dark" } } });
const site = Object.assign(new EventTarget(), { location: { origin: "http://127.0.0.1:3000", pathname: "/en/" }, matchMedia: () => ({ matches: false }) });
class Input extends EventTarget { type = "search"; get value() { throw new Error("The words were read"); } }
let sent, answer, online = true;
Object.assign(globalThis, { document: page, window: site, HTMLInputElement: Input });
Object.defineProperty(globalThis, "navigator", { value: { get onLine() { return online; }, userAgent: "Mozilla/5.0 Chrome/140.0 Mobile Safari/537.36" }, configurable: true });
globalThis.fetch = async (url, options) => {
  if (!String(url).endsWith("/app-records")) return new Response("{}", { status: String(url).includes("broken") ? 503 : 200, headers: { "X-Request-Id": "10000000-0000-4000-8000-000000000009" } });
  const body = JSON.parse(options.body);
  sent.push(body);
  return { status: answer(body) };
};

const { browserFamily, feedbackContext, openedPage, reportError, startTracking, track, trackAccount, usageEvents } = await import("../app/_components/track.ts");
const { sessionFetch } = await import("../app/api-url.ts");
const settle = () => new Promise((resolve) => setTimeout(resolve, 5));
const hide = async () => {
  page.visibilityState = "hidden";
  page.dispatchEvent(new Event("visibilitychange"));
  await settle();
};
const names = () => sent.flatMap(({ events }) => events.map(({ event }) => event));
let stop;

beforeEach(async () => {
  stop?.();
  Object.assign(globalThis, { localStorage: store(), sessionStorage: store() });
  [sent, answer, online] = [[], () => 204, true];
  stop = startTracking();
  await hide();
  sent = [];
});

test("the app and the server know the same events, with the same details", () => {
  assert.deepEqual(Object.fromEntries(Object.entries(usageEvents).map(([name, props]) => [name, [...props]])),
    Object.fromEntries(Object.entries(server.usageEvents).map(([name, props]) => [name, Object.keys(props)])));
});

test("everything the app sends is accepted by the server's own check", async () => {
  const leave = trackAccount(me);
  openedPage("library");
  openedPage("library");
  for (const name of ["quiz_started", "samayik_finished", "book_downloaded"]) track(name);
  site.dispatchEvent(new Event("shivir:theme"));
  const field = new Input();
  field.addEventListener("change", (event) => { Object.defineProperty(event, "target", { value: field }); });
  const change = new Event("change");
  Object.defineProperty(change, "target", { value: field });
  page.dispatchEvent(change);
  await sessionFetch("/companion/ask", { method: "POST", body: "{}" });
  await sessionFetch("/broken?q=asha");
  reportError("render", new TypeError("x is not a function"));
  await hide();
  assert.equal(sent.length, 1);
  assert.deepEqual(names(), ["page_opened", "quiz_started", "samayik_finished", "book_downloaded", "look_changed", "search_used", "question_asked"]);
  assert.deepEqual(sent[0].errors.map(({ kind, page: where, requestId }) => [kind, where, requestId]), [["answer", "library", "10000000-0000-4000-8000-000000000009"], ["render", "library", null]]);
  assert.equal(sent[0].by, me);
  assert.ok(server.readBatch(sent[0]), "the server refuses this batch");
  assert.ok(!JSON.stringify(sent).includes("asha"));
  leave();
  await hide();
});

test("feedback names the page before the profile, and the last failed request for ten minutes", async (t) => {
  const leave = trackAccount(me);
  openedPage("quizzes");
  openedPage("profile");
  assert.deepEqual(feedbackContext(), { version: "dev", page: "quizzes", requestId: null, device: "web" });
  openedPage("library");
  await sessionFetch("/broken").catch(() => undefined);
  openedPage("home");
  openedPage("profile");
  assert.deepEqual([feedbackContext().page, feedbackContext().requestId], ["library", "10000000-0000-4000-8000-000000000009"]);
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() + 11 * 60_000 });
  assert.deepEqual([feedbackContext().page, feedbackContext().requestId], ["home", null]);
  t.mock.timers.reset();
  // The next person on this phone gets nothing of it.
  leave();
  assert.equal(feedbackContext().requestId, null);
});

test("what people typed never leaves with an error, and one fault cannot flood", async () => {
  reportError("error", new Error("Chatwordkarma 9876501234"));
  reportError("error", "Chatwordkarma");
  reportError("error", Object.assign(new Error("Chatwordkarma"), { stack: "Error: Chatwordkarma\nChatwordkarma\n    at ask (https://camp.test/a.js:1:2)" }));
  reportError("error", new TypeError("Failed to fetch"));
  reportError("error", new DOMException("Stopped", "AbortError"));
  await hide();
  for (let count = 0; count < 50; count++) reportError("error", new RangeError("again"));
  await hide();
  assert.ok(!JSON.stringify(sent).includes("Chatwordkarma") && !JSON.stringify(sent).includes("98765"));
  assert.equal(sent.flatMap(({ errors }) => errors).filter(({ name }) => name === "RangeError").length, 3);
  assert.ok(!sent.some(({ errors }) => errors.some(({ message }) => /fetch|Stopped/.test(message))));
});

test("without internet it waits, is sent once with the same number, and what the server refuses is dropped", async () => {
  online = false;
  track("quiz_started");
  await hide();
  assert.equal(sent.length, 0);
  online = true;
  answer = () => 503;
  site.dispatchEvent(new Event("online"));
  await settle();
  answer = () => 204;
  site.dispatchEvent(new Event("online"));
  await settle();
  assert.equal(sent.length, 2);
  assert.equal(sent[0].id, sent[1].id);
  answer = () => 400;
  track("quiz_finished");
  await hide();
  await hide();
  assert.equal(sent.length, 3);
  assert.deepEqual(Object.keys(localStorage).filter((key) => /records-(?!language)/.test(key)), []);
});

test("after somebody signs out, nothing that waits says whose it was", async () => {
  online = false;
  const leave = trackAccount(me);
  track("samayik_started");
  await hide();
  assert.ok(JSON.stringify(localStorage).includes(me));
  track("samayik_finished");
  leave();
  assert.ok(!JSON.stringify(localStorage).includes(me));
  online = true;
  await hide();
  assert.deepEqual(names().sort(), ["samayik_finished", "samayik_started"]);
  assert.ok(sent.every(({ by }) => by === null));
});

test("blocked storage, a dead connection, and an address without https never reach the page", async () => {
  const blocked = () => { throw new Error("blocked"); };
  globalThis.localStorage = { getItem: blocked, setItem: blocked, removeItem: blocked };
  answer = () => { throw new TypeError("no answer"); };
  track("quiz_started");
  await hide();
  answer = () => 204;
  await hide();
  assert.deepEqual(names(), ["quiz_started", "quiz_started"]);
  const { randomUUID } = crypto;
  crypto.randomUUID = undefined;
  track("quiz_started");
  await hide();
  crypto.randomUUID = randomUUID;
  assert.equal(sent.length, 2);
});

test("browsers are told apart only by family", () => {
  for (const [agent, family] of [["Chrome/140 Safari/537", "chrome"], ["Version/18 Mobile Safari/604", "safari"], ["CriOS/140 Safari/604", "chrome"], ["SamsungBrowser/27 Chrome/125", "samsung"], ["Chrome/140 Edg/140", "edge"], ["Firefox/140", "firefox"], ["", "other"]]) {
    assert.equal(browserFamily(agent), family);
    assert.ok(server.browsers.includes(family));
  }
});

test("a page that is being left sends everything at once, and nothing twice", async () => {
  const leave = trackAccount(me);
  answer = () => 503;
  for (const name of ["quiz_started", "samayik_finished", "book_downloaded"]) { track(name); await hide(); }
  // Three batches wait. The server is slow now, so nothing comes back while the page closes.
  sent = [];
  const { fetch } = globalThis;
  let finish;
  const slow = new Promise((resolve) => { finish = resolve; });
  globalThis.fetch = async (url, options) => { sent.push(JSON.parse(options.body)); assert.equal(options.headers, undefined, "only plain text needs no request before it"); await slow; return { status: 204 }; };
  page.dispatchEvent(new Event("visibilitychange"));
  site.dispatchEvent(new Event("pagehide"));
  await settle();
  assert.deepEqual(names().sort(), ["book_downloaded", "quiz_started", "samayik_finished"]);
  assert.equal(new Set(sent.map(({ id }) => id)).size, 3);
  finish();
  await settle();
  globalThis.fetch = fetch;
  sent = [];
  await hide();
  assert.deepEqual(sent, []);
  leave();
});
