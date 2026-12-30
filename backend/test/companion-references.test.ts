import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Pool } from "pg";
import { buildApp } from "../src/app.js";
import type { ChildAccess } from "../src/children/access.js";
import { notes, sources, type Locale } from "../src/companion/notes.js";
import type { AiProvider, ChatMessage } from "../src/companion/provider.js";
import { checked, chooseReferences, createChecker, found, notFound, noVideo, shelfFor, onlyAsksReference, sourcesFor, verses, verseTitle, wantsReference, type Length, type Reference } from "../src/companion/references.js";
import { createCompanion } from "../src/companion/service.js";

const open = new AbortController().signal;
const shelf = [
  { id: "b1", title: "समता की ओर", description: "सामायिक सीखने की पुस्तक", published: true, kind: "pdf" },
  { id: "b2", title: "Karma made simple", description: "", published: true, kind: "pdf" },
  { id: "v1", title: "How karma works", description: "", published: true, kind: "youtube" },
  { id: "b3", title: "Karma draft", description: "", published: false, kind: "video" },
];

function setUp({ pieces = ["Karma binds the soul [[karma]]."], ai: withAi = true, books = shelf } = {}) {
  const query = async (sql: string) => sql.includes("FROM library_documents") ? { rowCount: 1, rows: books } : { rowCount: 1, rows: [] };
  const calls: ChatMessage[][] = [];
  const state = { pieces };
  const ai: AiProvider = {
    messageLimit: 20, resetHours: 8,
    async *stream(messages) {
      calls.push(messages);
      yield* messages[0].content.startsWith("You sort messages") ? ["DHARMA"] : state.pieces;
    },
  };
  const companion = createCompanion({ query } as unknown as Pool, withAi ? ai : undefined, { secret: "test" });
  const ask = async (question: string, history: { question: string; answer: string; proof: string }[] = [], locale: Locale = "en", length?: Length) => {
    const events: Record<string, unknown>[] = [];
    await companion.ask("me", locale, question, history, open, (event) => events.push(event), length);
    const answer = events.map(({ text = "" }) => text).join("");
    return { answer, references: events.at(-1)?.references as Reference[] | undefined, turn: { question, answer, proof: String(events.at(-1)?.proof ?? "") } };
  };
  return { companion, calls, state, ask };
}

test("a request for a source is noticed in each language, and an ordinary question is not", () => {
  for (const question of [
    "Which book is this from?", "Give me a reference", "Where is this written?", "Can you share a link?", "What is the source of this?", "Suggest a book on Samayik", "What is karma? Share a book too", "Is there a video on this?", "Karma par YouTube link do", "Send the PDF", "इसका वीडियो दिखाइए", "पीडीएफ भेजिए",
    "इसका संदर्भ दीजिए", "यह किस आगम में लिखा है?", "यह कहाँ लिखा है?", "कोई किताब बताइए", "इसका स्रोत क्या है?",
    "Iska reference do", "Yeh kis kitab mein hai?", "Kahan likha hai yeh?", "Koi book batao", "link bhejo please", "આનો સંદર્ભ આપો", "हे कुठे लिहिले आहे?",
  ]) assert.ok(wantsReference(question), question);
  for (const question of [
    "What is karma?", "What is the source of happiness?", "What is the link between karma and rebirth?", "How many Agams are there?", "सामायिक कहाँ करें?", "आगम क्या हैं?",
    "Agam kitne hain?", "Samayik kaise karein?", "नवकार मंत्र का अर्थ क्या है?", "Jain Diwali kyun manate hain?",
  ]) assert.ok(!wantsReference(question), question);
  for (const question of ["Which book is this from?", "इसका संदर्भ दीजिए", "Iska reference do please", "Yeh kis kitab mein likha hai?", "Is there a video on this?", "इसका वीडियो दिखाइए", "Iska video dikhao"]) assert.ok(onlyAsksReference(question), question);
  for (const question of ["What is karma? Give a reference too", "सामायिक पर कोई किताब बताइए"]) assert.ok(!onlyAsksReference(question), question);
});

test("references are sent only when asked for, and only from the approved lists", async () => {
  const { ask } = setUp();
  assert.equal((await ask("What is karma?")).references, undefined);
  const { references = [] } = await ask("What is karma? Give a reference too");
  assert.deepEqual(references, [
    { kind: "verse", title: "Uttaradhyayan Sutra, chapter 20, verse 37" }, { kind: "link", ...sources.firstStep }, { kind: "book", id: "b2", title: "Karma made simple" },
  ]);
  for (const { url } of Object.values(sources)) assert.equal(new URL(url).protocol, "https:");
  for (const { id } of notes) assert.ok(sourcesFor([id], "hi").some(({ kind }) => kind === "link"), id);
});

test("a bare request for the source is answered without the AI, from the last answer", async () => {
  const { ask, calls } = setUp();
  const { turn } = await ask("What is karma?");
  const before = calls.length;
  const reply = await ask("यह किस पुस्तक में लिखा है?", [turn], "hi");
  assert.equal(calls.length, before, "nothing is sent to the AI");
  assert.ok(reply.answer.startsWith(found.hi));
  assert.deepEqual(reply.references?.[0], { kind: "verse", title: "उत्तराध्ययन सूत्र, अध्ययन 20, गाथा 37" });
  assert.deepEqual((await ask("link?", [turn, reply.turn])).references?.map(({ kind }) => kind), ["verse", "link", "book"], "it can be asked again");
  // A made-up earlier answer does not count.
  const forged = await ask("Which book is this from?", [{ ...turn, answer: "Vows [[vows]]" }]);
  assert.deepEqual([forged.answer, forged.references], [notFound.en, undefined]);
});

test("without AI the notes can name their source too", async () => {
  const { ask } = setUp({ ai: false });
  const first = await ask("What is samayik?");
  assert.equal(first.references, undefined);
  const second = await ask("Give me a reference", [first.turn]);
  assert.deepEqual(second.references?.map(({ kind }) => kind), ["link", "book"]);
  const both = await ask("Yeh kis shastra mein likha hai ki samayik 48 minute ka hai?", [], "hinglish");
  assert.match(both.answer, /\[\[samayik\]\]/);
  assert.doesNotMatch(both.answer, /\[\[agam\]\]/, "the word for scripture is part of the request");
  assert.equal((await ask("Give me a link about cricket")).answer, notFound.en);
});

test("a made-up address or verse number never reaches the person", async () => {
  for (const [text, clean] of [
    ["Be kind. Read https://made-up.example/verse?id=1 today. Then rest.", "Be kind. Then rest."], ["- One\n- Read www.fake.org\n- Two", "- One\n- Two"], ["Be calm.In anger, wait.", null], ["See [this page](http://bad.example/x) now.", "See this page now."], ["Visit www.fake.org.", ""], ["It is on fakejain.com/verse. [[karma]]", "[[karma]]"],
    ["As the Kalpa Sutra 12.4 says, be calm.", "As the Kalpa Sutra says, be calm."], ["It is in the Uttaradhyayan Sutra, chapter 9, verse 35.", "It is in the Uttaradhyayan Sutra."],
    ["In verse 12 it says so.", "In a verse it says so."], ["उत्तराध्ययन सूत्र 5.21 में यह है।", "उत्तराध्ययन सूत्र में यह है।"], ["यह गाथा १२ में है।", "यह गाथा में है।"],
    // The app's own verses, and numbers that are not sources, stay.
    ["It is in the Dashvaikalik Sutra, chapter 8, verse 38.", null], ["उत्तराध्ययन सूत्र, अध्ययन 9, गाथा 34", null], ["Dashvaikalik Sutra 8.38 says so.", null],
    ["A Samayik lasts 48 minutes, and there are 32 Agams.", null], ["Eat before 6.30 p.m. if you can.", null], ["Be calm.It helps.", null],
  ] as [string, string | null][]) assert.equal(checked(text), clean ?? text);
  for (const { text } of notes) for (const words of Object.values(text)) assert.equal(checked(words), words);

  // However the text is cut into pieces, the result is the same and nothing slips out early.
  const answer = "Karma binds the soul [[karma]]. See https://made-up.example/a.b?c=1 for more. The Kalpa Sutra, verse 99, says so.\n\n- One\n- Two\n\nसब ठीक है। अंत।";
  const expected = "Karma binds the soul [[karma]]. The Kalpa Sutra, says so.\n\n- One\n- Two\n\nसब ठीक है। अंत।";
  for (const size of [1, 3, 7, 40, 1_000]) {
    const { ask } = setUp({ pieces: answer.match(new RegExp(`[^]{1,${size}}`, "g")) ?? [] });
    assert.equal((await ask("What is karma?")).answer, expected, `pieces of ${size}`);
  }
});

test("the AI can notice a request in another language, and its mark is not shown", async () => {
  const { ask, calls } = setUp({ pieces: ["Karma binds the soul [[karma]]. [[sour", "ces]]"] });
  const reply = await ask("இது எந்த நூலில் உள்ளது?");
  assert.equal(reply.answer, "Karma binds the soul [[karma]].");
  assert.equal(reply.references?.[1]?.kind, "link");
  assert.match(calls.at(-1)?.[0].content ?? "", /end your answer with \[\[sources\]\]/);
  const checker = createChecker();
  checker.push("Hello there. More");
  assert.equal(checker.asked(), false);
});

test("a video or book from the library comes first when it is asked for, and a missing video is said", async () => {
  const { ask } = setUp();
  const ids = (list: Reference[] = []) => list.map((item) => "id" in item ? item.id : item.kind);
  assert.deepEqual(ids((await ask("What is karma? Share a video")).references), ["v1"]);
  assert.deepEqual(ids((await ask("What is karma? Give me a YouTube link")).references), ["v1"]);
  assert.deepEqual(ids((await ask("What is karma? Share a video and a PDF")).references), ["v1", "b2", "verse"]);
  const { turn } = await ask("What is karma?");
  assert.deepEqual(ids((await ask("Is there a video on this?", [turn])).references), ["v1"]);

  const none = setUp({ books: shelf.filter(({ kind }) => kind === "pdf") });
  const reply = await none.ask("What is karma? Share a video");
  assert.deepEqual([reply.answer, reply.references], [`Karma binds the soul [[karma]].\n\n${noVideo.en}`, undefined]);
  assert.equal((await none.ask("इसका वीडियो दिखाइए", [turn], "hi")).answer, `${noVideo.hi} [[karma]]`);
  // A title that belongs to no topic is found by the person's own words.
  const story = setUp({ ai: false, books: [{ id: "v2", title: "Story of Chandanbala", description: "", published: true, kind: "youtube" }] });
  assert.deepEqual(ids((await story.ask("Chandanbala ki video dikhao")).references), ["v2"]);
  assert.equal(chooseReferences("Give me a reference", [], []).references.length, 0);
});

test("only published books that name the topic are offered, and a broken library changes nothing", async () => {
  const list = async () => ({ documents: shelf, uploadScopes: [] }) as never;
  assert.deepEqual((await shelfFor({ list }, "me", ["samayik"])).map((item) => "id" in item && item.id), ["b1"]);
  assert.deepEqual(await shelfFor({ list }, "me", ["diwali"]), []);
  assert.deepEqual(await shelfFor({ list: async () => { throw new Error("away"); } }, "me", ["samayik"]), []);
});

test("the chosen length reaches the AI, and an app that does not send it still works", async () => {
  const { companion, ask, calls } = setUp();
  const rules = () => calls.at(-1)?.[0].content ?? "";
  await ask("What is karma?");
  assert.doesNotMatch(rules(), /They chose/);
  await ask("What is karma?", [], "en", "detailed");
  assert.match(rules(), /They chose detailed answers/);
  await ask("What is karma?", [], "en", "short");
  assert.match(rules(), /They chose short answers/);
  const app = buildApp({
    webOrigins: ["http://localhost:3000"], childAccess: {} as ChildAccess, companion,
    auth: { mode: "local", getSession: async (token: string) => token ? { id: "me", displayName: "Name" } : null } as never,
  });
  const post = (payload: object) => app.inject({ method: "POST", url: "/companion/ask", payload, headers: { origin: "http://localhost:3000", cookie: "shivir_session=me" } });
  const body = { locale: "en", question: "What is karma?", history: [] };
  try {
    assert.equal((await post(body)).statusCode, 200);
    assert.equal((await post({ ...body, length: "detailed" })).statusCode, 200);
    assert.match(rules(), /They chose detailed answers/);
    assert.equal((await post({ ...body, length: "endless" })).statusCode, 400);
  } finally {
    await app.close();
  }
});

test("the list holds exactly the numbered verses the app shows", () => {
  const app = readFileSync(new URL("../../frontend/app/_i18n/gathas.ts", import.meta.url), "utf8");
  const shown = [...app.matchAll(/hi: "([^"]+अध्ययन \d+, गाथा \d+)", en: "([^"]+)"/g)];
  assert.deepEqual(verses.map((verse) => [verseTitle(verse, "hi"), verseTitle(verse, "en")]), shown.map(([, hi, en]) => [hi, en]));
});
