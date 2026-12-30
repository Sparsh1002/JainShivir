import assert from "node:assert/strict";
import { test } from "node:test";
import { toHinglish } from "../app/_components/hinglish.ts";
import { quizNotices } from "../app/_components/notices.ts";
import { findIssues, isTranslated, packQuestion, textsOf, unpackQuestion, withTexts } from "../app/_components/quiz-draft.ts";
import { learningMessages } from "../app/_i18n/learning-messages.ts";

const question = (options, correctOption, prompt = "Q") => ({ prompt, options, correctOption, explanation: "", seconds: null, translations: {} });

test("a saved question keeps the right answer when blank options are dropped", () => {
  assert.deepEqual(packQuestion(question(["", "One", "", " Two "], 3)), question(["One", "Two"], 1));
  assert.equal(packQuestion({ ...question(["One", "Two"], 0), seconds: 45 }).seconds, 45, "its own time stays with it");
  assert.equal(packQuestion(question(["One", "", "Two", ""], 1)), null, "the marked answer is blank");
  assert.equal(packQuestion(question(["One", "", "", ""], 0)), null, "one option is not a choice");
  assert.equal(packQuestion(question(["One", " One", "", ""], 0)), null, "options must differ");
  assert.equal(packQuestion(question(["One", "Two"], 0, "  ")), null, "the question is blank");
});

test("translations follow their options, and unfinished ones are not offered", () => {
  const hi = { prompt: "प्रश्न", options: ["", "एक", "", "दो"], explanation: "" };
  const draft = { ...question(["", "One", "", "Two"], 3), translations: { hi } };
  assert.equal(isTranslated(draft, "hi"), true);
  assert.equal(isTranslated(draft, "hinglish"), false);
  const packed = packQuestion(draft);
  assert.deepEqual(packed.translations.hi.options, ["एक", "दो"]);
  assert.deepEqual(unpackQuestion(packed).translations.hi.options, ["एक", "दो", "", ""]);
  const texts = textsOf(draft);
  assert.deepEqual(texts, ["Q", "One", "Two"]);
  assert.deepEqual(withTexts(draft, ["A", "B", "C"]), { prompt: "A", options: ["", "B", "", "C"], explanation: "" });
});

test("the builder names what is missing before a quiz can be published", () => {
  const now = Date.parse("2026-12-27T10:00:00Z");
  const times = { mode: "scheduled", opensAt: "2026-12-27T11:00:00Z", closesAt: "2026-12-27T12:00:00Z" };
  assert.deepEqual(findIssues({ ...times, title: "Quiz", questions: [question(["One", "Two"], 0)] }, now), []);
  assert.deepEqual(findIssues({ ...times, closesAt: times.opensAt, title: " ", questions: [question(["One"], 0)] }, now),
    [{ kind: "noTitle" }, { kind: "badTime" }, { kind: "badQuestion", index: 0 }]);
  const long = { ...question(["One", "Two"], 0), translations: { hinglish: { prompt: "a".repeat(401), options: ["1", "2"], explanation: "" } } };
  assert.deepEqual(findIssues({ ...times, title: "Quiz", questions: [long] }, now), [{ kind: "tooLong", index: 0, locale: "hinglish" }]);
});

test("Hindi can be written in Latin letters without AI", () => {
  for (const [hindi, latin] of [["कर्म क्या है?", "Karm kya hai?"], ["महावीर", "Mahavir"], ["२४", "24"], ["ॐ ह्रीं नमः", "Om hreem namah"], ["Jain", "Jain"]]) assert.equal(toHinglish(hindi), latin);
});

test("notices show one line for each quiz, most urgent first, and nothing for a finished one", () => {
  const at = (hours) => new Date(Date.parse("2026-12-27T10:00:00Z") + hours * 3_600_000).toISOString();
  const quiz = (id, changes) => ({
    id, mode: "scheduled", opensAt: at(-1), closesAt: at(2), attempt: "new", liveOpen: false, registered: false, publishedAt: at(-200), serverNow: at(0), ...changes,
  });
  const kinds = quizNotices([
    quiz("fresh", { opensAt: at(50), closesAt: at(60), publishedAt: at(-2) }),
    quiz("ready", {}),
    quiz("done", { attempt: "finished" }),
    quiz("soon", { opensAt: at(3), closesAt: at(6), registered: true }),
    quiz("result", { opensAt: at(-9), closesAt: at(-3), attempt: "finished" }),
    quiz("missed", { opensAt: at(-9), closesAt: at(-3) }),
    quiz("live", { mode: "live", closesAt: null, liveOpen: true }),
  ]).map(({ id }) => id);
  assert.deepEqual(kinds, ["live:live", "ready:ready", "soon:soon", "result:result", "fresh:fresh"]);
});

test("every translation keeps the same placeholders as English", () => {
  const holes = (text) => [...text.matchAll(/\{\w+\}/g)].map(([hole]) => hole).sort();
  const compare = (english, other, path) => {
    if (typeof english === "string") assert.deepEqual(holes(other), holes(english), path);
    else for (const key of Object.keys(english)) compare(english[key], other[key], `${path}.${key}`);
  };
  for (const locale of ["hi", "hinglish"]) compare(learningMessages.en, learningMessages[locale], locale);
});
