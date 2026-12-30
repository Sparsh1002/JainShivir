import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";

const open = (name) => new URL(`../public/${name}`, import.meta.url);
const origin = "https://jinalya.example";

// The worker with a pretend network and pretend storage. "files" makes it a release, and without them it is the one for development.
function startWorker(network, { version = "v1", files = null, stores = new Map() } = {}) {
  const listeners = {};
  const find = (request) => new URL(typeof request === "string" ? request : request.url, origin).href;
  const cache = (name) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name);
    return { put: async (key, response) => void store.set(find(key), response), match: async (key) => store.get(find(key))?.clone(), keys: async () => [...store.keys()].map((url) => ({ url })), delete: async (key) => store.delete(find(key)) };
  };
  const context = {
    URL, Promise, Array, Error, setTimeout: (run) => setTimeout(run, 20), clearTimeout,
    self: { location: new URL(origin), addEventListener: (type, run) => { listeners[type] = run; }, skipWaiting() {}, clients: { claim() {} } },
    caches: { open: async (name) => cache(name), keys: async () => [...stores.keys()], delete: async (name) => stores.delete(name), match: async (key) => [...stores.values()].map((store) => store.get(find(key))).find(Boolean)?.clone() },
    fetch: async (request) => network(find(request)),
  };
  const code = readFileSync(open("reminders-worker.js"), "utf8");
  assert.ok(code.includes("const build = null;"));
  runInNewContext(files ? code.replace("const build = null;", `const build = ${JSON.stringify({ version, files })};`) : code, context);
  const run = async (type, extra = {}) => {
    const waiting = [];
    listeners[type]({ ...extra, waitUntil: (value) => waiting.push(value) });
    await Promise.all(waiting);
  };
  return {
    stores, store: (name, address, response) => cache(name).put(address, response),
    kept: () => [...stores.values()].flatMap((store) => [...store.keys()]),
    install: () => run("install"), activate: () => run("activate"), send: (data) => run("message", { data }),
    async visit(address, { mode = "cors", method = "GET", range = false } = {}) {
      let given;
      listeners.fetch({
        request: { url: new URL(address, origin).href, mode, method, headers: new Headers(range ? { range: "bytes=0-" } : {}) },
        respondWith: (value) => { given = value; }, waitUntil() {},
      });
      return await given;
    },
  };
}

function answer(body, headers = {}, status = 200) {
  const response = new Response(body, { headers, status });
  Object.defineProperty(response, "type", { value: "basic" });
  response.clone = () => answer(body, headers, status);
  return response;
}
const files = ["/", "/en/", "/_next/static/app.js"];
const page = { mode: "navigate" };

test("a release keeps all its files, and opens without internet in every language", async () => {
  let online = true;
  const worker = startWorker(async (url) => {
    if (!online) throw new TypeError("offline");
    return answer(`fresh ${new URL(url).pathname}`);
  }, { files });
  await worker.install();
  await worker.activate();
  assert.deepEqual(worker.kept().sort(), files.map((file) => origin + file).sort());
  online = false;
  assert.equal(await (await worker.visit("/en/", page)).text(), "fresh /en/");
  assert.equal(await (await worker.visit("/_next/static/app.js")).text(), "fresh /_next/static/app.js");
  assert.equal(await (await worker.visit("/unknown/", page)).text(), "fresh /", "an unknown page falls back to the first one");
  await assert.rejects(worker.visit("/_next/static/other.js"));
});

test("a release that did not arrive completely is thrown away", async () => {
  const worker = startWorker(async (url) => { if (url.endsWith("/en/")) throw new TypeError("cut"); return answer("x"); }, { files });
  await assert.rejects(worker.install());
  assert.deepEqual([...worker.stores.keys()], []);
});

test("an update reuses unchanged files, keeps one version back, and removes older ones", async () => {
  const stores = new Map();
  const asked = [];
  const network = async (url) => { asked.push(new URL(url).pathname); return answer("x"); };
  for (const version of ["v1", "v2", "v3"]) {
    const worker = startWorker(network, { version, files, stores });
    asked.length = 0;
    await worker.install();
    await worker.activate();
  }
  assert.deepEqual(asked.sort(), ["/", "/en/"], "a file whose name is its content is not downloaded twice");
  assert.deepEqual([...stores.keys()], ["jinalya-app-v2", "jinalya-app-v3"]);
});

test("a slow network or a broken server opens the kept page", async () => {
  let mode = "ok";
  const worker = startWorker((url) => mode === "slow" ? new Promise(() => {}) : answer(mode === "ok" ? "kept" : "bad", {}, mode === "ok" ? 200 : 502), { files });
  await worker.install();
  for (mode of ["slow", "broken"]) assert.equal(await (await worker.visit("/", page)).text(), "kept", mode);
});

test("private answers and other sites are never kept, and development keeps nothing at all", async () => {
  const network = async () => answer("data");
  const worker = startWorker(network, { files });
  assert.equal(await worker.visit("/api/quizzes"), undefined, "the server's answers are left alone");
  assert.equal(await worker.visit("/api/auth/session"), undefined);
  assert.equal(await worker.visit("https://other.example/_next/static/a.js"), undefined);
  assert.equal(await worker.visit("/_next/static/a.js", { method: "POST" }), undefined);
  await worker.send({ keep: ["/audio/navkar.mp3", "/api/quizzes", "https://other.example/audio/x.mp3", "/pdf/book.pdf"] });
  assert.deepEqual(worker.kept(), [`${origin}/audio/navkar.mp3`]);
  await assert.rejects(startWorker(async () => answer("x", { "cache-control": "no-store" }), { files }).install());

  const stores = new Map([["jinalya-files-v1", new Map()], ["jinalya-app-v1", new Map()], ["jinalya-reader-1", new Map()]]);
  const development = startWorker(network, { stores });
  await development.install();
  await development.activate();
  assert.deepEqual([...stores.keys()], ["jinalya-reader-1"], "what an older worker kept is removed");
  assert.equal(await development.visit("/", page), undefined);
  assert.equal(await development.visit("/_next/static/app.js"), undefined);
});

test("the reader's own files open from the phone first", async () => {
  const worker = startWorker(async () => { throw new TypeError("offline"); }, { files });
  const address = "/pdf/wasm/openjpeg.wasm";
  await worker.store("jinalya-reader-1", address, answer("kept"));
  assert.equal(await (await worker.visit(address)).text(), "kept");
  await assert.rejects(worker.visit("/pdf/cmaps/other.bcmap"));
  assert.equal(await worker.visit("/api/library/1/file"), undefined, "books never go through the worker");
});

test("the build writes its own files into the worker", () => {
  const out = mkdtempSync(join(tmpdir(), "offline-files-"));
  try {
    const put = (name, text) => { mkdirSync(dirname(join(out, name)), { recursive: true }); writeFileSync(join(out, name), text); };
    for (const name of ["index.html", "en/index.html", "hinglish/index.html", "404/index.html", "_next/static/a.js", "brand/emblem.webp", "brand/icon-64.png", "brand/icon-180.png", "patterns/lotus.svg", "patterns/heart.svg", "audio/v5/woman/a.mp3"]) put(name, name);
    const script = fileURLToPath(new URL("../scripts/offline-files.mjs", import.meta.url));
    const make = () => {
      put("reminders-worker.js", readFileSync(open("reminders-worker.js"), "utf8"));
      execFileSync(process.execPath, [script, out]);
      return JSON.parse(/const build = (\{.*\});/.exec(readFileSync(join(out, "reminders-worker.js"), "utf8"))[1]);
    };
    const first = make();
    assert.ok(["/", "/en/", "/hinglish/", "/_next/static/a.js"].every((file) => first.files.includes(file)));
    assert.ok(!first.files.includes("/404/"));
    assert.ok(!first.files.some((file) => file.startsWith("/audio/")), "recordings are fetched only when someone plays them");
    assert.equal(make().version, first.version, "the same files give the same version");
    put("en/index.html", "changed");
    assert.notEqual(make().version, first.version);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test("a kept book downloads every file the reader may ask for", () => {
  const { version, files } = JSON.parse(readFileSync(open("pdf/files.json"), "utf8"));
  assert.match(version, /^\d+\.\d+\.\d+/);
  for (const folder of ["standard_fonts/", "cmaps/", "wasm/"]) assert.ok(files.some((file) => file.startsWith(folder)), folder);
  for (const file of files) assert.ok(existsSync(open(`pdf/${file}`)), file);
});

test("the app can be installed, and every picture it names exists in the size it says", () => {
  const manifest = JSON.parse(readFileSync(open("app.webmanifest"), "utf8"));
  assert.equal(manifest.id, "/");
  assert.equal(manifest.display, "standalone");
  assert.ok(manifest.icons.some(({ purpose, sizes }) => purpose === "maskable" && sizes === "512x512"));
  for (const { src, sizes, type } of [...manifest.icons, ...manifest.screenshots]) {
    assert.ok(existsSync(open(src.slice(1))), src);
    if (type !== "image/png") continue;
    const file = readFileSync(open(src.slice(1)));
    assert.equal(`${file.readUInt32BE(16)}x${file.readUInt32BE(20)}`, sizes, src);
  }
  for (const factor of ["narrow", "wide"]) assert.ok(manifest.screenshots.some(({ form_factor }) => form_factor === factor), factor);
});
