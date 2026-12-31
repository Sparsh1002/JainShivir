import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { draftIssue, emptyDraft, feedbackCategories, keepDraft, messageLength, parseDraft, readDraft } from "../app/_components/feedback-draft.ts";
import { experienceMessages } from "../app/_i18n/experience-messages.ts";
import { feedbackMessages } from "../app/_i18n/feedback-messages.ts";

const [me, other] = ["20000000-0000-4000-8000-000000000001", "20000000-0000-4000-8000-000000000002"];
const store = () => {
  const kept = new Map();
  return { kept, getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: (key) => kept.delete(key) };
};
const draft = (changes = {}) => ({ category: "sound", message: "The bell is too quiet", id: null, ...changes });

test("the app offers what the server accepts, in every language", async () => {
  const server = await readFile(new URL("../../backend/src/feedback/service.ts", import.meta.url), "utf8");
  assert.deepEqual([...feedbackCategories], JSON.parse(/categories = (\[.*?\])/.exec(server)[1]));
  const shape = (value) => typeof value === "string" ? (value.match(/\{\w+\}/g) ?? []).toSorted() : Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, shape(inner)]));
  for (const locale of ["hi", "hinglish"]) assert.deepEqual(shape(feedbackMessages[locale]), shape(feedbackMessages.en), locale);
  for (const text of Object.values(feedbackMessages)) for (const words of Object.values(text.categories)) assert.ok(server.includes(`"${words}"`), `${words} is called differently in the export`);
});

test("every screen a message can come from has a name in the list", async () => {
  const events = await readFile(new URL("../../backend/src/logs/events.ts", import.meta.url), "utf8");
  const screens = [...JSON.parse(/pages = (\[.*?\])/.exec(events)[1]), "activity", "feedback"];
  for (const locale of Object.keys(feedbackMessages)) {
    const names = { ...experienceMessages[locale].nav, ...feedbackMessages[locale].list.screens };
    for (const screen of screens) assert.ok(names[screen], `${locale} ${screen}`);
  }
});

test("a message is counted like on the server", () => {
  assert.equal(messageLength("  a  \t b \n c  "), 7);
  assert.equal(messageLength("🙏".repeat(1_000)), 1_000);
  assert.equal(draftIssue(emptyDraft), "category");
  assert.equal(draftIssue(draft({ message: "  short        " })), "short");
  assert.equal(draftIssue(draft({ message: "a".repeat(1_001) })), "long");
  assert.equal(draftIssue(draft({ message: "क".repeat(1_000) })), null);
});

test("a text that was not sent stays for the same person, also without storage", () => {
  globalThis.localStorage = store();
  keepDraft(me, draft({ id: other }));
  assert.deepEqual(readDraft(me), draft({ id: other }));
  assert.deepEqual(readDraft(other), emptyDraft);
  // Deleting an account removes every key with its id in it.
  assert.ok([...localStorage.kept.keys()].every((key) => key.includes(me)));
  keepDraft(me, emptyDraft);
  assert.equal(localStorage.kept.size, 0);
  assert.deepEqual(readDraft(me), emptyDraft);

  globalThis.localStorage = { getItem() { throw new Error("off"); }, setItem() { throw new Error("off"); }, removeItem() { throw new Error("off"); } };
  keepDraft(me, draft());
  assert.deepEqual(readDraft(me), draft());
  for (const broken of [null, "", "[", "null", "[]", '{"category":"praise","message":5}']) assert.deepEqual(parseDraft(broken), emptyDraft);
});
