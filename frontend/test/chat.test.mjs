import assert from "node:assert/strict";
import test from "node:test";
import { chatMessages } from "../app/_i18n/chat-messages.ts";
import { helpMessages } from "../app/_i18n/help-messages.ts";
import { parseKept, stillThere } from "../app/_components/chat-keep.ts";
import { plainReply, readReply, safeLink } from "../app/_components/companion-text.ts";
import { hurry, restAfter, startReveal, wordEnd } from "../app/_components/reveal.ts";

const every = (value) => typeof value === "string" ? [value] : Object.values(value).flatMap(every);
const words = (text) => text.split(/\s+/).filter(Boolean).length;
const open = new AbortController().signal;
const settled = async () => { for (let turn = 0; turn < 5; turn++) await null; };

// Runs one answer on a pretend clock and returns every step that reached the screen.
async function play(t, text, { pieces = [text], every: gap = 0, signal = open } = {}) {
  const steps = [];
  const started = Date.now();
  const words = startReveal((shown) => steps.push({ at: Date.now() - started, shown }));
  let got = "";
  for (const piece of pieces) {
    words.show(got += piece);
    // The pretend clock jumps to the end of a tick, so it moves in small ones.
    for (let waited = 0; waited < gap; waited += 30) t.mock.timers.tick(30);
  }
  let done = false;
  void words.finish(signal).then(() => { done = true; });
  for (let turn = 0; turn < 10_000 && !done; turn++) {
    t.mock.timers.tick(30);
    await settled();
  }
  assert.ok(done);
  return steps;
}

test("an answer appears one whole word at a time, never a broken Hindi letter", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval", "Date"], now: 1_000_000 });
  const text = "क्षमा से मैत्री बढ़ती है। [[pratikraman]] यह **बहुत सुंदर** है।\n\n- पहला कदम\n- दूसरा कदम";
  // Pieces of three letters cut through signs, marks, and words.
  for (const options of [{}, { pieces: text.match(/[^]{1,3}/g), every: 90 }]) {
    const steps = await play(t, text, options);
    assert.equal(steps.at(-1).shown, text);
    for (const { shown } of steps) assert.ok(shown === text || /^\s/.test(text.slice(shown.length)), JSON.stringify(shown));
    for (const [index, { shown }] of steps.entries()) assert.ok(words(shown.replace(/\[\[.*?\]\]|(?<=\n)- /g, "")) - words((steps[index - 1]?.shown ?? "").replace(/\[\[.*?\]\]|(?<=\n)- /g, "")) <= 1, JSON.stringify(shown));
  }
});

test("the pace is calm for a short answer, a little faster for a long one, and never jumps", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval", "Date"], now: 1_000_000 });
  const sentence = "Karma works by cause and effect, so our thoughts, words, and actions all have consequences. ";
  const paceOf = async (text) => words(text) / ((await play(t, text)).at(-1).at / 1_000);
  const [short, long] = [await paceOf(sentence.repeat(2).trim()), await paceOf(sentence.repeat(16).trim())];
  assert.ok(short > 8 && short < 15, `${short} words a second`);
  assert.ok(long > short && long < 22, `${long} words a second`);
  assert.ok(hurry(10) === 1 && hurry(10_000) < 2);
  assert.ok(restAfter(" dharma.", " Next") > restAfter(" dharma", " next") + 100, "a breath after a sentence");
  assert.equal(restAfter(" [[karma]]", ""), 0, "a hidden mark takes no time");
  // A wait on the network is not made up for with a burst.
  const steps = await play(t, "One two three four five six seven", { pieces: ["One ", "two three four five six seven"], every: 4_000 });
  assert.ok(steps.every(({ shown }, index) => words(shown) - words(steps[index - 1]?.shown ?? "") === 1));
});

test("the rest can be shown at once, Stop keeps what is there, and calm motion waits for nothing", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval", "Date"], now: 1_000_000 });
  const text = "One two three four five six seven eight nine ten.";
  let shown = "";
  const put = (next) => { shown = next; };
  const skipped = startReveal(put);
  skipped.show("One two three four ");
  t.mock.timers.tick(60);
  skipped.skip();
  assert.equal(shown, "One two three four ");
  skipped.show(text);
  assert.equal(shown, text, "what comes later is shown as it comes");
  await skipped.finish(open);

  const late = startReveal(put);
  late.show(text);
  const end = late.finish(open);
  late.skip();
  await end;
  assert.equal(shown, text);

  const stop = new AbortController();
  const stopped = startReveal(put);
  stopped.show(text);
  t.mock.timers.tick(60);
  const ending = stopped.finish(stop.signal);
  stop.abort();
  await ending;
  const kept = shown;
  t.mock.timers.tick(5_000);
  assert.ok(kept !== text && shown === kept, "nothing appears after Stop");

  startReveal(put, true).show("All of it");
  assert.equal(shown, "All of it");
});

test("a word that is still arriving waits, and a list mark waits for its first word", () => {
  assert.equal(wordEnd("Kar", 0, false), 0);
  assert.equal(wordEnd("Kar", 0, true), 3);
  assert.equal(wordEnd("Karma binds", 0, false), 5);
  assert.equal(wordEnd("a\n- ", 1, false), 1);
  assert.equal(wordEnd("a\n- one two", 1, false), 7);
  assert.equal(wordEnd("soul [[kar", 0, false), 0, "a mark belongs to the word before it");
  assert.equal(wordEnd("soul [[karma]]. Next", 0, false), "soul [[karma]].".length);
});

test("only safe addresses of the known sites can be opened", () => {
  const sites = ["https://jcgb.org/book.pdf", "https://jainqq.org/x"];
  assert.equal(safeLink("https://jcgb.org/other.pdf", sites), "https://jcgb.org/other.pdf");
  for (const address of ["http://jcgb.org/book.pdf", "https://jcgb.org.fake.example/", "https://user@jcgb.org/", "javascript:alert(1)", "data:text/html,x", "//jcgb.org", ""]) assert.equal(safeLink(address, sites), null, address);
});

test("a deleted chat cannot return from an old copy, and saved choices are checked", () => {
  const copy = [{ at: 5 }, { at: 10 }, { at: 11 }, {}];
  assert.deepEqual(stillThere(copy, 10), [{ at: 11 }]);
  assert.equal(stillThere(copy).length, 4);
  const saved = JSON.stringify({ me: { greeted: true, length: "detailed", deletedAt: 9 }, other: { greeted: "yes", length: "endless", deletedAt: "9" } });
  assert.deepEqual(parseKept(saved, "me"), { greeted: true, length: "detailed", deletedAt: 9 });
  for (const [text, id] of [[saved, "other"], [saved, "nobody"], ["{", "me"], ["null", "me"], [null, "me"]]) assert.deepEqual(parseKept(text, id), {});
});

test("the chat's words match in every language, and the first message is short and honest", () => {
  const shape = (value) => typeof value === "string" ? (value.match(/\{\w+\}/g) ?? []).sort() : Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, shape(inner)]));
  for (const [locale, text] of Object.entries(chatMessages)) {
    assert.deepEqual(shape(text), shape(chatMessages.en), locale);
    assert.match(text.first.honest, /AI/);
    const { hello, speak, honest, ai } = text.first;
    assert.ok([hello, speak, honest, ai].join(" ").length < 280, locale);
    // The person had these removed.
    for (const line of [...every(text), ...helpMessages[locale].items.ask.map(({ a }) => a)]) assert.doesNotMatch(line, /study notes|अध्ययन नोट्स|with your teacher|अपने शिक्षक|apne teacher/i);
  }
});

test("bold that is still arriving is bold from its first word, so a finished line never changes width", () => {
  assert.deepEqual(readReply("Hold **right faith")[0].pieces, [{ kind: "text", text: "Hold " }, { kind: "bold", text: "right faith" }]);
});

test("copied text has no hidden marks and keeps its Hindi whole", () => {
  const copied = plainReply("**कर्म** का नियम समझें [[karma]]।");
  assert.ok(copied.includes("कर्म का नियम समझें"), copied);
  assert.doesNotMatch(copied, /\[\[|\*\*/);
});
