// Builds the sample book for the demo library: samta-ki-or.pdf.
//
//   npm --prefix backend run build     the study notes come from the API's build
//   npm --prefix frontend install      the drawn people come from the app
//   npm --prefix books install
//   npm --prefix books run build
//
// Edge or Chrome lays out the pages and prints the pictures. A browser stores Hindi in a PDF as shapes, in the order they are drawn,
// so "स्वाध्याय" could not be found or copied. The words are therefore taken out before printing and written here with HarfBuzz:
// every shape gets a code of its own that says which letters it stands for, in reading order.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { deflateSync } from "node:zlib";
import { build } from "esbuild";
import * as hb from "harfbuzzjs";
import { PDFDocument, PDFHexString, PDFName, PDFOperator, PDFString } from "pdf-lib";
import { notes, sources } from "../backend/dist/companion/notes.js";
import { gathas } from "../frontend/app/_i18n/gathas.ts";
import { navkar } from "../frontend/app/_i18n/navkar.ts";
import { makePages, subtitle, title } from "./pages.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const app = join(here, "../frontend");
const work = mkdtempSync(join(tmpdir(), "book-"));
const target = join(here, "samta-ki-or.pdf");
const fonts = { Tiro: "TiroDevanagariHindi-Regular.ttf", Yatra: "YatraOne-Regular.ttf", Mukta: "Mukta-Medium.ttf", MuktaBold: "Mukta-Bold.ttf" };
const wait = (time) => new Promise((resolve) => setTimeout(resolve, time));

// --- the people the app draws, as plain pictures
await build({
  stdin: {
    contents: `import { createElement } from "react"; import { renderToStaticMarkup } from "react-dom/server"; import { Sadhak } from "./app/_components/sadhak";
      export const draw = (look, pose, kit) => renderToStaticMarkup(createElement(Sadhak, { look, pose, kit }));`,
    resolveDir: app, loader: "js",
  },
  bundle: true, format: "cjs", platform: "node", jsx: "automatic", outfile: join(work, "people.cjs"), logLevel: "error",
});
const { draw } = createRequire(import.meta.url)(join(work, "people.cjs"));
const figure = ({ person, pose, x, y, size, kit }) => draw({ person }, pose, kit).replace("<svg", `<svg x="${x}" y="${y}" width="${size}" height="${size * 1.01}" style="width:${size}px;height:${size * 1.01}px"`);

const { pages, outline, plain } = makePages({ notes, sources, gathas, navkar, figure });
const html = `<!doctype html><html lang="hi"><meta charset="utf-8"><title>${title}</title><base href="${pathToFileURL(here)}"><style>${readFileSync(join(app, "app/_styles/sadhak.css"), "utf8")}</style><link rel="stylesheet" href="style.css">
${pages.map(({ kind, inside, tone }, at) => `<div class="page ${kind}" id="p${at + 1}" data-tone="${tone}">${inside}${plain.has(kind) ? "" : `<div class="foot"><span>${title}</span><b>${at + 1}</b></div>`}</div>`).join("\n")}</html>`;
writeFileSync(join(work, "book.html"), html);

// --- the browser
const browser = [process.env.BROWSER, "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome", "/usr/bin/chromium"].find((path) => path && existsSync(path));
if (!browser) throw new Error("Set BROWSER to Edge or Chrome.");
const running = spawn(browser, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${join(work, "profile")}`, "--allow-file-access-from-files", "about:blank"], { stdio: "ignore" });
process.on("exit", () => running.kill());
let tab;
for (let at = 0; at < 60 && !tab; at++) {
  await wait(250);
  // The browser picks a free port and writes it down.
  const port = existsSync(join(work, "profile/DevToolsActivePort")) && readFileSync(join(work, "profile/DevToolsActivePort"), "utf8").split("\n")[0];
  tab = port && await fetch(`http://127.0.0.1:${port}/json`).then((response) => response.json()).then((tabs) => tabs.find(({ type }) => type === "page")).catch(() => undefined);
}
const socket = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((resolve) => { socket.onopen = resolve; });
const answers = new Map();
socket.onmessage = ({ data }) => { const message = JSON.parse(data); answers.get(message.id)?.(message); };
let asked = 0;
const send = (method, params = {}) => new Promise((resolve, reject) => {
  answers.set(++asked, ({ result, error }) => error || result.exceptionDetails ? reject(new Error(JSON.stringify(error ?? result.exceptionDetails))) : resolve(result));
  socket.send(JSON.stringify({ id: asked, method, params }));
});
const run = async (code) => (await send("Runtime.evaluate", { expression: code, awaitPromise: true, returnByValue: true })).result.value;
await send("Page.enable");
await send("Page.navigate", { url: pathToFileURL(join(work, "book.html")).href });
await wait(1_500);
await run("document.fonts.ready.then(() => Promise.all([...document.fonts].map((font) => font.load()))).then(() => 1)");

// Notes where every word stands, then hides the words and keeps their places.
const { words, links, spills } = await run(`(() => {
  const pen = document.createElement("canvas").getContext("2d");
  const words = [], links = [], spills = [];
  document.querySelectorAll(".page").forEach((page, number) => {
    const box = page.getBoundingClientRect();
    for (const link of page.querySelectorAll("a")) { const r = link.getBoundingClientRect(); links.push({ page: number, to: Number(link.getAttribute("href").slice(2)) - 1, box: [r.left - box.left, r.top - box.top, r.right - box.left, r.bottom - box.top] }); }
    const foot = page.querySelector(".foot")?.getBoundingClientRect().top ?? box.bottom;
    for (const part of page.querySelectorAll("section, aside, blockquote, .meaning, .source, ol, .notice")) if (part.getBoundingClientRect().bottom > foot + 1) spills.push([number + 1, part.className || part.tagName, Math.round(part.getBoundingClientRect().bottom - foot)]);
    const walk = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
    const found = [];
    while (walk.nextNode()) if (walk.currentNode.data.trim()) found.push(walk.currentNode);
    for (const node of found) {
      const style = getComputedStyle(node.parentElement), size = parseFloat(style.fontSize);
      pen.font = style.fontSize + " " + style.fontFamily;
      const up = pen.measureText("क").fontBoundingBoxAscent;
      const range = document.createRange();
      const lines = (from, text) => { range.setStart(node, from); range.setEnd(node, from + text.length); return range.getClientRects(); };
      // A line can also break after a hyphen. Only then is the word written in two pieces.
      const pieces = [...node.data.matchAll(/\\S+/g)].flatMap((match) => lines(match.index, match[0]).length < 2 ? [match]
        : [...match[0].matchAll(/[^-]+-?|-/g)].map((part) => ({ 0: part[0], index: match.index + part.index })));
      for (const match of pieces) {
        const rects = lines(match.index, match[0]), r = rects[0];
        if (!r) continue;
        if (rects.length !== 1) spills.push([number + 1, "broken word " + match[0], 0]);
        const after = node.data.slice(match.index + match[0].length);
        words.push({ page: number, text: match[0], space: !after || /^\\s/.test(after), x: r.left - box.left, y: r.top - box.top + up, width: r.width, size, font: style.fontFamily, color: style.color.match(/[\\d.]+/g).slice(0, 3).map((value) => value / 255) });
      }
      const cover = document.createElement("span"); cover.style.visibility = "hidden"; node.replaceWith(cover); cover.append(node);
    }
  });
  return { words, links, spills };
})()`);
if (spills.length) console.log("Does not fit:", JSON.stringify(spills));
const printed = await send("Page.printToPDF", { printBackground: true, preferCSSPageSize: true });
await Promise.race([send("Browser.close"), wait(1_000)]);

// --- the words
const book = await PDFDocument.load(Buffer.from(printed.data, "base64"));
if (book.getPageCount() !== pages.length) throw new Error(`${book.getPageCount()} pages were printed, not ${pages.length}.`);
const { context } = book;
const hex = (value) => value.toString(16).padStart(4, "0");
const utf16 = (text) => Array.from({ length: text.length }, (_, at) => hex(text.charCodeAt(at))).join("");
const letters = new Intl.Segmenter("hi", { granularity: "grapheme" });

function openFont(file) {
  const bytes = readFileSync(join(here, "fonts", file));
  const face = new hb.Face(new hb.Blob(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)));
  const font = new hb.Font(face);
  const codes = new Map();
  const shapes = [];
  return {
    bytes, shapes, unit: face.upem, ref: context.nextRef(),
    // The shapes of a word, each with its code. Letters are handed out in reading order, whatever order the shapes are drawn in.
    shape(text) {
      const buffer = new hb.Buffer();
      buffer.addText(text);
      buffer.guessSegmentProperties();
      hb.shape(font, buffer);
      const infos = buffer.getGlyphInfos(), positions = buffer.getGlyphPositions();
      // The font moves । and ॥ away from the word. That room goes to the letter before, or readers would find a space there.
      infos.forEach(({ cluster }, at) => {
        if (!at || !"।॥".includes(text[cluster])) return;
        positions[at - 1].xAdvance += positions[at].xOffset;
        positions[at].xAdvance -= positions[at].xOffset;
        positions[at].xOffset = 0;
      });
      const starts = [...new Set(infos.map(({ cluster }) => cluster))].sort((a, b) => a - b);
      return infos.map(({ codepoint: glyph, cluster }, at) => {
        const first = infos.findIndex((info) => info.cluster === cluster), count = infos.filter((info) => info.cluster === cluster).length;
        const own = [...text.slice(cluster, starts[starts.indexOf(cluster) + 1])];
        const place = at - first;
        // A shape without a letter of its own gets a mark that readers leave out.
        const said = (place === count - 1 ? own.slice(place) : own.slice(place, place + 1)).join("") || "\u200b";
        const { xAdvance, xOffset, yOffset } = positions[at];
        // The width includes the room the font leaves before the next shape, or readers would see a space there.
        const width = Math.round(xAdvance * 1000 / face.upem), key = `${glyph} ${said} ${width}`;
        if (!codes.has(key)) { codes.set(key, shapes.length + 1); shapes.push({ glyph, said, width }); }
        return { code: codes.get(key), xAdvance, xOffset, yOffset, width: width * face.upem / 1000 };
      });
    },
  };
}
const opened = Object.fromEntries(Object.entries(fonts).map(([name, file]) => [name, openFont(file)]));

const number = (value) => String(Math.round(value * 1000) / 1000);
let worst = 0, widest;
const drawn = pages.map(() => []);
words.forEach((word) => {
  const font = opened[word.font];
  const size = word.size * 0.75;
  const height = 180 / 25.4 * 72;
  let pen = 0, line = "", rise = 0, waiting = 0;
  const out = [];
  const flush = () => { if (line) out.push(`[${line}] TJ`); line = ""; };
  for (const { code, xAdvance, xOffset, yOffset, width } of font.shape(word.text)) {
    if (yOffset !== rise) { flush(); out.push(`${number(yOffset * size / font.unit)} Ts`); rise = yOffset; }
    const move = waiting + xOffset;
    if (Math.abs(move) > 0.5) line += number(-move * 1000 / font.unit);
    line += `<${hex(code)}>`;
    waiting = xAdvance - xOffset - width;
    pen += xAdvance;
  }
  const off = Math.abs(pen * word.size / font.unit - word.width);
  if (off > worst) [worst, widest] = [off, word.text];
  if (word.space) {
    const [{ code }] = font.shape(" ");
    line += `${number(-waiting * 1000 / font.unit)}<${hex(code)}>`;
  }
  flush();
  if (rise) out.push("0 Ts");
  drawn[word.page].push(`BT ${word.color.map(number).join(" ")} rg /${word.font} ${number(size)} Tf 1 0 0 1 ${number(word.x * 0.75)} ${number(height - word.y * 0.75)} Tm ${out.join(" ")} ET`);
});
if (worst > 0.6) console.log(`"${widest}" is ${worst.toFixed(2)} px wider or narrower than in the browser.`);

// Keeps only the shapes that are used, at their old numbers.
const subsetter = (await WebAssembly.instantiate(readFileSync(join(here, "node_modules/harfbuzzjs/dist/harfbuzz-subset.wasm")))).instance.exports;
function subset({ bytes, shapes }) {
  const x = subsetter, place = x.malloc(bytes.length);
  new Uint8Array(x.memory.buffer).set(bytes, place);
  const blob = x.hb_blob_create(place, bytes.length, 2, 0, 0), face = x.hb_face_create(blob, 0), input = x.hb_subset_input_create_or_fail();
  x.hb_subset_input_set_flags(input, 0x2 | 0x200);
  const drop = x.hb_subset_input_set(input, 3);
  for (const tag of ["GSUB", "GPOS", "GDEF"]) x.hb_set_add(drop, [...tag].reduce((sum, letter) => sum * 256 + letter.charCodeAt(0), 0));
  const kept = x.hb_subset_input_glyph_set(input);
  for (const { glyph } of shapes) x.hb_set_add(kept, glyph);
  const small = x.hb_subset_or_fail(face, input);
  if (!small) throw new Error("A font could not be made smaller.");
  const result = x.hb_face_reference_blob(small), from = x.hb_blob_get_data(result, 0);
  return Buffer.from(new Uint8Array(x.memory.buffer, from, x.hb_blob_get_length(result)));
}

const stream = (content, entries = {}) => context.register(context.stream(deflateSync(content, { level: 9 }), { ...entries, Filter: "FlateDecode" }));
Object.entries(opened).forEach(([name, font], index) => {
  const file = subset(font);
  const view = new DataView(font.bytes.buffer, font.bytes.byteOffset, font.bytes.length);
  const table = (tag) => { for (let at = 0; at < view.getUint16(4); at++) if (font.bytes.toString("latin1", 12 + at * 16, 16 + at * 16) === tag) return view.getUint32(20 + at * 16); };
  const head = table("head"), hhea = table("hhea"), scale = (value) => Math.round(value * 1000 / font.unit);
  const base = PDFName.of(`BOOK${"ABCD"[index]}A+${fonts[name].replace(".ttf", "")}`);
  const map = Buffer.alloc((font.shapes.length + 1) * 2);
  font.shapes.forEach(({ glyph }, at) => map.writeUInt16BE(glyph, (at + 1) * 2));
  const said = [];
  for (let at = 0; at < font.shapes.length; at += 100) {
    const part = font.shapes.slice(at, at + 100);
    said.push(`${part.length} beginbfchar\n${part.map((shape, step) => `<${hex(at + step + 1)}> <${utf16(shape.said)}>`).join("\n")}\nendbfchar`);
  }
  const descriptor = context.register(context.obj({
    Type: "FontDescriptor", FontName: base, Flags: 4, ItalicAngle: 0, StemV: 80, FontBBox: [36, 38, 40, 42].map((at) => scale(view.getInt16(head + at))),
    Ascent: scale(view.getInt16(hhea + 4)), Descent: scale(view.getInt16(hhea + 6)), CapHeight: 700, FontFile2: stream(file, { Length1: file.length }),
  }));
  const inner = context.register(context.obj({
    Type: "Font", Subtype: "CIDFontType2", BaseFont: base, CIDSystemInfo: { Registry: PDFString.of("Adobe"), Ordering: PDFString.of("Identity"), Supplement: 0 },
    FontDescriptor: descriptor, DW: 0, W: [1, font.shapes.map(({ width }) => width)], CIDToGIDMap: stream(map),
  }));
  context.assign(font.ref, context.obj({
    Type: "Font", Subtype: "Type0", BaseFont: base, Encoding: "Identity-H", DescendantFonts: [inner],
    ToUnicode: stream(`/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <ffff>\nendcodespacerange\n${said.join("\n")}\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend`),
  }));
});

const sheets = book.getPages();
const top = (page) => [sheets[page].ref, "Fit"];
sheets.forEach((sheet, at) => {
  sheet.node.normalize();
  sheet.node.wrapContentStreams(context.register(context.contentStream([PDFOperator.of("q")])), context.register(context.contentStream([PDFOperator.of("Q")])));
  sheet.node.addContentStream(stream(drawn[at].join("\n")));
  for (const [name, { ref }] of Object.entries(opened)) sheet.node.setFontDictionary(PDFName.of(name), ref);
  const mine = links.filter(({ page }) => page === at);
  sheet.node.delete(PDFName.of("Annots"));
  if (mine.length) sheet.node.set(PDFName.of("Annots"), context.obj(mine.map(({ to, box: [left, up, right, down] }) => context.register(context.obj({
    Type: "Annot", Subtype: "Link", Border: [0, 0, 0], Rect: [left * 0.75, sheet.getHeight() - down * 0.75, right * 0.75, sheet.getHeight() - up * 0.75], Dest: top(to),
  })))));
});

// The contents a reader shows beside the book.
const root = context.nextRef(), entries = outline.map(() => context.nextRef());
outline.forEach(({ name, page }, at) => context.assign(entries[at], context.obj({
  Title: PDFHexString.fromText(name), Parent: root, Dest: top(page - 1), ...(at > 0 && { Prev: entries[at - 1] }), ...(at < entries.length - 1 && { Next: entries[at + 1] }),
})));
context.assign(root, context.obj({ Type: "Outlines", First: entries[0], Last: entries.at(-1), Count: entries.length }));
book.catalog.set(PDFName.of("Outlines"), root);
book.catalog.set(PDFName.of("Lang"), PDFString.of("hi-IN"));
book.catalog.set(PDFName.of("ViewerPreferences"), context.obj({ DisplayDocTitle: true }));
book.setTitle(`${title}: ${subtitle}`);
book.setAuthor("Jinalya");
book.setSubject("नमूना प्रति। उपयोग से पहले जानकार व्यक्ति की स्वीकृति चाहिए।");
book.setCreator("Jinalya");
book.setProducer("Jinalya");
const made = await book.save({ useObjectStreams: true });
writeFileSync(target, made);
rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
console.log(`${target}\n${pages.length} pages, ${(made.length / 1e6).toFixed(2)} MB`);
process.exit(0);
