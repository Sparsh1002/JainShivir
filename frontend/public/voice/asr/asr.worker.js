/* TinyASR recognition worker — adapted from dkaraush/tinyasr web demo (Apache-2.0). */
importScripts(new URL("./threads.js", self.location.href).href);

let x = null;
const models = {};
const BEAM = 1;
let S = 0, M = 0;
let vad = null;
let session = 0;

function put(b) {
  const p = x.tinyasr_alloc(b.length);
  mem().set(b, p);
  return [p, b.length];
}
function cstr(s) { return put(new TextEncoder().encode(s + "\0")); }
function free([p, n]) { x.tinyasr_dealloc(p, n); }
function withPcm(a, f) {
  const p = x.tinyasr_alloc(a.length * 4);
  new Float32Array(MEM.buffer, p, a.length).set(a);
  try { return f(p); } finally { x.tinyasr_dealloc(p, a.length * 4); }
}

function load(file, buf) {
  if (models[file]) return;
  const a = put(new Uint8Array(buf)), v = put(vad), err = x.tinyasr_alloc(256);
  const m = x.tinyasr_load(a[0], a[1], v[0], v[1], err, 256);
  free(a); free(v);
  const e = str(err); x.tinyasr_dealloc(err, 256);
  if (!m) throw new Error(e || "could not load " + file);
  if (H) x.tinyasr_set_parallel_for(m, x.tinyasr_web_parallel_for(), 0, H + 1);
  models[file] = m;
}

function create(make, lang) {
  const l = cstr(lang || ""), err = x.tinyasr_alloc(512);
  mem()[err] = 0;
  const p = make(l[0], err, 512), e = str(err);
  free(l); x.tinyasr_dealloc(err, 512);
  if (!p) throw new Error(e || "could not start recognition");
  return p;
}
const newSession = (lang) => create((l, err, n) => x.tinyasr_session_new(M, l, x.tinyasr_clock(), BEAM, 0, err, n), lang);

function stop() {
  if (!S) return;
  postMessage({ type: "events", session, ev: JSON.parse(str(x.tinyasr_session_finish(S))) });
  x.tinyasr_session_free(S); S = 0;
}

function wordsToText(words) {
  if (!words?.length) return "";
  return words.map((w, i) => (i && !w.join ? " " : "") + (w.text ?? "")).join("");
}

onmessage = async (ev) => {
  const m = ev.data;
  try {
    if (m.type === "init") {
      vad = new Uint8Array(m.vad);
      x = await instantiate(m, "tinyasr");
      postMessage({ type: "ready", threads: H + 1, isolated: !!self.crossOriginIsolated });
    } else if (m.type === "model") {
      const t = performance.now();
      load(m.file, m.buf);
      postMessage({ type: "loaded", file: m.file, ms: performance.now() - t });
    } else if (m.type === "start") {
      stop();
      session = m.session || session + 1;
      M = models[m.file];
      if (!M) throw new Error("model not loaded: " + m.file);
      S = newSession(m.lang);
      postMessage({ type: "started", lang: m.lang, file: m.file, session });
    } else if (m.type === "replay") {
      if (S) { x.tinyasr_session_free(S); S = 0; }
      session = m.session || session + 1;
      M = models[m.file];
      S = newSession(m.lang);
      const events = [];
      for (const c of m.chunks) events.push(...JSON.parse(str(withPcm(c, (p) => x.tinyasr_session_push(S, p, c.length)))));
      postMessage({ type: "events", session, reset: true, ev: events });
      if (m.finish) stop();
    } else if (m.type === "audio") {
      if (!S) return;
      if (m.session != null && m.session !== session) return;
      const events = JSON.parse(str(withPcm(m.x, (p) => x.tinyasr_session_push(S, p, m.x.length))));
      let committed = "", partial = "";
      for (const e of events) {
        if (e.type === "commit") committed += wordsToText(e.words);
        if (e.type === "partial") partial = wordsToText([...(e.open || []), ...(e.tail || [])]);
      }
      postMessage({ type: "events", session, ev: events, committed, partial });
    } else if (m.type === "stop") {
      stop();
      postMessage({ type: "stopped", session });
    } else if (m.type === "dispose") {
      stop();
      for (const file of Object.keys(models)) {
        try { x.tinyasr_free?.(models[file]); } catch { /* */ }
        delete models[file];
      }
      postMessage({ type: "disposed" });
    }
  } catch (err) {
    postMessage({ type: "error", text: String(err && err.stack || err) });
  }
};
