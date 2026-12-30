import assert from "node:assert/strict";
import { test } from "node:test";
import { inflateRawSync } from "node:zlib";
import { warmUpQuestions } from "../src/companion/warm-up.js";
import { whoLeaves } from "../src/modules/live.js";
import { makeCode, optionOrder } from "../src/modules/quizzes.js";
import { workbook } from "../src/spreadsheet.js";

const person = (id: string, score: number, correct = true, lostConnection = false) => ({ id, score, correct, lostConnection });
const rules = { elimination: "wrong", roundQuestions: 3, outPercent: 20, position: 0, total: 9 };

test("out after a wrong answer: nobody goes when nobody was right, and a lost connection is forgiven", () => {
  assert.deepEqual(whoLeaves([person("a", 1), person("b", 1, false), person("c", 1, false, true)], rules), { out: ["b"], kept: ["c"], spared: false });
  assert.deepEqual(whoLeaves([person("a", 1, false), person("b", 1, false)], rules), { out: [], kept: [], spared: true });
  assert.deepEqual(whoLeaves([person("a", 1, false)], { ...rules, elimination: "off" }), { out: [], kept: [], spared: false });
  assert.deepEqual(whoLeaves([], rules), { out: [], kept: [], spared: false });
});

test("the lowest few leave after a round: ties at the edge stay, and never after the last question", () => {
  const lowest = { ...rules, elimination: "lowest", position: 2 };
  const ten = Array.from({ length: 10 }, (_, index) => person(String(index), index * 10));
  assert.deepEqual(whoLeaves(ten, lowest).out, ["0", "1"]);
  assert.deepEqual(whoLeaves(ten, { ...lowest, position: 1 }).out, [], "only at the end of a round");
  assert.deepEqual(whoLeaves(ten, { ...lowest, position: 8 }).out, [], "the last question decides the places, not who leaves");
  assert.deepEqual(whoLeaves([person("a", 50), person("b", 20), person("c", 20), person("d", 10)], { ...lowest, outPercent: 50 }).out, ["d"], "b and c are equal, so both stay");
  assert.deepEqual(whoLeaves([person("a", 0), person("b", 0)], lowest).out, []);
  assert.deepEqual(whoLeaves([person("a", 9), person("b", 3)], lowest).out, ["b"]);
  assert.deepEqual(whoLeaves([person("a", 3)], lowest).out, []);
});

test("codes are six clear characters and hardly ever repeat", () => {
  const codes = Array.from({ length: 2_000 }, makeCode);
  assert.ok(codes.every((code) => /^[2-9A-HJKMNP-Z]{6}$/.test(code)));
  assert.ok(new Set(codes).size > 1_995);
  assert.deepEqual([...optionOrder("room", "question", 4)].sort(), [0, 1, 2, 3]);
});

test("the Excel file is a complete zip, and a formula in a name stays text", () => {
  const file = workbook([{ name: "Players: [all]", rows: [["Name", "Score"], ["=1+1 <b>&\u0001", 5], ["नवकार", null]] }]);
  const parts = new Map<string, string>();
  const end = file.length - 22;
  assert.equal(file.readUInt32LE(end), 0x06054b50);
  let at = file.readUInt32LE(end + 16);
  for (let left = file.readUInt16LE(end + 10); left > 0; left--) {
    const [size, name, from] = [file.readUInt32LE(at + 20), file.readUInt16LE(at + 28), file.readUInt32LE(at + 42)];
    const path = file.toString("utf8", at + 46, at + 46 + name);
    const start = from + 30 + file.readUInt16LE(from + 26);
    parts.set(path, inflateRawSync(file.subarray(start, start + size)).toString());
    at += 46 + name;
  }
  const sheet = parts.get("xl/worksheets/sheet1.xml") ?? "";
  assert.match(sheet, /<c t="inlineStr" s="1"><is><t xml:space="preserve">=1\+1 &lt;b&gt;&amp;<\/t><\/is><\/c><c><v>5<\/v><\/c>/);
  assert.match(sheet, /नवकार/);
  assert.doesNotMatch(sheet, /<f>/);
  assert.match(parts.get("xl/workbook.xml") ?? "", /name="Players {3}all "/);
});

test("a warm-up question is never one from the quiz itself", () => {
  const [first] = warmUpQuestions(() => true, 1);
  const rest = warmUpQuestions((prompts) => !prompts.includes(first.prompt.hi), 500);
  assert.ok(rest.length > 5 && !rest.some(({ prompt }) => prompt.en === first.prompt.en));
});
