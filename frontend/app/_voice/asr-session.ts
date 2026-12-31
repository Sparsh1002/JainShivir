import { EN_PACK, HI_PACK, type VoiceAssetId } from "./manifest";
import { getModelStore } from "./model-store";
import { emitVoiceProgress } from "./progress";
import { asrWorkerThreads, lidWorkerThreads, voiceThreadBudget } from "./runtime-budget";
import { languageFromLidScores, lidScoresFromProbs } from "./spoken-language";
import { ownCopy, transferList } from "./transfer";
import { voiceMarkEnd, voiceMarkStart } from "./voice-metrics";

export type AsrEvent = {
  type: string;
  words?: { text: string; join?: boolean }[];
  open?: { text: string; join?: boolean }[];
  tail?: { text: string; join?: boolean }[];
  at?: number;
  p?: number;
};

export type AsrEventMessage = {
  ev: AsrEvent[];
  committed?: string;
  partial?: string;
  reset?: boolean;
  session?: number;
};

type WorkerMsg =
  | { type: "ready"; threads: number; isolated: boolean; langs?: string[] }
  | { type: "loaded"; file: string }
  | { type: "started"; lang: string; file: string; session?: number }
  | ({ type: "events" } & AsrEventMessage)
  | { type: "stopped"; session?: number }
  | { type: "disposed" }
  | { type: "error"; text: string }
  | { type: "probs"; id: number; probs: Float32Array | null };

function langsOf(msg: WorkerMsg) {
  return msg.type === "ready" ? msg.langs ?? [] : [];
}

function pickWasm(relaxed: ArrayBuffer | null | undefined, plain: ArrayBuffer | null | undefined) {
  if (relaxed && WebAssembly.validate(new Uint8Array(relaxed))) return relaxed;
  if (plain) return plain;
  throw new Error("TinyASR wasm missing");
}

function helperSource() {
  return fetch("/voice/asr/helper.js").then((r) => r.text());
}

function fromMap(map: Map<VoiceAssetId, ArrayBuffer>, id: VoiceAssetId) {
  return map.get(id) ?? null;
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
  #session = 0;
  #onEvents: ((msg: AsrEventMessage) => void) | null = null;

  get ready() { return this.#ready; }
  get packs() { return this.#loaded; }
  get session() { return this.#session; }

  async boot(signal?: AbortSignal) {
    if (this.#ready) return;
    voiceMarkStart("asr-boot");
    const store = getModelStore();
    emitVoiceProgress({ stage: "downloading", label: "Downloading speech recognition…", feature: "asr", loaded: 0, total: 1 });
    const assets = await store.ensureAsr("both", signal);
    const wasm = pickWasm(fromMap(assets, "tinyasr-relaxed.wasm"), fromMap(assets, "tinyasr.wasm"));
    const mt = (() => {
      try {
        return pickWasm(fromMap(assets, "tinyasr-mt-relaxed.wasm"), fromMap(assets, "tinyasr-mt.wasm"));
      } catch {
        return null;
      }
    })();
    const lid = fromMap(assets, "tinylid.bin");
    const vad = fromMap(assets, "silero_vad.onnx");
    if (!lid || !vad) throw new Error("ASR core assets missing");

    this.#helper = await helperSource();
    const budget = voiceThreadBudget();
    const asrThreads = asrWorkerThreads(budget);
    const lidThreads = lidWorkerThreads(budget);

    // Separate owned copies for ASR vs LID — same bytes must not be transferred twice.
    const wasmAsr = ownCopy(wasm);
    const wasmLid = ownCopy(wasm);
    const vadBuf = ownCopy(vad);
    const lidBuf = ownCopy(lid);
    const mtAsr = mt ? ownCopy(mt) : null;
    const mtLid = mt ? ownCopy(mt) : null;

    const asr = new Worker("/voice/asr/asr.worker.js");
    const lidWorker = new Worker("/voice/asr/lid.worker.js");
    this.#asr = asr;
    this.#lid = lidWorker;

    try {
      await Promise.all([
        this.#wait(asr, "ready", {
          type: "init",
          wasm: wasmAsr,
          mt: mtAsr,
          vad: vadBuf,
          threads: asrThreads,
          helper: this.#helper,
        }, transferList(wasmAsr, vadBuf, mtAsr)),
        this.#wait(lidWorker, "ready", {
          type: "init",
          wasm: wasmLid,
          mt: mtLid,
          model: lidBuf,
          threads: lidThreads,
          helper: this.#helper,
        }, transferList(wasmLid, lidBuf, mtLid)).then((msg) => {
          this.#lidLangs = langsOf(msg);
        }),
      ]);

      asr.onmessage = (ev) => {
        const m = ev.data as WorkerMsg;
        if (m.type === "events") {
          if (m.session != null && m.session !== this.#session) return;
          this.#onEvents?.(m);
        }
        if (m.type === "error") console.warn("[asr]", m.text);
      };
      lidWorker.onmessage = (ev) => {
        const m = ev.data as WorkerMsg;
        if (m.type === "probs") this.#lidWait.get(m.id)?.(m.probs);
        if (m.type === "error") console.warn("[lid]", m.text);
      };

      for (const pack of [EN_PACK, HI_PACK] as const) {
        const buf = fromMap(assets, pack);
        if (!buf) continue;
        const owned = ownCopy(buf);
        await this.#wait(asr, "loaded", { type: "model", file: pack, buf: owned }, transferList(owned));
        this.#loaded.add(pack);
      }
      this.#ready = true;
      voiceMarkEnd("asr-boot");
      emitVoiceProgress({ stage: "ready", label: "Speech recognition ready", feature: "asr", loaded: 1, total: 1 });
    } catch (err) {
      this.#tearDownWorkers();
      throw err;
    }
  }

  #tearDownWorkers() {
    try { this.#asr?.terminate(); } catch { /* */ }
    try { this.#lid?.terminate(); } catch { /* */ }
    this.#asr = null;
    this.#lid = null;
    this.#ready = false;
    this.#loaded.clear();
    this.#onEvents = null;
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

  start(lang: "en" | "hi", onEvents: (msg: AsrEventMessage) => void) {
    const file = this.packFor(lang);
    if (!this.#loaded.has(file)) throw new Error(`pack ${file} not loaded`);
    this.#session += 1;
    const session = this.#session;
    this.#onEvents = onEvents;
    this.#asr?.postMessage({ type: "start", file, lang: this.sessionLang(lang), session });
    return session;
  }

  /** Restart recognition in another language and replay recent audio (phrase-level code switch). */
  replay(
    lang: "en" | "hi",
    chunks: Float32Array[],
    onEvents: (msg: AsrEventMessage) => void,
  ) {
    const file = this.packFor(lang);
    if (!this.#loaded.has(file)) throw new Error(`pack ${file} not loaded`);
    this.#session += 1;
    const session = this.#session;
    this.#onEvents = onEvents;
    const copies = chunks.map((c) => c.slice());
    this.#asr?.postMessage(
      { type: "replay", file, lang: this.sessionLang(lang), chunks: copies, finish: false, session },
      copies.map((c) => c.buffer),
    );
    return session;
  }

  push(pcm: Float32Array) {
    this.#asr?.postMessage({ type: "audio", x: pcm, session: this.#session }, [pcm.buffer]);
  }

  async stop() {
    if (!this.#asr) return;
    await this.#wait(this.#asr, "stopped", { type: "stop", session: this.#session });
  }

  dispose() {
    const asr = this.#asr;
    const lid = this.#lid;
    this.#asr = null;
    this.#lid = null;
    this.#ready = false;
    this.#loaded.clear();
    this.#onEvents = null;
    try { asr?.postMessage({ type: "dispose" }); } catch { /* */ }
    // Allow the dispose handler a tick before terminate.
    queueMicrotask(() => {
      try { asr?.terminate(); } catch { /* */ }
      try { lid?.terminate(); } catch { /* */ }
    });
  }
}
