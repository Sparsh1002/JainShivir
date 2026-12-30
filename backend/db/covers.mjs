// Draws a cover for every PDF in the library that has none. Books added in the app get theirs from the uploader's browser,
// so this is only for books from before that, and for the demo.
//
//   npm --prefix frontend install      the PDF code and its canvas come from the app
//   npm --prefix backend run db:covers
//
// "node db/covers.mjs book.pdf cover.jpg" draws one file and does not touch the database.
import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { coverSize, fitCover, mostCoverBytes, paintEdges } from "../../frontend/app/_components/cover-math.ts";
import { withDatabase } from "./operations.mjs";

const app = createRequire(new URL("../../frontend/package.json", import.meta.url));
const { createCanvas } = app("@napi-rs/canvas");
const pdf = await import(pathToFileURL(app.resolve("pdfjs-dist/legacy/build/pdf.mjs")));
const support = fileURLToPath(new URL("../../frontend/node_modules/pdfjs-dist/", import.meta.url)).replaceAll("\\", "/");

async function draw(content) {
  const task = pdf.getDocument({ data: new Uint8Array(content), standardFontDataUrl: `${support}standard_fonts/`, cMapUrl: `${support}cmaps/`, wasmUrl: `${support}wasm/`, verbosity: 0 });
  try {
    const page = await (await task.promise).getPage(1);
    const { width, height } = page.getViewport({ scale: 1 });
    const fit = fitCover(width, height);
    const canvas = createCanvas(coverSize.width, coverSize.height);
    await page.render({ canvas, viewport: page.getViewport(fit) }).promise;
    paintEdges(canvas.getContext("2d"), fit);
    for (const quality of [82, 60, 40]) {
      const picture = await canvas.encode("jpeg", quality);
      if (picture.length <= mostCoverBytes) return picture;
    }
    return null;
  } finally {
    await task.destroy();
  }
}

const [from, to] = process.argv.slice(2);
if (from && to) {
  await writeFile(to, await draw(await readFile(from)));
} else {
  await withDatabase(async (client) => {
    const { rows } = await client.query(`
      SELECT d.id, d.title FROM library_documents d
      WHERE d.kind = 'pdf' AND NOT EXISTS (SELECT 1 FROM library_covers c WHERE c.document_id = d.id) ORDER BY d.created_at
    `);
    let made = 0;
    for (const { id, title } of rows) {
      try {
        const { rows: [file] } = await client.query("SELECT content FROM library_files WHERE document_id = $1", [id]);
        const picture = await draw(file.content);
        if (!picture) throw new Error("The picture is too large");
        await client.query("INSERT INTO library_covers (document_id, content) VALUES ($1, $2) ON CONFLICT DO NOTHING", [id, picture]);
        made += 1;
      } catch (error) {
        console.log(`No cover for "${title}": ${error.message}`);
      }
    }
    console.log(`${made} of ${rows.length} covers made.`);
  });
}
