import assert from "node:assert/strict";
import { test } from "node:test";
import type { Pool } from "pg";
import { refusals } from "../src/companion/guard.js";
import { notes, type Locale } from "../src/companion/notes.js";
import type { AiProvider, ChatMessage } from "../src/companion/provider.js";
import { notFound } from "../src/companion/references.js";
import { createCompanion, unknown } from "../src/companion/service.js";
import { inWordsOf, teachers, type Teacher } from "../src/companion/who.js";

const locales: Locale[] = ["en", "hi", "hinglish"];
const open = new AbortController().signal;
const limit = 3;

// Stands in for the companion_usage table. db/companion-verify.mjs runs the same statements on a real database.
function usageTable() {
  const used = new Map<string, number>();
  const query = async (sql: string, [account, kind, most]: [string, string, number]) => {
    const key = `${account} ${kind}`;
    const now = used.get(key) ?? 0;
    // "me" is on the quiz staff.
    if (sql.includes("platform_quiz_admins")) return { rowCount: 1, rows: [] };
    const next = sql.includes("INSERT INTO companion_usage") ? now < most && now + 1 : sql.startsWith("UPDATE companion_usage") ? now > 1 && now - 1 : sql.startsWith("DELETE FROM companion_usage") && now === 1 && 0;
    if (next === false) return { rowCount: 0, rows: [] };
    used.set(key, next);
    return { rowCount: 1, rows: [] };
  };
  return { used, database: { query } as unknown as Pool };
}

// A stand-in for the AI service. "topic" is its verdict, and "answer" is what it writes.
function setUp(answer: () => string[] = () => ["Fine."], topic = "DHARMA") {
  const { used, database } = usageTable();
  const calls: ChatMessage[][] = [];
  const state = { answer, topic };
  const ai: AiProvider = {
    messageLimit: limit, resetHours: 8,
    async *stream(messages) {
      calls.push(messages);
      yield* messages[0].content.startsWith("You sort messages") ? [state.topic] : state.answer();
    },
  };
  const companion = createCompanion(database, ai, { secret: "test" });
  const ask = async (locale: Locale, question: string, signal = open, who?: Teacher) => {
    const events: Record<string, unknown>[] = [];
    await companion.ask("me", locale, question, [], signal, (event) => events.push(event), undefined, who);
    return { mode: events[0]?.mode, text: events.map(({ text = "" }) => text).join("") };
  };
  return { state, calls, companion, ask, count: (kind = "chat") => used.get(`me ${kind}`) ?? 0 };
}

test("the prompt, a refusal, and the study notes all use the language of the question", async () => {
  const names = { en: /Write in simple English\./, hi: /Write in simple Hindi in Devanagari script\./, hinglish: /Write in Hinglish, which is Hindi written in Latin letters\./ };
  for (const locale of locales) {
    const { state, calls, ask } = setUp();
    assert.equal((await ask(locale, "samayik")).mode, "ai");
    assert.match(calls.at(-1)?.[0].content ?? "", names[locale]);
    state.topic = "OTHER";
    assert.deepEqual(await ask(locale, "cricket"), { mode: "guard", text: inWordsOf(refusals[locale], "sadhu") });
  }
  // Without an AI key.
  const offline = createCompanion(usageTable().database);
  const samayik = notes.find(({ id }) => id === "samayik");
  for (const [locale, question] of [["en", "What is samayik?"], ["hi", "सामायिक क्या है?"], ["hinglish", "samayik kaise karte hain"]] as [Locale, string][]) {
    const texts: string[] = [];
    await offline.ask("me", locale, question, [], open, (event) => { if ("text" in event) texts.push(event.text); });
    assert.ok(texts.join("").includes(samayik?.text[locale] ?? "missing"), locale);
  }
});

const his = /सकता|ऊँगा|\b(?:sakta|\w+unga)\b/, hers = /सकती|ऊँगी|\b(?:sakti|\w+ungi)\b/;

test("each teacher speaks in the right form, and an older app gets Sadhu ji", async () => {
  for (const who of [undefined, ...teachers]) {
    const [right, wrong] = who === "sadhvi" ? [hers, his] : [his, hers];
    for (const locale of locales) {
      const { state, calls, ask } = setUp();
      await ask(locale, "samayik", open, who);
      const prompt = calls.at(-1)?.[0].content ?? "";
      assert.match(prompt, who === "sadhvi" ? /"Ask Sadhvi ji".*not a Sadhu or Sadhvi/ : /"Ask Sadhu ji".*not a Sadhu or Sadhvi/);
      assert.match(prompt, who === "sadhvi" ? /Sadhvi ji, a woman\..*feminine/ : /Sadhu ji, a man\..*masculine/);
      state.topic = "OTHER";
      // A refusal, a question without any note, and a source that is not there.
      const texts = [(await ask(locale, "cricket", open, who)).text];
      const { ask: quietly } = setUp(() => []);
      for (const question of ["zzz qqq", "Give me a link about cricket"]) texts.push((await quietly(locale, question, open, who)).text);
      assert.deepEqual(texts, [refusals, unknown, notFound].map((fixed) => inWordsOf(fixed[locale], who ?? "sadhu")));
      for (const text of texts) {
        assert.doesNotMatch(text, /[{}|]/);
        assert.doesNotMatch(text, wrong);
        if (locale !== "en") assert.match(text, right);
      }
    }
  }
});

test("the dharma check is the same in every language", async () => {
  const { state, calls, ask } = setUp();
  state.topic = "OTHER";
  for (const [locale, question] of [["en", "Who won the match?"], ["hi", "मैच कौन जीता?"], ["hinglish", "match kaun jeeta"]] as [Locale, string][]) await ask(locale, question);
  assert.equal(calls.length, 3, "a refused question never reaches the main prompt");
  assert.equal(new Set(calls.map(([rules]) => rules.content)).size, 1);
});

test("a refused question gives its reply back, but only as often as there are replies", async () => {
  const { state, calls, ask, count } = setUp();
  await ask("en", "What is karma?");
  assert.equal(count(), 1);
  state.topic = "OTHER";
  for (let turn = 0; turn < limit; turn++) {
    assert.equal((await ask("en", "Write code")).mode, "guard");
    assert.equal(count(), 1, `off-topic question ${turn + 1}`);
  }
  await ask("en", "Write code");
  assert.equal(count(), 2, "after that they count");
  await ask("en", "Write code");
  const sent = calls.length;
  assert.equal((await ask("en", "What is karma?")).mode, "notes");
  assert.equal(calls.length, sent, "nothing more goes to the AI service");
});

test("only an answer uses up a reply", async () => {
  const cases: [string, () => string[], number, string][] = [
    ["an answer", () => ["Karma binds."], 1, "ai"],
    ["a service that is down", () => { throw new Error("down"); }, 0, "notes"],
    ["an empty reply", () => [], 0, "notes"],
  ];
  for (const [name, answer, uses, mode] of cases) {
    const { ask, count } = setUp(answer);
    assert.equal((await ask("en", "What is karma?")).mode, mode, name);
    assert.equal(count(), uses, name);
  }
  // Tapping Stop early does not make the question free, because the AI service was already asked.
  const { ask, count } = setUp(() => { throw new Error("stopped"); });
  await assert.rejects(ask("en", "What is karma?", AbortSignal.abort()));
  assert.equal(count(), 1);
});

test("a practice set without AI questions does not use up a reply", async () => {
  const good = JSON.stringify({ questions: [{ prompt: "Q", options: ["a", "b", "c", "d"], correctOption: 1, explanation: "", noteId: "karma" }] });
  for (const [name, answer, topic, uses] of [
    ["questions", () => [good], "DHARMA", 1], ["none", () => ['{"questions":[]}'], "DHARMA", 0], ["not JSON", () => ["Sorry"], "DHARMA", 0], ["off-topic", () => [good], "OTHER", 0],
  ] as [string, () => string[], string, number][]) {
    const { companion, count } = setUp(answer, topic);
    const set = await companion.quiz("me", "en", "a topic of my own", 2, open);
    assert.deepEqual([set.mode, count()], [uses ? "ai" : "notes", uses], name);
    assert.ok(set.questions.length > 0, name);
    await companion.suggest("me", "en", "a topic of my own", 2, open);
    assert.equal(count("staff"), uses, `${name} for quiz staff`);
  }
});
