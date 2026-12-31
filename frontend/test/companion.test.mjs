import assert from "node:assert/strict";
import { test } from "node:test";
import { citedIds, plainReply, readReply } from "../app/_components/companion-text.ts";
import { parsePreferences } from "../app/_components/device-boot.ts";
import { pachkhanTimes, sunTimes } from "../app/_components/sun.ts";
import { bestVoice, clientSpeakPieces, indianVoices, livePieces, speechParts } from "../app/_components/voices.ts";
import { accountMessages } from "../app/_i18n/account-messages.ts";
import { avatarMessages } from "../app/_i18n/avatar-messages.ts";
import { shellMessages } from "../app/_i18n/shell-messages.ts";
import { activityMessages } from "../app/_i18n/activity-messages.ts";
import { companionMessages } from "../app/_i18n/companion-messages.ts";
import { experienceMessages } from "../app/_i18n/experience-messages.ts";
import { extraMessages } from "../app/_i18n/extra-messages.ts";
import { helpMessages } from "../app/_i18n/help-messages.ts";
import { learningMessages } from "../app/_i18n/learning-messages.ts";
import { noticeMessages } from "../app/_i18n/notice-messages.ts";
import { quizMessages } from "../app/_i18n/quiz-messages.ts";
import { standingMessages } from "../app/_i18n/standing-messages.ts";
import { roleMessages } from "../app/_i18n/role-messages.ts";
import { teamMessages } from "../app/_i18n/team-messages.ts";

test("replies become plain blocks, and half-arrived source markers stay hidden", () => {
  assert.deepEqual(readReply("**Karma** matters. [[karma]]\n- one\n- two"), [
    { kind: "paragraph", pieces: [{ kind: "bold", text: "Karma" }, { kind: "text", text: " matters. " }, { kind: "cite", id: "karma" }] },
    { kind: "list", items: [[{ kind: "text", text: "one" }], [{ kind: "text", text: "two" }]] },
  ]);
  for (const part of ["[", "[[", "[[kar", "[[karma", "[[karma]"]) {
    assert.deepEqual(readReply(`Text ${part}`), [{ kind: "paragraph", pieces: [{ kind: "text", text: "Text" }] }], part);
  }
  assert.deepEqual(readReply("<b>hi</b>")[0].pieces, [{ kind: "text", text: "<b>hi</b>" }]);
  assert.deepEqual(citedIds("a [[karma]] b [[vows]] c [[karma]] [[made-up]]", ["karma", "vows"]), ["karma", "vows"]);
  assert.equal(plainReply("**Karma** matters. [[karma]]"), "Karma matters.");
});

test("saved device choices are checked before use", () => {
  const defaults = { textSize: "normal", contrast: "normal", firstPage: "home", calm: false, music: "tune", voice: "woman", speed: "normal", menu: "full", background: "page", sound: true, vibration: true, awake: true, tanpura: true, hidden: [] };
  for (const saved of [null, "", "null", "[]", "{broken", '{"textSize":"huge","calm":"yes"}']) assert.deepEqual(parsePreferences(saved), defaults, String(saved));
  assert.deepEqual(parsePreferences('{"textSize":"larger","calm":true,"sound":false}'), { ...defaults, textSize: "larger", calm: true, sound: false });
  assert.equal(parsePreferences('{"textSize":"largest"}').textSize, "larger", "the size that was removed becomes the biggest one left");
  assert.deepEqual(parsePreferences('{"contrast":"clear","firstPage":"quizzes"}'), { ...defaults, contrast: "clear", firstPage: "quizzes" });
  assert.equal(parsePreferences('{"voice":"man"}').voice, "man");
  assert.equal(parsePreferences('{"voice":"Microsoft Heera - Hindi (India)"}').voice, "woman", "device voices are no longer kept");
  assert.equal(parsePreferences('{"voice":""}').voice, "woman");
  assert.equal(parsePreferences('{"firstPage":"staff"}').firstPage, "home", "only pages everyone has");
  assert.equal(parsePreferences('{"music":false}').music, "off");
  assert.equal(parsePreferences('{"music":true}').music, "tune");
  assert.equal(parsePreferences('{"music":"navkar"}').music, "navkar");
});

function shape(value, path = "", found = {}) {
  if (typeof value === "string") found[path] = (value.match(/\{\w+\}/g) ?? []).sort().join();
  else for (const [key, inner] of Object.entries(value)) shape(inner, `${path}.${key}`, found);
  return found;
}

test("new texts have the same keys and placeholders in every language", () => {
  for (const messages of [companionMessages, extraMessages, experienceMessages, helpMessages, quizMessages, roleMessages, teamMessages,
    accountMessages, activityMessages, learningMessages, noticeMessages, standingMessages, shellMessages, avatarMessages]) {
    for (const locale of ["hi", "hinglish"]) assert.deepEqual(shape(messages[locale]), shape(messages.en), locale);
  }
});

test("sunrise and sunset match published times, and pachkhan times follow from them", () => {
  const near = (value, expected) => assert.ok(Math.abs(value - Date.parse(expected)) < 3 * 60_000, `${new Date(value).toISOString()} is not near ${expected}`);
  const london = sunTimes(2024, 6, 20, 51.5074, -0.1278);
  near(london.sunrise, "2024-06-20T03:43Z");
  near(london.sunset, "2024-06-20T20:21Z");
  const mumbai = sunTimes(2026, 12, 27, 19.076, 72.8777);
  near(mumbai.sunrise, "2026-12-27T07:09+05:30");
  near(mumbai.sunset, "2026-12-27T18:08+05:30");
  assert.equal(sunTimes(2024, 6, 20, 69.65, 18.96), null);
  const at = Object.fromEntries(pachkhanTimes(0, 12 * 3_600_000).map((item) => [item.name, item.at / 60_000]));
  assert.deepEqual(at, { sunrise: 0, navkarsi: 48, porsi: 180, sadhPorsi: 270, purimaddh: 360, avaddh: 540, sunset: 720 });
});

test("reading aloud uses an Indian voice, and long text is read in short parts", () => {
  const voice = (name, lang) => ({ name, lang, voiceURI: name });
  const voices = [voice("US", "en-US"), voice("Heera", "en-IN"), voice("Neerja Online (Natural)", "en-IN"), voice("Hindi", "hi_IN")];
  assert.deepEqual(indianVoices(voices, "en").map(({ name }) => name), ["Neerja Online (Natural)", "Heera", "Hindi"]);
  assert.equal(bestVoice(voices, "hi").name, "Hindi");
  assert.equal(bestVoice(voices, "en", "Heera").name, "Heera");
  assert.equal(bestVoice([voices[0]], "en"), undefined);
  assert.deepEqual(speechParts("जय जिनेन्द्र। One. Two?"), ["जय जिनेन्द्र।", "One.", "Two?"]);
  const parts = speechParts("word ".repeat(200));
  assert.ok(parts.length > 4 && parts.every((part) => part.length <= 200));
});

test("a live answer starts with a short piece and loses no words", () => {
  const answer = "गुस्सा आना स्वाभाविक है, लेकिन उसे संभालना हमारे हाथ में है। जब भी क्रोध आए, पहले तीन गहरी साँस लीजिए और मन में नवकार मंत्र बोलिए। Mahavir Swami taught that forgiveness is the ornament of the brave.";
  const pieces = livePieces(speechParts(answer));
  assert.equal(pieces.join(" "), answer);
  assert.ok(pieces[0].length <= 38 && pieces.every((piece) => piece.length <= 200 && piece.length > 3), JSON.stringify(pieces));
  assert.deepEqual(livePieces(["Lekin use sambhalna hamare haath mein hai."]), ["Lekin use sambhalna hamare", "haath mein hai."]);
});

test("on-device speak keeps sentences in one flowing paragraph", () => {
  const answer = "गुस्सा आना स्वाभाविक है। लेकिन उसे संभालना हमारे हाथ में है। Mahavir Swami taught forgiveness.";
  const parts = speechParts(answer);
  const pieces = clientSpeakPieces(parts);
  assert.equal(pieces.length, 1);
  assert.equal(pieces[0], parts.join(" "));
});
