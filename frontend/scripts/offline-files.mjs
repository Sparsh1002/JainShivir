import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Runs after every build. Tells the service worker which files make up this version of the app, so a phone keeps all of them
// or none. Any change in any of them gives the worker a new version, which is how phones notice a new release.
const out = process.argv[2] ? `${process.argv[2].replaceAll("\\", "/").replace(/\/$/, "")}/` : fileURLToPath(new URL("../out/", import.meta.url)).replaceAll("\\", "/");
const all = readdirSync(out, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile())
  .map((entry) => `${entry.parentPath}/${entry.name}`.replaceAll("\\", "/").slice(out.length - 1).replace(/^\/+/, "/"));

const pages = all.filter((file) => file.endsWith("/index.html") && !/^\/(404|_not-found)\//.test(file)).map((file) => file.slice(0, -"index.html".length));
// Pictures the app shows. The big logo files are only for shops and printers.
const pictures = ["/brand/emblem.webp", "/brand/icon-64.png", "/brand/icon-180.png", "/patterns/lotus.svg", "/patterns/heart.svg"];
const files = [...pages, ...pictures, ...all.filter((file) => file.startsWith("/_next/static/"))].sort();
for (const picture of pictures) if (!all.includes(picture)) throw new Error(`Missing in the build: ${picture}`);
if (!pages.includes("/") || !pages.includes("/en/") || !pages.includes("/hinglish/")) throw new Error("A language page is missing in the build");

const worker = `${out}reminders-worker.js`;
const code = readFileSync(worker, "utf8");
if (!code.includes("const build = null;")) throw new Error("The worker has no place for its version");
const hash = createHash("sha256").update(code);
let size = 0;
for (const file of files) {
  const data = readFileSync(`${out}${file.slice(1)}${file.endsWith("/") ? "index.html" : ""}`);
  size += data.length;
  hash.update(file).update(data);
}
const version = hash.digest("hex").slice(0, 12);
writeFileSync(worker, code.replace("const build = null;", `const build = ${JSON.stringify({ version, files })};`));
console.log(`Offline files: ${files.length}, ${(size / 1024 / 1024).toFixed(1)} MB, version ${version}`);
