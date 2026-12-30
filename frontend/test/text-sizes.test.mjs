import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

const app = new URL("../app/", import.meta.url);

/* The whole app has three text sizes. They are set in _styles/tokens.css and used through their names. */
const sizes = {
  "--text-small": "0.9375rem",
  "--text-normal": "1.0625rem",
  "--text-heading": "1.5rem",
};

/* The only other sizes. Each is a picture, a clock or a code, not text to read. Difference comes from weight, colour and space. */
const exceptions = [
  { why: "the letter in a large face", file: "_styles/account.css", rule: ".profile-photo .avatar", size: "3rem" },
  { why: "the letter in a large face", file: "_styles/account.css", rule: ".photo-now .avatar", size: "3rem" },
  { why: "the title drawn on a book cover", file: "_styles/library.css", rule: ".cover-drawn strong" },
  { why: "the sample letter in the picture of the text size setting", file: "_styles/motion.css", rule: ".scene-letter" },
  { why: "the big number of the Samayik clock and the jaap counter", file: "_styles/shell.css", rule: ".calm-focus :is(.ring p, .jaap-bead span)" },
  { why: "the join code of a live quiz on a full screen", file: "_styles/learning.css", rule: ".live-room:fullscreen .live-code" },
  { why: "the reader's own text size: all three sizes grow together", file: "_styles/companion.css", rule: ':root[data-text-size="large"]', size: "112.5%" },
  { why: "the reader's own text size: all three sizes grow together", file: "_styles/companion.css", rule: ':root[data-text-size="larger"]', size: "125%" },
];

const allowed = new Set([...Object.keys(sizes).map((name) => `var(${name})`), "inherit"]);

function files(folder, ending) {
  return readdirSync(new URL(folder, app), { recursive: true })
    .map((name) => folder + String(name).replaceAll("\\", "/"))
    .filter((name) => ending.test(name));
}

/* Every size in a style sheet, with the rule it stands in. */
function sizesInCss(css) {
  const found = [];
  const open = [];
  let words = "";
  const finish = () => {
    const match = /^\s*(font-size|font)\s*:\s*([\s\S]+?)\s*(?:!important)?\s*$/.exec(words);
    if (match) found.push({ rule: open.at(-1) ?? "", property: match[1], value: match[2].replace(/\s+/g, " ") });
    words = "";
  };
  for (const letter of css.replace(/\/\*[\s\S]*?\*\//g, "")) {
    if (letter === "{") {
      open.push(words.trim().replace(/\s+/g, " "));
      words = "";
    } else if (letter === "}") {
      finish();
      open.pop();
    } else if (letter === ";") finish();
    else words += letter;
  }
  return found;
}

/* In the short form the size stands before the family, so one of the three names has to be in it. */
const isOneOfThree = ({ property, value }) =>
  allowed.has(value) || (property === "font" && Object.keys(sizes).some((name) => new RegExp(`(?:^|\\s)var\\(${name}\\)(?:\\s|/|$)`).test(value)));

const isException = (file, { rule, value }) =>
  exceptions.some((one) => one.file === file && one.rule === rule && (!one.size || one.size === value));

/* Sizes written in a component: style={{ fontSize }}, an SVG attribute, a class made of text, or the style of an element. */
function sizesInCode(code) {
  const text = code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  return [
    ...text.matchAll(/\bfontSize\b\s*[:=]\s*(?!=)([^,;}\n]+)/g),
    ...text.matchAll(/\bfont-size\b\s*[:=]\s*([^;"'`}\n]+)/g),
    ...text.matchAll(/\bstyle=\{\{[^}]*\bfont\s*:\s*([^,}\n]+)/g),
    ...text.matchAll(/setProperty\(\s*["']font(?:-size)?["']\s*,\s*([^)\n]+)/g),
  ].map((match) => match[1].trim().replace(/^["'`{]+|["'`}\s/>]+$/g, ""));
}

test("the three text sizes are set once, in the tokens", () => {
  const tokens = readFileSync(new URL("_styles/tokens.css", app), "utf8");
  const root = tokens.slice(0, tokens.indexOf("}"));
  for (const [name, value] of Object.entries(sizes)) {
    assert.match(root, new RegExp(`${name}: ${value.replace(".", "\\.")};`), `${name} should be ${value}`);
  }
  const names = new Set([...tokens.matchAll(/(--text-[a-z-]+)\s*:/g)].map((match) => match[1]));
  assert.deepEqual([...names].sort(), Object.keys(sizes).sort(), "there are only three text sizes");

  const later = [...tokens.slice(root.length).matchAll(/--text-[a-z-]+\s*:\s*([^;]+)/g)].map((match) => match[0]);
  assert.deepEqual(later, ["--text-heading: min(1.5rem, 10.6vw)"], "only a heading at twice the size on a phone may stop earlier");

  for (const file of ["globals.css", ...files("_styles/", /\.css$/)]) {
    if (file === "_styles/tokens.css") continue;
    const css = readFileSync(new URL(file, app), "utf8");
    assert.doesNotMatch(css, /--text-(?:small|normal|heading)\s*:/, `${file} changes a text size`);
  }
});

test("style sheets use only the three text sizes", () => {
  const wrong = [];
  const used = new Set();
  for (const file of ["globals.css", ...files("_styles/", /\.css$/)]) {
    for (const one of sizesInCss(readFileSync(new URL(file, app), "utf8"))) {
      if (isOneOfThree(one)) continue;
      if (isException(file, one)) used.add(`${file} ${one.rule}`);
      else wrong.push(`${file}: ${one.rule} { ${one.property}: ${one.value} }`);
    }
  }
  assert.deepEqual(wrong, [], "use --text-small, --text-normal or --text-heading");
  const unused = exceptions.map(({ file, rule }) => `${file} ${rule}`).filter((name) => !used.has(name));
  assert.deepEqual(unused, [], "take exceptions that are no longer needed out of the list");
});

test("components use only the three text sizes", () => {
  const wrong = [];
  for (const file of files("", /\.tsx?$/)) {
    for (const value of sizesInCode(readFileSync(new URL(file, app), "utf8"))) {
      if (!allowed.has(value)) wrong.push(`${file}: ${value}`);
    }
  }
  assert.deepEqual(wrong, [], "use --text-small, --text-normal or --text-heading");
});

test("a fourth size is found wherever it is written", () => {
  const fourth = (css) => sizesInCss(css).filter((one) => !isOneOfThree(one) && !isException("_styles/new.css", one)).length;
  assert.equal(fourth(".a { font-size: 1.2rem; }"), 1);
  assert.equal(fourth("@media (width < 20rem) { .a { color: red; font-size: clamp(1rem, 4vw, 2rem) } }"), 1);
  assert.equal(fourth(".a { font: 600 20px/1.2 var(--display); }"), 1);
  assert.equal(fourth(".a { font: 600 calc(var(--text-small) * 2) var(--display); }"), 1);
  assert.equal(fourth(".a { font-size: calc(var(--text-small) * 1.1); }"), 1);
  assert.equal(fourth(".profile-photo .avatar { font-size: 3rem; }"), 1);
  assert.equal(fourth(".a { font-size: var(--text-small); } .b { font: 600 var(--text-normal)/1.4 var(--body); } .c { font: inherit; }"), 0);

  assert.deepEqual(sizesInCode("<p style={{ fontSize: 13 }}>"), ["13"]);
  assert.deepEqual(sizesInCode('<p style={{ color: "red", fontSize: "1.2em" }}>'), ["1.2em"]);
  assert.deepEqual(sizesInCode('<text fontSize="12">'), ["12"]);
  assert.deepEqual(sizesInCode('node.style.fontSize = "20px";'), ["20px"]);
});
