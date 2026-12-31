/** Mithi TTS worker — adapted from Oomni/mithi-tiny-demo (Apache-2.0). */
import * as ort from "./vendor/ort/ort.wasm.min.mjs";
import { MithiEngine } from "./engine.mjs";
import { EspeakG2P } from "./espeak_g2p.mjs";

const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/";
const CACHE = "jain-mithi-tts-v2";
const post = (m, t) => self.postMessage(m, t || []);
const here = (p) => new URL(p, import.meta.url).href;

let engine = null, py = null, proc = null, enLoaded = false, t0 = 0, dec = null;
/** @type {Map<string, Uint8Array>} */
let preloaded = new Map();
/** Real synth cancels leftover background warm. */
let warmCancel = false;
/** Serialize engine use so background warm never races a Speak. */
let gate = Promise.resolve();
function exclusive(fn) {
  const run = gate.then(fn, fn);
  gate = run.catch(() => undefined);
  return run;
}

const mark = () => {};

async function getFile(url, onBytes) {
  const hitPre = preloaded.get(url) || preloaded.get(url.split("/").pop());
  if (hitPre) {
    onBytes?.(-1);
    return hitPre;
  }
  let cache = null;
  try { cache = await caches.open(CACHE); } catch { /* */ }
  const hit = cache && await cache.match(url);
  if (hit) {
    const buf = new Uint8Array(await hit.arrayBuffer());
    onBytes?.(-1);
    return buf;
  }
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  let body = r.body;
  if (onBytes) {
    body = body.pipeThrough(new TransformStream({
      transform(c, ctl) { onBytes(c.length); ctl.enqueue(c); },
    }));
  }
  if (url.endsWith(".gz")) body = body.pipeThrough(new DecompressionStream("gzip"));
  const buf = new Uint8Array(await new Response(body).arrayBuffer());
  if (cache) try { await cache.put(url, new Response(buf)); } catch { /* */ }
  return buf;
}

async function loadEnglish() {
  if (enLoaded) return;
  const zip = await getFile(here("./mithi_en.zip"));
  py.unpackArchive(zip, "zip", { extractDir: "/py" });
  enLoaded = true;
}

async function process(text, lang, limit) {
  for (let attempt = 0; ; attempt++) {
    try {
      return JSON.parse(proc(text, lang, limit));
    } catch (e) {
      if (!enLoaded && attempt === 0 && String(e).includes("_gold.json")) {
        await loadEnglish();
        continue;
      }
      throw e;
    }
  }
}

function makeDecoder(model, threads, paths) {
  const w = new Worker(here("./decoder_worker.mjs"), { type: "module" });
  const waiting = new Map();
  let settled = false;
  let ready, fail, n = 0;
  const killWaiting = (err) => {
    for (const p of waiting.values()) p.reject(err);
    waiting.clear();
  };
  const up = new Promise((r, j) => {
    ready = () => { if (!settled) { settled = true; r(); } };
    fail = (err) => {
      // After ready, a fatal decoder error must fail in-flight runs — not only the boot promise.
      if (!settled) { settled = true; j(err); }
      killWaiting(err);
    };
  });
  w.onmessage = (e) => {
    const m = e.data;
    if (m.type === "ready") return ready();
    if (m.type === "error" && m.id == null) return fail(new Error(m.message));
    const p = waiting.get(m.id);
    if (!p) {
      if (m.type === "error") fail(new Error(m.message));
      return;
    }
    waiting.delete(m.id);
    if (m.type === "audio") p.resolve(m.audio);
    else p.reject(new Error(m.message));
  };
  w.onerror = (err) => fail(err.error ?? new Error(err.message));
  w.postMessage({ type: "init", model, threads, paths }, [model.buffer]);
  return {
    up,
    run: (f) => new Promise((resolve, reject) => {
      const id = ++n;
      waiting.set(id, { resolve, reject });
      w.postMessage({ type: "run", id, f }, [f.aln.buffer, f.f0.buffer, f.en.buffer]);
    }),
  };
}

function hasCompleteLocalPack(keys) {
  const need = ["mithi.bert.onnx", "mithi.decoder.onnx", "mithi.writer_kv.onnx", "mithi.writer_mem.onnx", "mithi.reader.onnx",
    "mithi.depth.bin", "mithi.spiece.model", "mithi.old2new.npy", "mithi.depth.json", "mithi.voices.json", "mithi.mithi.json"];
  return need.every((k) => keys.has(k) || [...keys].some((x) => x.endsWith(k) || x.includes(k)));
}

async function init(base, wanted, frontend = true, filesMap, opts = {}) {
  t0 = performance.now();
  if (filesMap) {
    preloaded = new Map(Object.entries(filesMap).map(([k, v]) => [k, v instanceof Uint8Array ? v : new Uint8Array(v)]));
  }
  const decThreads = self.crossOriginIsolated ? Math.max(1, Math.min(wanted || 2, 4)) : 1;
  const paths = {
    mjs: here("./vendor/ort/ort-wasm-simd-threaded.mjs"),
    wasm: here("./vendor/ort/ort-wasm-simd-threaded.wasm"),
  };
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = paths;

  let GRAPHS = { bert: 1051e4, decoder: 1783e4, writer_kv: 283e4, writer_mem: 38e4, reader: 247e4 };
  let OTHER = { "depth.bin.gz": 103e4, "spiece.model.gz": 224e4, "old2new.npy.gz": 25e4 };
  const localComplete = opts.localFiles && hasCompleteLocalPack(preloaded);
  if (!localComplete) {
    try {
      const r = await fetch(base + "onnx/files.json", { cache: "no-store" });
      if (r.ok) {
        const f = await r.json();
        GRAPHS = Object.fromEntries(Object.entries(f.graphs).filter(([g]) => g !== "writer_step"));
        OTHER = f.other;
      }
    } catch { /* defaults */ }
  }
  if (!frontend) {
    OTHER = Object.fromEntries(Object.entries(OTHER).filter(([f]) => f.startsWith("depth")));
  }

  const total = Object.values(GRAPHS).reduce((a, b) => a + b, 0)
    + Object.values(OTHER).reduce((a, b) => a + b, 0);
  let loaded = 0;
  const bytes = (n) => {
    if (n < 0) post({ type: "progress", stage: "Loading the model", loaded: total, total });
    else {
      loaded += n;
      post({ type: "progress", stage: "Downloading the model", loaded: Math.min(loaded, total), total });
    }
  };

  const front = frontend ? (async () => {
    const [{ default: createEspeak }, { loadPyodide }] = await Promise.all([
      import("./vendor/espeak/espeak-ng.js"),
      import(PYODIDE + "pyodide.mjs"),
    ]);
    const [M, p, zip] = await Promise.all([
      createEspeak({ locateFile: (f) => here("./vendor/espeak/" + f) }),
      loadPyodide({ indexURL: PYODIDE, packages: ["regex"] }),
      getFile(here("./mithi_py.zip")),
    ]);
    mark("pyodide + espeak loaded");
    const es = new EspeakG2P(M);
    p.registerJsModule("mithi_js", { phonemize: (t, v) => es.phonemize(t, v) });
    p.unpackArchive(zip, "zip", { extractDir: "/py" });
    return p;
  })() : null;

  const so = { executionProviders: ["wasm"], graphOptimizationLevel: "disabled" };
  const sessions = {};
  const files = { sessions };

  await Promise.all([
    ...Object.keys(GRAPHS).map(async (g) => {
      const key = `mithi.${g}.onnx`;
      const fromStore = preloaded.get(key);
      const b = fromStore || await getFile(base + `onnx/${g}.onnx.gz`, bytes);
      if (g === "decoder") {
        // Only the nested decoder worker owns this graph — skip a duplicate parent ORT session (~18 MB).
        const owned = b.slice();
        dec = makeDecoder(owned, decThreads, paths);
        await dec.up;
        return;
      }
      sessions[g] = await ort.InferenceSession.create(b, so);
    }),
    ...Object.keys(OTHER).map(async (f) => {
      const bare = f.replace(".gz", "");
      const key = `mithi.${bare}`;
      const fromStore = preloaded.get(key);
      files[bare] = fromStore || await getFile(base + "onnx/" + f, bytes);
    }),
    ...["depth.json", "voices.json", "mithi.json"].map(async (f) => {
      const key = `mithi.${f}`;
      const fromStore = preloaded.get(key);
      if (fromStore) {
        files[f] = JSON.parse(new TextDecoder().decode(fromStore));
        return;
      }
      files[f] = JSON.parse(new TextDecoder().decode(await getFile(base + "onnx/" + f)));
    }),
  ]);

  mark("model downloaded and loaded");
  if (frontend) {
    post({ type: "progress", stage: "Starting the text front end", loaded: total, total });
    py = await front;
    py.FS.mkdirTree("/model/indic_encoder");
    for (const f of ["spiece.model", "old2new.npy"]) {
      py.FS.writeFile("/model/indic_encoder/" + f, files[f]);
    }
    py.runPython(`import sys; sys.path.insert(0, "/py")
import logging; logging.disable(logging.CRITICAL)
import mithi_tts.web as W; W.init("/model/indic_encoder")`);
    proc = py.globals.get("W").process;
  }

  engine = new MithiEngine(ort, files, { decoder: dec.run });
  await engine.init();
  // Drop boot-only asset bytes once ORT / FS own what they need.
  preloaded = new Map();
  mark("ready");
  post({ type: "ready", threads: 1 + decThreads, seconds: (performance.now() - t0) / 1e3, meta: engine.meta });

  if (frontend) {
    // Warm after ready. Do not clear warmCancel — a stop/synth during init must still win.
    void (async () => {
      try {
        if (warmCancel) return;
        if (opts.preferEnglish) {
          try { await loadEnglish(); } catch { /* English pack optional until first en synth */ }
        }
        await exclusive(async () => {
          if (warmCancel) return;
          const warmHi = (await process("नमस्ते", "hi", 400))[0];
          if (warmCancel) return;
          await engine.synthPiece(warmHi, "hi", "malini", {});
          if (warmCancel) return;
          await engine.synthPiece(warmHi, "hi", "satvik", {});
          // Prefetch English G2P path so first English Speak is not cold.
          if (opts.preferEnglish && !warmCancel) {
            try {
              const warmEn = (await process("Jai Jinendra", "en", 400))[0];
              if (!warmCancel) await engine.synthPiece(warmEn, "en", "malini", {});
            } catch { /* English warm is best-effort */ }
          }
          mark("warm-up done");
          post({ type: "warmed" });
        });
      } catch { /* warm is best-effort */ }
    })();
  }
}

let current = 0;
let chain = Promise.resolve();
/** Synths with id <= this were cancelled by stop before they entered exclusive(). */
let stoppedThrough = 0;
let lastSynthId = 0;

self.onmessage = (e) => {
  const m = e.data;
  if (m.type === "stop" || m.type === "synth") {
    warmCancel = true;
    if (m.type === "synth") lastSynthId = Math.max(lastSynthId, m.id | 0);
    if (m.type === "stop") {
      current = -1;
      stoppedThrough = Math.max(stoppedThrough, lastSynthId);
      return;
    }
  }
  chain = chain.then(async () => {
    try {
      if (m.type === "init") {
        await init(m.base, m.threads, m.frontend !== false, m.files, {
          preferEnglish: !!m.preferEnglish,
          localFiles: !!m.localFiles,
        });
      } else if (m.type === "synth") {
        await exclusive(async () => {
          const { id, text, lang, voice, opts, pieces: given } = m;
          if (id <= stoppedThrough) {
            post({ type: "done", id, stats: { cancelled: true } });
            return;
          }
          current = id;
          const t1 = performance.now();
          let pieces = given;
          if (!pieces) {
            if (lang === "en" || /[A-Za-z]/.test(text)) await loadEnglish();
            pieces = await process(text, lang, engine.meta.inference.max_phonemes_per_piece);
          }
          // ~45 ms between internal clauses — enough for a natural breath, not a full stop.
          const breath = 0.045;
          const est = 0.055 * pieces.reduce((a, p) => a + p.ids.length, 0) / (opts.speed || 1)
            + breath * (pieces.length - 1);
          post({
            type: "plan", id, pieces: pieces.length, seconds: est,
            text: pieces.map((p) => ({ text: p.text, words: p.n_groups === p.words.length ? p.words : null })),
          });
          let samples = 0, first = null, chunks = 0;
          const clock = { start: null, audio: 0 };
          const stop = () => current !== id;
          let next = engine.startWriting(pieces[0], lang, voice, opts, stop);
          let carry = null;
          for (let i = 0; i < pieces.length; i++) {
            if (stop()) return;
            if (i > 0) clock.audio += breath;
            const W = next;
            W.done.then(() => {
              next = i + 1 < pieces.length && !stop()
                ? engine.startWriting(pieces[i + 1], lang, voice, opts, stop)
                : null;
            });
            const r = await engine.synthPieceStreamParallel(
              pieces[i], lang, voice, opts,
              (audio, final, words) => {
                if (first === null) first = (performance.now() - t1) / 1e3;
                samples += audio.length;
                chunks++;
                post({ type: "chunk", id, piece: i, final, audio, words }, [audio.buffer]);
              },
              stop, clock, W, carry, i + 1 < pieces.length,
            );
            if (!r) return;
            carry = r.carry || null;
          }
          const sec = (performance.now() - t1) / 1e3;
          post({ type: "done", id, stats: { first, seconds: sec, audio: samples / 24e3, pieces: pieces.length, chunks } });
        });
      } else if (m.type === "process") {
        if (m.lang === "en" || /[A-Za-z]/.test(m.text)) await loadEnglish();
        post({ type: "pieces", id: m.id, pieces: await process(m.text, m.lang, m.limit) });
      } else if (m.type === "warm") {
        await engine.synthPiece(m.pieces[0], m.lang, m.voice, {});
        post({ type: "warmed" });
      } else if (m.type === "dispose") {
        warmCancel = true;
        engine = null;
        py = null;
        proc = null;
        post({ type: "disposed" });
      }
    } catch (err) {
      post({ type: "error", id: m.id, message: String(err && err.message || err) });
    }
  });
};
