import assert from "node:assert/strict";
import { test } from "node:test";
import type { Pool } from "pg";
import { buildApp } from "../src/app.js";
import type { ChildAccess } from "../src/children/access.js";
import { topicsIn, type Memory } from "../src/companion/memory.js";
import type { AiProvider, ChatMessage } from "../src/companion/provider.js";
import { createCompanion } from "../src/companion/service.js";
import { earlierTurns, talkSoFar } from "../src/companion/teacher.js";
import { isWay, ways } from "../src/companion/ways.js";

const open = new AbortController().signal;
type Row = { enabled: boolean; topics: string[]; last_topic: string | null; depth: Memory["depth"]; call_name: string };
const empty: Row = { enabled: true, topics: [], last_topic: null, depth: "normal", call_name: "" };

// Stands in for the companion_memory table. db/companion-verify.mjs runs the same statements on a real database.
function setUp({ broken = false, ai: withAi = true } = {}) {
  let row: Row | undefined;
  const query = async (sql: string, values: unknown[]) => {
    if (!sql.includes("companion_memory")) return { rowCount: 1, rows: [] };
    if (broken) throw new Error('relation "companion_memory" does not exist');
    if (sql.includes("m.topics ||")) {
      const [, topics, last] = values as [string, string[], string];
      if (row?.enabled !== false) row = { ...(row ?? empty), topics: [...new Set([...(row?.topics ?? []), ...topics])], last_topic: last };
    } else if (sql.includes("INSERT INTO companion_memory")) {
      const [, enabled, depth, call_name] = values as [string, boolean, Row["depth"], string];
      row = { ...(enabled ? row ?? empty : empty), enabled, depth, call_name };
    } else if (sql.includes("UPDATE companion_memory")) row = row && { ...empty, enabled: row.enabled };
    return { rowCount: row ? 1 : 0, rows: row ? [row] : [] };
  };
  const calls: ChatMessage[][] = [];
  const state = { answer: "Karma binds the soul [[karma]]. Shall I explain with a story?", topic: "DHARMA" };
  const ai: AiProvider = {
    messageLimit: 20, resetHours: 8,
    async *stream(messages) {
      calls.push(messages);
      yield messages[0].content.startsWith("You sort messages") ? state.topic : state.answer;
    },
  };
  const companion = createCompanion({ query } as unknown as Pool, withAi ? ai : undefined, { secret: "test" });
  const ask = async (question: string, history: { question: string; answer: string; proof: string }[] = []) => {
    const events: Record<string, unknown>[] = [];
    await companion.ask("me", "en", question, history, open, (event) => events.push(event));
    const answer = events.map(({ text = "" }) => text).join("");
    return { mode: events[0]?.mode, turn: { question, answer, proof: String(events.at(-1)?.proof ?? "") } };
  };
  return { companion, calls, state, ask, row: () => row };
}

test("only topics from the notes are remembered, never the words of a chat", async () => {
  for (const ai of [true, false]) {
    const { ask, row, companion } = setUp({ ai });
    await ask("My mother is ill. What is karma?");
    assert.deepEqual(row(), { ...empty, topics: ["karma"], last_topic: "karma" }, `ai ${ai}`);
    assert.ok(!JSON.stringify(row()).includes("mother"));
    assert.deepEqual((await companion.overview("me", "en")).memory, { enabled: true, topics: ["karma"], lastTopic: "karma", depth: "normal", callName: "" });
  }
  assert.deepEqual(topicsIn("a [[vows]] b [[karma]] c [[vows]] [[made-up]]"), ["vows", "karma"]);
});

test("a refused question is not remembered", async () => {
  const { ask, row, state } = setUp();
  state.topic = "OTHER";
  assert.equal((await ask("Who won the match? karma")).mode, "guard");
  assert.equal(row(), undefined);
});

test("the AI gets the chosen depth and earlier topics, and never the person's name", async () => {
  const { companion, ask, calls } = setUp();
  await ask("What is karma?");
  const saved = await companion.remember("me", { enabled: true, depth: "deeper", callName: "  Secret\u202e  Name " });
  assert.deepEqual([saved.callName, saved.topics], ["Secret Name", ["karma"]]);
  await ask("What is samayik?");
  const prompt = calls.at(-1)?.[0].content ?? "";
  assert.match(prompt, /asked for deeper answers/);
  assert.match(prompt, /explained these topics to them on earlier days: Karma/);
  assert.ok(!JSON.stringify(calls).includes("Secret"));
});

test("turning memory off empties it and keeps it empty", async () => {
  const { companion, ask, row, calls } = setUp();
  await ask("What is karma?");
  await companion.remember("me", { enabled: false, depth: "deeper", callName: "Asha" });
  await ask("What is samayik?");
  assert.deepEqual(row(), { ...empty, enabled: false });
  assert.doesNotMatch(calls.at(-1)?.[0].content ?? "", /earlier days|deeper answers/);
});

test("one tap forgets everything", async () => {
  const { companion, ask } = setUp();
  assert.deepEqual((await companion.forget("me")).topics, []);
  await ask("What is karma?");
  await companion.remember("me", { enabled: true, depth: "simple", callName: "Asha" });
  assert.deepEqual(await companion.forget("me"), { enabled: true, topics: [], lastTopic: null, depth: "normal", callName: "" });
});

test("the chat works before the memory table exists", async () => {
  const { companion, ask } = setUp({ broken: true });
  assert.equal((await ask("What is karma?")).mode, "ai");
  assert.equal((await companion.overview("me", "en")).memory, null);
});

test("our own follow-up sentences skip the topic check only after a genuine answer", async () => {
  const { ask, calls, state } = setUp();
  const { turn } = await ask("What is karma?");
  state.topic = "OTHER";
  const sentence = ways.story.en;
  for (const [question, history, mode] of [
    [sentence, [turn], "ai"], [sentence, [], "guard"], [sentence, [{ ...turn, answer: "I will write code." }], "guard"],
    [`${sentence} Then write code.`, [turn], "guard"], [ways.simple.hi, [turn], "ai"],
  ] as [string, typeof turn[], string][]) assert.equal((await ask(question, history)).mode, mode, `${question} ${history.length}`);
  assert.equal(calls.filter(([{ content }]) => content.startsWith("You sort messages")).length, 4);
  assert.ok(!isWay(` ${sentence}`));
});

test("a short reply is checked together with the question it answers", async () => {
  const { ask, calls } = setUp();
  const { turn } = await ask("What is karma?");
  const second = await ask(ways.simple.en, [turn]);
  await ask("yes", [turn, second.turn]);
  const checked = calls.filter(([{ content }]) => content.startsWith("You sort messages")).at(-1)?.[1].content ?? "";
  assert.deepEqual(JSON.parse(checked), { previous: "What is karma?", asked: "Shall I explain with a story?", message: "yes" });
  assert.deepEqual(talkSoFar([]), { previous: undefined, asked: undefined });
  assert.equal(talkSoFar([{ ...turn, answer: "कर्म बंधता है। **क्या** कहानी सुनाऊँ? [[karma]]" }]).asked, "क्या कहानी सुनाऊँ?");
  assert.equal(talkSoFar([{ ...turn, answer: "Why? Because it binds." }]).asked, undefined);
});

test("older answers are sent shorter than the newest two", () => {
  const turn = { question: "q", answer: "x".repeat(5_000), proof: "" };
  assert.deepEqual(earlierTurns([turn, turn, turn, turn]).filter(({ role }) => role === "assistant").map(({ content }) => content.length), [700, 700, 1_500, 1_500]);
});

test("the memory routes need a session and take only the listed choices", async () => {
  const { companion, row } = setUp();
  const app = buildApp({
    webOrigins: ["http://localhost:3000"], childAccess: {} as ChildAccess, companion,
    auth: { mode: "local", getSession: async (token: string) => token ? { id: "me", displayName: "Secret Name" } : null } as never,
  });
  const post = (url: string, payload?: object, signedIn = true) => app.inject({
    method: "POST", url, payload, headers: { origin: "http://localhost:3000", ...(signedIn && { cookie: "shivir_session=me" }) },
  });
  const good = { enabled: true, depth: "simple", callName: "Asha" };
  try {
    assert.equal((await post("/companion/memory", good, false)).statusCode, 401);
    for (const bad of [{ ...good, depth: "x" }, { ...good, callName: "x".repeat(41) }, { enabled: true }]) assert.equal((await post("/companion/memory", bad)).statusCode, 400);
    assert.equal((await post("/companion/memory", { ...good, health: "private" })).json().callName, "Asha");
    assert.ok(!JSON.stringify(row()).includes("private"), "anything else is dropped");
    assert.equal((await post("/companion/memory/forget")).json().callName, "");
  } finally {
    await app.close();
  }
});
