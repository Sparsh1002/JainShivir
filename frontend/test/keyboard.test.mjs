import assert from "node:assert/strict";
import test from "node:test";
import { opensKeyboard, scrollNeeded, spaceLeft } from "../app/_components/keyboard.ts";
import { locate, moveInto } from "../app/_components/reader-locate.ts";

test("the keyboard is recognised on Android, on an iPhone, and not from an address bar", () => {
  assert.deepEqual(spaceLeft({ layout: 464, visible: 464, top: 0, full: 844 }), { open: true, height: 464, top: 0, covered: 0, tight: false });
  assert.deepEqual(spaceLeft({ layout: 844, visible: 464, top: 60, full: 844 }), { open: true, height: 464, top: 60, covered: 320, tight: false });
  assert.equal(spaceLeft({ layout: 788, visible: 788, top: 0, full: 844 }).open, false);
  assert.equal(spaceLeft({ layout: 390, visible: 215, top: 0, full: 390 }).tight, true);
});

test("only boxes for typing open the keyboard", () => {
  assert.equal(opensKeyboard({ tagName: "INPUT", type: "search" }), true);
  assert.equal(opensKeyboard({ tagName: "TEXTAREA", type: "textarea" }), true);
  for (const type of ["checkbox", "date", "file", "range"]) assert.equal(opensKeyboard({ tagName: "INPUT", type }), false);
  assert.equal(opensKeyboard({ tagName: "SELECT" }), false);
  assert.equal(opensKeyboard({ tagName: "INPUT", type: "text", readOnly: true }), false);
});

test("a box is scrolled into the free part with as much of its form as fits", () => {
  const free = { top: 56, bottom: 464 };
  assert.equal(scrollNeeded({ top: 100, bottom: 150 }, [300], free), 0);
  assert.equal(scrollNeeded({ top: 400, bottom: 450 }, [600], free), 136);
  // The whole form does not fit, so its button is enough.
  assert.equal(scrollNeeded({ top: 400, bottom: 450 }, [1200, 520], free), 56);
  assert.equal(scrollNeeded({ top: 10, bottom: 60 }, [], free), -46);
});

test("words in a book are found with other spaces, letters, and split signs", () => {
  assert.deepEqual(locate("Namo  Arihantanam, namo\nSiddhanam", "namo"), [{ from: 0, to: 4 }, { from: 19, to: 23 }]);
  assert.deepEqual(locate("Namo  Arihantanam", "NAMO arihantanam"), [{ from: 0, to: 17 }]);
  const hindi = "णमो अरिहंताणं णमो सिद्धाणं";
  assert.deepEqual(locate(hindi, "णमो").map(({ from, to }) => hindi.slice(from, to)), ["णमो", "णमो"]);
  assert.deepEqual(locate("anything", " "), []);
});

test("a found word moves only when it is outside the free part", () => {
  const free = { from: 200, to: 460 };
  assert.equal(moveInto(300, 312, free), 0);
  assert.equal(moveInto(600, 612, free), 304 - 606);
  assert.equal(moveInto(100, 112, free), 304 - 106);
});
