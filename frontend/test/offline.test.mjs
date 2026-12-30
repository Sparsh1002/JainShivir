import assert from "node:assert/strict";
import { test } from "node:test";
import { createConnection, look, nextLook, passing, troubleOfStatus } from "../app/_components/connection.ts";
import { damaged, fingerprint, mayRead, offlineDays } from "../app/_components/offline-rules.ts";
import { connectionMessages } from "../app/_i18n/connection-messages.ts";

const hour = 3_600_000, day = 24 * hour, start = Date.parse("2026-12-01T00:00:00Z");
const works = async () => ({ status: 200 }), fails = async () => { throw new TypeError("no answer"); }, away = async () => ({ status: 502 });

test("no internet, no answer, and a server that is away are told apart by real requests", async () => {
  assert.equal(await look({ askServer: works, askSite: fails, joined: () => false }), "online", "an answer counts more than the browser's guess");
  assert.equal(await look({ askServer: fails, askSite: fails, joined: () => false }), "offline");
  assert.equal(await look({ askServer: fails, askSite: fails, joined: () => true }), "unreachable");
  assert.equal(await look({ askServer: away, askSite: works, joined: () => true }), "server");
  assert.deepEqual([401, 403, 404, 429, 500, 503].map(troubleOfStatus), ["ended", "denied", "missing", "often", "broken", "server"]);
  assert.ok(passing("slow") && passing("offline") && !passing("denied") && !passing(null));
  assert.ok(nextLook(0) < nextLook(3) && nextLook(50) === 30_000);
});

test("many failures share one look, and every return is counted", async () => {
  let ask = fails, looks = 0;
  const connection = createConnection({ askServer: () => { looks++; return ask(); }, askSite: fails, joined: () => false });
  assert.deepEqual(await Promise.all([connection.why(new TypeError()), connection.why(new TypeError())]), ["offline", "offline"]);
  assert.equal(looks, 1);
  assert.equal(connection.returns(), 0);
  ask = works;
  assert.equal(await connection.why(new TypeError()), "slow", "the connection is fine, so that one request was too slow");
  assert.equal(connection.returns(), 1);
  connection.answered(200);
  assert.equal(connection.returns(), 1);
});

test("downloads open for seven days after the last check, and a full login only for its own day", () => {
  assert.equal(offlineDays, 7);
  const owner = { id: "a", since: start, checkedAt: start, seenAt: start };
  assert.deepEqual([1 * hour, 25 * hour, 7 * day - 1, 7 * day].map((later) => { const { books, login } = mayRead(owner, start + later); return [books, login]; }),
    [[true, true], [true, false], [true, false], [false, false]]);
  assert.equal(mayRead({ ...owner, lockedAt: start }, start + hour).login, false, "a login the server ended is not used again");
  assert.equal(mayRead({ ...owner, seenAt: start + 8 * day }, start).books, false, "setting the clock back does not help");
  assert.equal(mayRead({ id: "a" }, start).books, false);
});

test("a cut or changed file is never taken for a whole one", async () => {
  const file = new TextEncoder().encode("%PDF-1.7 a small book");
  const hash = await fingerprint(file);
  assert.equal(await damaged(file.buffer, file.length, hash), false);
  assert.equal(await damaged(file.slice(0, 10).buffer, file.length, hash), true);
  const changed = file.slice(); changed[15] ^= 1;
  assert.equal(await damaged(changed.buffer, file.length, hash), true);
  assert.equal(await damaged(new TextEncoder().encode("<html>Sign in to the hotel</html>").buffer, 33, null), true);
});

test("messages about the connection have the same shape and blanks in every language", () => {
  const shape = (value) => typeof value === "string" ? [...value.matchAll(/\{\w+\}/g)].map(([blank]) => blank).sort()
    : Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, shape(inner)]));
  for (const locale of ["hi", "hinglish"]) assert.deepEqual(shape(connectionMessages[locale]), shape(connectionMessages.en), locale);
});
