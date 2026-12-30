import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { inWordsOf as onServer } from "../../backend/src/companion/who.ts";
import { changeKept, chatKeptKey, parseKept, readKept } from "../app/_components/chat-keep.ts";
import { chooseTeacher, inWordsOf, teachers, voiceOf, wordsOf } from "../app/_components/teacher.ts";
import { fittingVoice, soundFile, speechParts, voiceKey } from "../app/_components/voices.ts";
import { chatMessages } from "../app/_i18n/chat-messages.ts";
import { companionMessages } from "../app/_i18n/companion-messages.ts";
import { dailyMessages } from "../app/_i18n/daily-messages.ts";
import { experienceMessages } from "../app/_i18n/experience-messages.ts";
import { helpMessages } from "../app/_i18n/help-messages.ts";
import { profilePageMessages } from "../app/_i18n/profile-page-messages.ts";
import { shellMessages } from "../app/_i18n/shell-messages.ts";
import { shivirMessages } from "../app/_i18n/shivir-messages.ts";
import { teacherMessages } from "../app/_i18n/teacher-messages.ts";
import { fixed, wanted } from "../scripts/voice-texts.mjs";

const locales = ["en", "hi", "hinglish"];
const read = (file) => readFile(new URL(`../app/_components/${file}`, import.meta.url), "utf8");
const all = (value) => typeof value === "string" ? [value] : Object.values(value).flatMap(all);
const withNames = { companionMessages, teacherMessages, chatMessages, experienceMessages, shellMessages, shivirMessages, profilePageMessages, dailyMessages };

test("every avatar gives the right teacher and voice, and nothing chosen gives Sadhu ji", async () => {
  const source = await read("sadhak.tsx");
  const faces = Object.fromEntries([.../(shravak|shravika): (\[[^\]]+\])/g[Symbol.matchAll](source)].map(([, kind, list]) => [kind, JSON.parse(list)]));
  assert.deepEqual(Object.values(faces).map(({ length }) => length), [8, 8]);
  // The same rule as kindOf, which decides for the drawn person.
  assert.match(source, /kindOf = \(person: Person\): Kind => faces\.shravak\.some\(\(value\) => value === person\) \? "shravak" : "shravika"/);
  for (const [kind, teacher, voice] of [["shravak", "sadhu", "man"], ["shravika", "sadhvi", "woman"]]) {
    assert.equal(chooseTeacher({ avatar: kind, unsure: false }), teacher);
    assert.equal(chooseTeacher({ avatar: kind, last: "sadhu", unsure: true }), teacher, "a known avatar counts more than the last one");
    assert.equal(voiceOf(teacher), voice);
  }
  assert.equal(chooseTeacher({ avatar: null, unsure: false }), "sadhu");
  assert.equal(chooseTeacher({ avatar: null, last: "sadhvi", unsure: false }), "sadhu", "an initial is not a choice");
  assert.equal(chooseTeacher({ avatar: null, last: "sadhvi", unsure: true }), "sadhvi", "a photo keeps the last teacher");
  assert.equal(chooseTeacher({ avatar: null, unsure: true }), "sadhu");
});

test("the switch wins over the avatar, for each account by itself", () => {
  for (const chosen of teachers) for (const avatar of ["shravak", "shravika", null]) for (const unsure of [true, false]) assert.equal(chooseTeacher({ chosen, avatar, last: "sadhu", unsure }), chosen);
  const box = new Map();
  globalThis.localStorage = { getItem: (key) => box.get(key) ?? null, setItem: (key, value) => box.set(key, value) };
  try {
    changeKept("asha", { teacher: "sadhu", avatarTeacher: "sadhvi" });
    changeKept("ravi", { teacher: "sadhvi" });
    changeKept("asha", { length: "short" });
    assert.deepEqual(readKept("asha"), { teacher: "sadhu", avatarTeacher: "sadhvi", length: "short" });
    assert.deepEqual(readKept("ravi"), { teacher: "sadhvi" });
    assert.deepEqual(readKept("someone"), {});
    assert.deepEqual(parseKept(JSON.stringify({ me: { teacher: "guru", avatarTeacher: 1 } }), "me"), {});
    assert.ok(box.has(chatKeptKey));
  } finally {
    delete globalThis.localStorage;
  }
});

// Forms that show whether a man or a woman speaks, in Hindi and in Hinglish.
const his = /साधु(?! *(?:जी )?(?:या|और|-)? ?साध्वी)|सकता हूँ|ऊँगा|देंगे|(?:सुन|समझ|सोच|लिख|बोल|जुड़) रहे हैं|सहायक|\bSadhu\b|\bsakta hoon|\w+unga\b|\bdenge\b|(?:sun|samajh|soch|likh|bol|jud) rahe hain/i;
const hers = /साध्वी|सकती हूँ|ऊँगी|देंगी|(?:सुन|समझ|सोच|लिख|बोल|जुड़) रही हैं|सहायिका|\bSadhvi\b|\bsakti hoon|\w+ungi\b|\bdengi\b|(?:sun|samajh|soch|likh|bol|jud) rahi hain/i;

test("no form of his in her words, none of hers in his, and no mark is left over", () => {
  for (const [name, messages] of Object.entries(withNames)) {
    for (const locale of locales) {
      const { teachers: names, ...texts } = messages[locale];
      if (name === "chatMessages") assert.deepEqual(Object.keys(names), [...teachers]);
      for (const teacher of teachers) {
        const words = all(wordsOf(texts, teacher));
        for (const text of words) {
          assert.doesNotMatch(text, /\{[^{}]*\||\|[^{}]*\}/, text);
          assert.doesNotMatch(text, teacher === "sadhvi" ? his : hers, `${name} ${locale}`);
        }
        // The English status words are the same for both.
        if (all(texts).some((text) => text.includes("|"))) assert.ok(words.some((text) => (teacher === "sadhvi" ? hers : his).test(text)), `${name} ${locale} ${teacher}`);
      }
    }
  }
  assert.equal(wordsOf(chatMessages.hi, "sadhvi"), wordsOf(chatMessages.hi, "sadhvi"), "the same object, so nothing is drawn again");
  assert.equal(wordsOf(teacherMessages.hi, "sadhvi").presence.typing, "लिख रही हैं…");
  assert.equal(wordsOf(shellMessages.en, "sadhvi").ask, "Ask Sadhvi ji: “{text}”", "places to fill in stay");
  for (const teacher of teachers) assert.equal(onServer("{a|b} {c} {द|ध}", teacher), inWordsOf("{a|b} {c} {द|ध}", teacher));
});

test("no screen shows a text with both forms in it", async () => {
  // Each file that takes these texts puts them in the words of the teacher.
  const files = ["companion.tsx", "finder.tsx", "shivir-home.tsx", "teacher-memory.tsx", "profile-panel.tsx", "workspace.tsx"];
  for (const file of files) assert.match(await read(file), /wordsOf\(/, file);
  for (const locale of locales) for (const text of all(helpMessages[locale])) assert.doesNotMatch(text, /\|/, "Help speaks of both");
});

test("a teacher is never heard in the other voice", () => {
  const voice = (name, lang, first = false) => ({ name, lang, voiceURI: name, default: first });
  const windows = [voice("Microsoft David", "en-US", true), voice("Microsoft Heera", "en-IN"), voice("Microsoft Ravi", "en-IN"), voice("Microsoft Hemant", "hi-IN"), voice("Microsoft Kalpana", "hi-IN")];
  for (const locale of locales) {
    assert.match(fittingVoice(windows, locale, "woman").name, /Heera|Kalpana/);
    assert.match(fittingVoice(windows, locale, "man").name, /Ravi|Hemant/);
  }
  assert.equal(fittingVoice([voice("Google हिन्दी", "hi-IN")], "hi", "man"), null, "only the wrong voice: silence and a line about it");
  assert.equal(fittingVoice([voice("Hindi India", "hi-IN")], "hi", "woman").name, "Hindi India", "nobody can tell");
  assert.equal(fittingVoice([], "hi", "woman"), undefined);
  assert.equal(fittingVoice([voice("Microsoft David", "en-US", true)], "en", "woman"), null);
  assert.equal(soundFile("abc", "woman"), "woman/abc");
  assert.equal(soundFile("woman/abc", "woman"), "woman/abc");
  assert.equal(soundFile("woman/abc", "man"), undefined);
  assert.equal(soundFile(undefined, "man"), undefined);
});

test("what only one teacher says is recorded in that voice only", () => {
  const alone = [...wanted.values()].filter(({ voice }) => voice);
  assert.ok(alone.length > 0);
  for (const { text, voice, lang } of alone) assert.match(text, voice === "woman" ? hers : his, `${lang} ${text}`);
  // Everything the two say, in all languages, has its place in the list for the right voice.
  for (const [at, texts] of fixed.entries()) {
    for (const text of all(texts)) for (const part of speechParts(text)) assert.ok([undefined, voiceOf(teachers[at % 2])].includes(wanted.get(voiceKey(part))?.voice), part);
  }
});
