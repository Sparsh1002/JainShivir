import assert from "node:assert/strict";
import test from "node:test";
import { holdResult, saveWaiting, waitingResults } from "../app/_components/practice-results.ts";

const storage = new Map();
const working = {
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => void storage.set(key, String(value)),
  removeItem: (key) => void storage.delete(key),
};
const result = (id) => ({ id, answered: 5, correct: 4 });
const answer = (status) => async () => ({ ok: status === 200, status });

test.beforeEach(() => {
  storage.clear();
  globalThis.localStorage = working;
});

test("a practice result waits until the server has it, then is removed", async () => {
  holdResult("asha", result("a"));
  holdResult("asha", result("b"));
  assert.equal(await saveWaiting("asha", answer(503)), 2);
  assert.deepEqual(waitingResults("asha").map(({ id }) => id), ["a", "b"]);

  const sent = [];
  assert.equal(await saveWaiting("asha", async ({ id }) => { sent.push(id); return { ok: true, status: 200 }; }), 0);
  assert.deepEqual(sent, ["a", "b"], "oldest first, each once, with the id it was kept under");
  assert.equal(storage.size, 0);
});

test("results of another account on the same device are not sent", async () => {
  holdResult("asha", result("a"));
  assert.equal(await saveWaiting("naman", () => assert.fail("nothing of Naman's is waiting")), 0);
  assert.equal(waitingResults("asha").length, 1);
});

test("a result the server refuses as invalid does not block the next one", async () => {
  holdResult("asha", result("bad"));
  holdResult("asha", result("good"));
  assert.equal(await saveWaiting("asha", async ({ id }) => id === "bad" ? { ok: false, status: 400 } : { ok: true, status: 200 }), 0);
});

test("without browser storage the result is still kept while the app is open", async () => {
  const blocked = () => { throw new Error("storage is off"); };
  globalThis.localStorage = { getItem: blocked, setItem: blocked, removeItem: blocked };
  holdResult("ila", result("a"));
  assert.equal(await saveWaiting("ila", answer(0)), 1);
  assert.equal(await saveWaiting("ila", answer(200)), 0);
});

test("damaged storage is treated as empty", () => {
  storage.set("shivir-practice-unsaved:asha", "{broken");
  assert.deepEqual(waitingResults("asha"), []);
});
