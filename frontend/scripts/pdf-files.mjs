import { cpSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Fonts, letter tables, and image decoders that some PDFs need, such as scanned books. They come from the pdfjs-dist package
// and are downloaded only when a file asks for them. Runs before every start and build.
const from = fileURLToPath(new URL("../node_modules/pdfjs-dist/", import.meta.url));
const to = fileURLToPath(new URL("../public/pdf/", import.meta.url));
rmSync(to, { recursive: true, force: true });
for (const folder of ["standard_fonts", "cmaps", "wasm"]) {
  // Scripts inside PDFs never run in this app, so their engine stays out.
  cpSync(`${from}${folder}`, `${to}${folder}`, { recursive: true, filter: (path) => !path.includes("quickjs-eval") });
}
// A phone that keeps a book for reading without internet downloads everything on this list.
const files = readdirSync(to, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile() && !entry.name.startsWith("LICENSE"))
  .map((entry) => `${entry.parentPath}/${entry.name}`.replaceAll("\\", "/").split("/public/pdf/")[1].replace(/^\/+/, "")).sort();
const { version } = JSON.parse(readFileSync(`${from}package.json`, "utf8"));
writeFileSync(`${to}files.json`, JSON.stringify({ version, files }));
