// Serves the finished build on this computer only: npm run preview, or npm run preview -- 3000 for another port.
// Unlike "npm run dev", the app here can be installed and opened without internet.
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../out", import.meta.url));
const port = Number(process.argv[2] ?? 3000);
const types = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".json": "application/json",
  ".txt": "text/plain; charset=utf-8", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".ico": "image/x-icon",
  ".woff2": "font/woff2", ".wasm": "application/wasm", ".mp3": "audio/mpeg", ".wav": "audio/wav",
};
const isFile = (path) => existsSync(path) && statSync(path).isFile();

if (!isFile(join(root, "index.html"))) {
  console.error("There is no build yet. Run npm run build first.");
  process.exit(1);
}

createServer((request, response) => {
  let path;
  try {
    path = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  } catch {
    return response.writeHead(400).end();
  }
  let file = join(root, path);
  if (file !== root && !file.startsWith(root + sep)) return response.writeHead(404).end();
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
  const found = isFile(file);
  if (!found) file = join(root, "404.html");
  const { size } = statSync(file);
  const headers = {
    "Content-Type": types[extname(file)] ?? "application/octet-stream", "Accept-Ranges": "bytes",
    "Cache-Control": path.startsWith("/_next/static/") ? "public, max-age=31536000, immutable" : "no-cache",
    // Match Next export: credentialless COEP enables SharedArrayBuffer for threaded voice WASM.
    // (require-corp would break YouTube embeds; credentialless is the production choice.)
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Embedder-Policy": "credentialless",
  };
  // Sound and video ask for a part of the file.
  const range = found && /^bytes=(\d+)-(\d*)$/.exec(request.headers.range ?? "");
  const from = range ? Number(range[1]) : 0;
  const to = range?.[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
  if (from > to) return response.writeHead(416, { "Content-Range": `bytes */${size}` }).end();
  response.writeHead(range ? 206 : found ? 200 : 404, { ...headers, "Content-Length": to - from + 1, ...(range && { "Content-Range": `bytes ${from}-${to}/${size}` }) });
  if (request.method === "HEAD") return response.end();
  createReadStream(file, { start: from, end: to }).pipe(response);
}).listen(port, "127.0.0.1", () => console.log(`The finished app: http://127.0.0.1:${port}`)).on("error", (error) => {
  console.error(error.code === "EADDRINUSE" ? `Port ${port} is in use. Stop the program there first, such as npm run dev.` : error.message);
  process.exit(1);
});
