import assert from "node:assert/strict";
import { test } from "node:test";
import { ways } from "../../backend/src/companion/ways.ts";
import { closingVerse, petalPlaces, presenceOf, serverAway } from "../app/_components/presence.ts";
import { gathas } from "../app/_i18n/gathas.ts";
import { teacherMessages } from "../app/_i18n/teacher-messages.ts";
import { voiceOf } from "../app/_components/teacher.ts";
import { defaults } from "../app/_components/device-boot.ts";

const quiet = { online: true, failed: false, loaded: true, listening: false, understanding: false, busy: false, writing: false, speaking: false };

test("the word under his name follows what is really happening", () => {
  for (const [change, expected] of [
    [{}, "online"], [{ loaded: false }, "connecting"], [{ online: false }, "offline"], [{ failed: true }, "offline"], [{ failed: true, loaded: false }, "offline"],
    [{ listening: true }, "online"], [{ understanding: true }, "online"], [{ busy: true }, "thinking"], [{ busy: true, writing: true }, "typing"], [{ speaking: true }, "speaking"],
    // Losing the internet while waiting is not thinking, and text that arrives is proof of a connection.
    [{ busy: true, online: false }, "offline"], [{ busy: true, writing: true, failed: true }, "typing"], [{ speaking: true, online: false }, "offline"],
  ]) assert.equal(presenceOf({ ...quiet, ...change }), expected, JSON.stringify(change));
  assert.deepEqual([200, 400, 401, 429, 500, 502, 503, 504].filter(serverAway), [502, 503, 504]);
});

test("the three ways into an answer are the exact sentences the server knows", () => {
  for (const [way, sentences] of Object.entries(ways)) {
    for (const [locale, sentence] of Object.entries(sentences)) assert.equal(teacherMessages[locale].ways[way].ask, sentence, `${way} ${locale}`);
  }
});

test("Sadhu ji is male voice, Sadhvi ji is female; Settings default is woman", () => {
  assert.equal(voiceOf("sadhu"), "man");
  assert.equal(voiceOf("sadhvi"), "woman");
  assert.equal(defaults.voice, "woman");
});

test("the closing verse fits the newest topic, and changes by day without one", () => {
  const ids = gathas.map(({ id }) => id);
  assert.equal(closingVerse(["ahimsa", "karma"], ids, 0), "appa-katta");
  assert.equal(closingVerse(["karma", "pratikraman"], ids, 0), "khamemi");
  assert.equal(closingVerse(["unknown"], ids, 1), ids[1]);
  assert.equal(new Set(ids.map((_, day) => closingVerse([], ids, day))).size, ids.length);
});

test("the lotus has one petal for each topic, spread evenly in two rings", () => {
  for (const total of [23, 30]) {
    const places = petalPlaces(total);
    assert.equal(places.length, total);
    assert.equal(new Set(places.map(({ outer, turn }) => `${outer} ${turn}`)).size, total);
    assert.ok(places.filter(({ outer }) => outer).length > total / 2);
  }
});

test("the chat's words have the same keys and placeholders in every language", () => {
  const shape = (value, path = "") => typeof value === "string" ? [`${path} ${(value.match(/\{\w+\}/g) ?? []).sort()}`] : Object.entries(value).flatMap(([key, inner]) => shape(inner, `${path}.${key}`));
  for (const locale of ["hi", "hinglish"]) assert.deepEqual(shape(teacherMessages[locale]), shape(teacherMessages.en), locale);
});
