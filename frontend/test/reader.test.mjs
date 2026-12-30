import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { viewerMessages } from "../app/_i18n/viewer-messages.ts";
import { readMarks, readPlace, saveMarks, savePlace } from "../app/_components/places.ts";
import { findIn, fitPage, limit, minutesLeft, pagesIn, pagesToDraw, parseReading, spreadOf, tapZone, turnFor, twoPages, wasRead } from "../app/_components/reader-math.ts";

const saved = new Map();
globalThis.localStorage = { getItem: (key) => saved.get(key) ?? null, setItem: (key, value) => void saved.set(key, value) };
beforeEach(() => saved.clear());

test("zoom stays between the full page and 300%", () => {
  assert.deepEqual([0.2, 1, 1.234, 3, 9].map(limit), [1, 1, 1.23, 3, 3]);
});

test("two pages open only on a wide screen that has room for them", () => {
  const screen = (wide, tall) => ({ width: wide, height: tall, wide, tall });
  assert.equal(twoPages(screen(1440, 900), 0.7), true);
  assert.equal(twoPages(screen(390, 844), 0.7), false);
  assert.equal(twoPages(screen(768, 1024), 0.7), false);
  assert.equal(twoPages(screen(1440, 900), 1.6), false);
});

test("the cover stands alone, and every page belongs to one spread", () => {
  assert.deepEqual([0, 1, 2, 3].map((spread) => pagesIn(spread, true, 6)), [[1], [2, 3], [4, 5], [6]]);
  for (const double of [true, false]) {
    for (let page = 1; page <= 7; page++) assert.ok(pagesIn(spreadOf(page, double), double, 7).includes(page));
  }
});

test("at most five pages are drawn, the open ones first", () => {
  assert.deepEqual(pagesToDraw(4, false, 80, true), [5, 6, 4]);
  assert.deepEqual(pagesToDraw(0, false, 1, true), [1]);
  assert.deepEqual(pagesToDraw(4, true, 80, true), [8, 9, 10, 11, 7]);
  assert.deepEqual(pagesToDraw(4, true, 80, false), [8, 9, 7, 6, 10]);
});

test("a page fits the screen in both directions", () => {
  assert.deepEqual(fitPage(0.5, 300, 1000), { width: 300, height: 600 });
  assert.deepEqual(fitPage(0.5, 1000, 400), { width: 200, height: 400 });
});

test("taps and keys turn the right way", () => {
  assert.deepEqual([0.1, 0.5, 0.9].map(tapZone), [-1, 0, 1]);
  assert.deepEqual([turnFor(" ", false), turnFor(" ", true), turnFor("PageUp", false), turnFor("ArrowRight", false), turnFor("a", false)], [1, -1, -1, 1, 0]);
});

test("time left waits for five pages and ignores one slow page", () => {
  assert.equal(minutesLeft([60, 60, 60, 60], 10), null);
  assert.equal(minutesLeft([60, 60, 60, 60, 290], 10), 10);
  assert.equal(minutesLeft([5, 5, 5, 5, 5], 1), 1);
  assert.equal(minutesLeft([60, 60, 60, 60, 60], 0), null);
  assert.deepEqual([1, 30, 900].map(wasRead), [false, true, false]);
});

test("search ignores capitals and line breaks", () => {
  assert.equal(findIn("Namo\n Arihantanam", "namo arihantanam"), "Namo Arihantanam");
  assert.equal(findIn("णमो अरिहंताणं", "सिद्धाणं"), null);
  assert.equal(findIn("anything", "  "), null);
});

test("broken or old reading choices fall back to the usual ones", () => {
  const usual = { mode: "pages", paper: "white", dim: 0, sound: true };
  for (const text of [null, "{", "3", "[]", '{"mode":"x","paper":4,"dim":"9"}']) assert.deepEqual(parseReading(text), usual);
  assert.deepEqual(parseReading('{"mode":"scroll","paper":"night","dim":500,"sound":false}'), { mode: "scroll", paper: "night", dim: 70, sound: false });
});

test("bookmarks stay apart from places saved earlier, and from other accounts", () => {
  saved.set("shivir-places", JSON.stringify({ accountId: "a", places: { book: { at: 12, total: 80 } } }));
  saveMarks("a", "book", [3, 9]);
  saveMarks("b", "book", [5]);
  assert.deepEqual(readPlace("a", "book"), { at: 12, total: 80 });
  savePlace("a", "book", { at: 13, total: 80 });
  assert.deepEqual(readMarks("a", "book"), [3, 9]);
  saveMarks("a", "book", []);
  assert.deepEqual([readMarks("a", "book"), readMarks("b", "book")], [[], [5]]);
  saved.set("shivir-bookmarks", '{"a":{"book":"wrong"}}');
  assert.deepEqual(readMarks("a", "book"), []);
});

test("every language has the same reader texts and places to fill", () => {
  const flat = (value, path = "") => typeof value === "string" ? [`${path} ${(value.match(/\{\w+\}/g) ?? []).sort().join()}`] : Object.entries(value).flatMap(([key, inner]) => flat(inner, `${path}.${key}`));
  for (const locale of ["hi", "hinglish"]) assert.deepEqual(flat(viewerMessages[locale]).sort(), flat(viewerMessages.en).sort());
});
