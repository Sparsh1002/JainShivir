import assert from "node:assert/strict";
import { test } from "node:test";
import { quizPlayMessages } from "../app/_i18n/quiz-play-messages.ts";
import { changedRules, cleanCode, countdown, fitting, hardest, joinFits, offered, presetNames, presetOf, presetRules, presetsFor, rulesOf } from "../app/_components/quiz-rules.ts";

// The same checks as settingsClash on the server.
function clashes(rules) {
  if (rules.mode === "live") return rules.totalSeconds !== null || rules.joinMinutes !== null || rules.maxAttempts > 1 || rules.shuffleQuestions || (rules.together && rules.elimination !== "off");
  return rules.elimination !== "off" || rules.lateJoin || rules.together || rules.autoNextSeconds !== null || (rules.revealAnswers === "each" && rules.maxAttempts > 1) || (rules.totalSeconds !== null && rules.pointsMode === "speed");
}

test("every preset fits its kind, is recognised again, and has its words", () => {
  for (const mode of ["live", "scheduled"]) {
    assert.ok(presetsFor(mode).length >= 3);
    for (const name of presetsFor(mode)) {
      const rules = presetRules(name, mode);
      assert.equal(clashes(rules), false, `${name}, ${mode}`);
      assert.equal(presetOf(rules), name);
      assert.equal(presetOf({ ...rules, secondsPerQuestion: 77 }), null);
    }
  }
  assert.deepEqual([presetsFor("live").includes("test"), presetsFor("scheduled").includes("last")], [false, false]);
  for (const { make } of Object.values(quizPlayMessages)) for (const name of presetNames) assert.ok(make.presets[name] && make.presetHints[name]);
});

test("settings that work against each other are put back and not offered", () => {
  const everything = { ...presetRules("race", "live"), totalSeconds: 600, joinMinutes: 10, maxAttempts: 3, shuffleQuestions: true, together: true, elimination: "wrong", revealAnswers: "each", lateJoin: true, autoNextSeconds: 10 };
  for (const mode of ["live", "scheduled"]) assert.equal(clashes(fitting({ ...everything, mode })), false, mode);
  assert.equal(offered(presetRules("last", "live")).together, false);
  assert.equal(offered(presetRules("test", "scheduled")).speed, false);
  assert.equal(offered(presetRules("relaxed", "scheduled")).attempts, false);
  assert.equal(changedRules(fitting({ ...presetRules("race", "live"), finalDouble: false })), 0);
  assert.equal(changedRules(presetRules("race", "live")), 1);
  assert.deepEqual(Object.keys(rulesOf({ ...presetRules("race", "live"), id: "x", joinCode: "ABC234" })).sort(), Object.keys(presetRules("race", "live")).sort());
});

test("starting late must end before the quiz does", () => {
  const opens = "2026-12-31T18:20:00.000Z";
  assert.equal(joinFits(opens, "2026-12-31T18:40:00.000Z", 15), true);
  assert.equal(joinFits(opens, "2026-12-31T18:40:00.000Z", 20), false);
});

test("a code is read as people type, paste, or scan it", () => {
  for (const typed of ["k7m2qx", " K7M 2QX ", "k7m-2qx", "https://jinalya.example/en/#live=K7M2QX", "K7M2QXYZ"]) assert.equal(cleanCode(typed), "K7M2QX");
});

test("the hardest question stands out only when there is one", () => {
  assert.equal(hardest([{ right: 5, answered: 10 }, { right: 2, answered: 10 }, { right: 9, answered: 10 }]), 1);
  assert.equal(hardest([{ right: 5, answered: 10 }, { right: 1, answered: 2 }]), null);
  assert.equal(hardest([{ right: 0, answered: 3 }]), null);
  assert.equal(hardest([{ right: 4, answered: 4 }, { right: 0, answered: 0 }]), null);
});

test("the countdown shows hours only when it needs them", () => {
  assert.deepEqual([countdown(0), countdown(59.2), countdown(605), countdown(3_600), countdown(90_061), countdown(-4)], ["0:00", "1:00", "10:05", "1:00:00", "25:01:01", "0:00"]);
});

test("nobody loses a life any more, in any language", () => {
  assert.doesNotMatch(JSON.stringify(quizPlayMessages), /\blives\b|मौके/i);
});
