import { EN_PACK, HI_PACK } from "./manifest";
import { getModelStore } from "./model-store";
import { emitVoiceProgress } from "./progress";
import { languageFromLidScores, lidScoresFromProbs } from "./spoken-language";

export type AsrEvent = {
  type: string;
  words?: { text: string; join?: boolean }[];
  open?: { text: string; join?: boolean }[];
  tail?: { text: string; join?: boolean }[];
  at?: number;
  p?: number;
};

type WorkerMsg =
  | { type: "ready"; threads: number; isolated: boolean }
  | { type: "loaded"; file: string }
  | { type: "started"; lang: string; file: string }
  | { type: "events"; ev: AsrEvent[]; committed?: string; partial?: string; reset?: boolean }
  | { type: "stopped" }
  | { type: "disposed" }
  | { type: "error"; text: string }
  | { type: "probs"; id: number; probs: Float32Array | null }
  | { type: "ready"; langs: string[]; threads: number };

function pickWasm(relaxed: ArrayBuffer | null, plain: ArrayBuffer | null) {
  if (relaxed && WebAssembly.validate(new Uint8Array(relaxed))) return relaxed;
  if (plain) return plain;
  throw new Error("TinyASR wasm missing");
}

function helperSource() {
  return fetch("/voice/asr/helper.js").then((r) => r.text());
}

function threadCount() {
  if (typeof navigator === "undefined") return 1;
  if (!crossOriginIsolated) return 1;
  const cores = navigator.hardwareConcurrency || 2;
  const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  return Math.max(1, Math.min(mobile ? 2 : 4, cores));
}

export class AsrEngine {
  #asr: Worker | null = null;
  #lid: Worker | null = null;
  #ready = false;
  #loaded = new Set<string>();
  #lidLangs: string[] = [];
  #lidWait = new Map<number, (probs: Float32Array | null) => void>();
  #lidId = 0;
  #helper = "";
  #onEvents: ((msg: { ev: AsrEvent[]; committed?: string; partial?: string; reset?: boolean }) => void) | null = null;

  get ready() { return this.#ready; }
  get packs() { return this.#loaded; }

  async boot(signal?: AbortSignal) {
    if (this.#ready) return;
    const store = getModelStore();
    emitVoiceProgress({ stage: "downloading", label: "Downloading speech recognition…", feature: "asr", loaded: 0, total: 1 });
    await store.ensureAsr("both", signal);
    const [relaxed, plain, mtRelaxed, mtPlain, lid, vad] = await Promise.all([
      store.readCached("tinyasr-relaxed.wasm"),
      store.readCached("tinyasr.wasm"),
      store.readCached("tinyasr-mt-relaxed.wasm"),
      store.readCached("tinyasr-mt.wasm"),
      store.readCached("tinylid.bin"),
      store.readCached("silero_vad.onnx"),
    ]);
    if (!lid || !vad) throw new Error("ASR core assets missing");
    const wasm = pickWasm(relaxed, plain);
    const mt = (() => {
      try {
        return pickWasm(mtRelaxed, mtPlain);
      } catch {
        return null;
      }
    })();
    this.#helper = await helperSource();
    const threads = threadCount();

    this.#asr = new Worker("/voice/asr/asr.worker.js");
    this.#lid = new Worker("/voice/asr/lid.worker.js");

    await Promise.all([
      this.#wait(this.#asr, "ready", {
        type: "init",
        wasm: wasm.slice(0),
        mt: mt ? mt.slice(0) : null,
        vad: vad.slice(0),
        threads,
        helper: this.#helper,
      }, [wasm.slice(0), vad.slice(0)].concat(mt ? [mt.slice(0)] : [])),
      this.#wait(this.#lid!, "ready", {
        type: "init",
        wasm: wasm.slice(0),
        mt: mt ? mt.slice(0) : null,
        model: lid.slice(0),
        threads,
        helper: this.#helper,
      }, [wasm.slice(0), lid.slice(0)].concat(mt ? [mt.slice(0)] : [])).then((msg) => {
        this.#lidLangs = (msg as { langs: string[] }).langs ?? [];
      }),
    ]);

    this.#asr.onmessage = (ev) => {
      const m = ev.data as WorkerMsg;
      if (m.type === "events") this.#onEvents?.(m);
      if (m.type === "error") console.warn("[asr]", m.text);
    };
    this.#lid.onmessage = (ev) => {
      const m = ev.data as WorkerMsg;
      if (m.type === "probs") this.#lidWait.get(m.id)?.(m.probs);
      if (m.type === "error") console.warn("[lid]", m.text);
    };

    for (const pack of [EN_PACK, HI_PACK]) {
      const buf = await store.readCached(pack as "en-ru-uk.tzf" | "hi-mr-ur.tzf");
      if (!buf) continue;
      await this.#wait(this.#asr, "loaded", { type: "model", file: pack, buf: buf.slice(0) }, [buf.slice(0)]);
      this.#loaded.add(pack);
    }
    this.#ready = true;
    emitVoiceProgress({ stage: "ready", label: "Speech recognition ready", feature: "asr", loaded: 1, total: 1 });
  }

  #wait(worker: Worker, type: string, message: object, transfer: Transferable[] = []) {
    return new Promise<WorkerMsg>((resolve, reject) => {
      const onMessage = (ev: MessageEvent) => {
        const m = ev.data as WorkerMsg;
        if (m.type === "error") {
          cleanup();
          reject(new Error((m as { text: string }).text));
        } else if (m.type === type || (type === "loaded" && m.type === "loaded")) {
          cleanup();
          resolve(m);
        }
      };
      const onError = (err: ErrorEvent) => { cleanup(); reject(err.error ?? new Error(err.message)); };
      const cleanup = () => {
        worker.removeEventListener("message", onMessage);
        worker.removeEventListener("error", onError);
      };
      worker.addEventListener("message", onMessage);
      worker.addEventListener("error", onError);
      worker.postMessage(message, transfer);
    });
  }

  async detectLanguage(pcm: Float32Array, prefer: "en" | "hi"): Promise<"en" | "hi"> {
    const scored = await this.scoreLanguage(pcm);
    if (!scored) return prefer;
    return languageFromLidScores(scored, prefer);
  }

  /** Scores only English vs Hindi-family packs so unrelated languages do not steal the pick. */
  async scoreLanguage(pcm: Float32Array): Promise<{ en: number; hi: number } | null> {
    if (!this.#lid || !this.#lidLangs.length) return null;
    const id = ++this.#lidId;
    const copy = pcm.slice();
    const probs = await new Promise<Float32Array | null>((resolve) => {
      this.#lidWait.set(id, resolve);
      this.#lid!.postMessage({ type: "predict", id, x: copy }, [copy.buffer]);
      setTimeout(() => { if (this.#lidWait.delete(id)) resolve(null); }, 2_000);
    });
    if (!probs) return null;
    return lidScoresFromProbs(this.#lidLangs, probs);
  }

  packFor(lang: "en" | "hi") {
    return lang === "hi" ? HI_PACK : EN_PACK;
  }

  sessionLang(lang: "en" | "hi") {
    return lang === "hi" ? "hi" : "en";
  }

  start(lang: "en" | "hi", onEvents: (msg: { ev: AsrEvent[]; committed?: string; partial?: string; reset?: boolean }) => void) {
    const file = this.packFor(lang);
    if (!this.#loaded.has(file)) throw new Error(`pack ${file} not loaded`);
    this.#onEvents = onEvents;
    this.#asr?.postMessage({ type: "start", file, lang: this.sessionLang(lang) });
  }

  /** Restart recognition in another language and replay recent audio (phrase-level code switch). */
  replay(
    lang: "en" | "hi",
    chunks: Float32Array[],
    onEvents: (msg: { ev: AsrEvent[]; committed?: string; partial?: string; reset?: boolean }) => void,
  ) {
    const file = this.packFor(lang);
    if (!this.#loaded.has(file)) throw new Error(`pack ${file} not loaded`);
    this.#onEvents = onEvents;
    const copies = chunks.map((c) => c.slice());
    this.#asr?.postMessage(
      { type: "replay", file, lang: this.sessionLang(lang), chunks: copies, finish: false },
      copies.map((c) => c.buffer),
    );
  }

  push(pcm: Float32Array) {
    this.#asr?.postMessage({ type: "audio", x: pcm }, [pcm.buffer]);
  }

  async stop() {
    if (!this.#asr) return;
    await this.#wait(this.#asr, "stopped", { type: "stop" });
  }

  dispose() {
    this.#asr?.postMessage({ type: "dispose" });
    this.#asr?.terminate();
    this.#lid?.terminate();
    this.#asr = null;
    this.#lid = null;
    this.#ready = false;
    this.#loaded.clear();
  }
}
