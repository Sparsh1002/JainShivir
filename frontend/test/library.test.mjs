import assert from "node:assert/strict";
import { test } from "node:test";
import { coverSize, fitCover, mostCoverBytes, paintEdges } from "../app/_components/cover-math.ts";
import { offlineMessages } from "../app/_i18n/offline-messages.ts";

const near = (value, expected) => assert.ok(Math.abs(value - expected) < 0.01, `${value} is not ${expected}`);

test("a page shaped like a book fills its cover", () => {
  for (const [width, height] of [[595, 842], [400, 600], [148, 210]]) {
    const { scale, offsetX, offsetY, fills } = fitCover(width, height);
    assert.equal(fills, true);
    assert.ok(width * scale >= coverSize.width - 0.01 && height * scale >= coverSize.height - 0.01, `${width}x${height}`);
    near(offsetX * 2 + width * scale, coverSize.width);
    assert.equal(offsetY, 0);
  }
});

test("a wide or very tall page is shown whole, in the middle", () => {
  for (const [width, height] of [[960, 540], [500, 500], [300, 900]]) {
    const { scale, offsetX, offsetY, fills } = fitCover(width, height);
    assert.equal(fills, false);
    assert.ok(offsetX >= -0.01 && offsetY >= -0.01, `${width}x${height}`);
    near(offsetX * 2 + width * scale, coverSize.width);
    near(offsetY * 2 + height * scale, coverSize.height);
  }
});

test("the space around a wide page takes the page's own colour, and a full cover is left alone", () => {
  const painted = [];
  const paper = { fillStyle: "", fillRect: (...area) => painted.push(area), getImageData: () => ({ data: [250, 240, 230, 255] }) };
  paintEdges(paper, fitCover(595, 842));
  assert.deepEqual(painted, []);
  const wide = fitCover(960, 540);
  paintEdges(paper, wide);
  const edge = Math.ceil(wide.offsetY);
  assert.equal(paper.fillStyle, "rgb(250, 240, 230)");
  assert.deepEqual(painted, [[0, 0, coverSize.width, edge], [0, coverSize.height - edge, coverSize.width, edge]]);
});

test("the browser's covers stay within what the server accepts", async () => {
  const { readFileSync } = await import("node:fs");
  const server = readFileSync(new URL("../../backend/src/modules/covers.ts", import.meta.url), "utf8");
  assert.match(server, /maxCoverBytes = 120 \* 1024/);
  assert.equal(mostCoverBytes, 120 * 1024);
});

test("texts about kept books have the same blanks in every language", () => {
  const blanks = (value) => typeof value === "string" ? [...value.matchAll(/\{\w+\}/g)].map(([blank]) => blank).sort()
    : Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, blanks(inner)]));
  for (const locale of ["hi", "hinglish"]) assert.deepEqual(blanks(offlineMessages[locale]), blanks(offlineMessages.en), locale);
});
