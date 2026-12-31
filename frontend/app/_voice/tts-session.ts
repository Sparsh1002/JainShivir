import { TTS_IDS } from "./manifest";
import { getModelStore } from "./model-store";
import { emitVoiceProgress } from "./progress";
import { ttsDecoderThreads, voiceThreadBudget } from "./runtime-budget";
import { prepareSpeakText, resolveSpeakLang } from "./speak-lexicon";
import { ownCopy, transferList } from "./transfer";
import { voiceMarkEnd, voiceMarkStart } from "./voice-metrics";

export type TtsChunk = { audio: Float32Array; piece: number; final: boolean };

const MITHI_BASE = "https://huggingface.co/Oomni/mithi-v1-edge/resolve/main/";
const BOOT_TIMEOUT_MS = 90_000;
const SYNTH_TIMEOUT_MS = 45_000;

/** Map app speakers to Mithi voices (picked for Hindi + Indian English intelligibility). */
export function mithiVoice(speaker: "woman" | "man" | string): string {
  if (speaker === "man" || speaker === "nakul" || speaker === "satvik") return "satvik";
  return "malini";
}

/** Route Mithi to English or Hindi G2P from locale + spoken text script. */
export function mithiLang(locale: string, text = ""): "hi" | "en" {
  return resolveSpeakLang(locale, text);
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string, signal?: AbortSignal): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = window.setTimeout(() => reject(new Error(`${label} timed out`)), ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (value) => { window.clearTimeout(timer); signal?.removeEventListener("abort", onAbort); resolve(value); },
      (err) => { window.clearTimeout(timer); signal?.removeEventListener("abort", onAbort); reject(err); },
    );
  });
}

export class TtsEngine {
  #worker: Worker | null = null;
  #ready = false;
  #synthId = 0;
  #pending = new Map<number, {
    onChunk: (chunk: TtsChunk) => void;
    onDone: () => void;
    onError: (err: Error) => void;
    touch: () => void;
  }>();

  get ready() { return this.#ready; }

  async boot(signal?: AbortSignal, opts?: { preferEnglish?: boolean }) {
    if (this.#ready) return;
    voiceMarkStart("tts-boot");
    const store = getModelStore();
    emitVoiceProgress({ stage: "downloading", label: "Downloading speech voice…", feature: "tts", loaded: 0, total: 1 });
    const assets = await withTimeout(store.ensureTts(signal), BOOT_TIMEOUT_MS, "TTS download", signal);

    const files: Record<string, ArrayBuffer> = {};
    const transfers: ArrayBuffer[] = [];
    for (const id of TTS_IDS) {
      const buf = assets.get(id);
      if (!buf) continue;
      const owned = ownCopy(buf);
      files[id] = owned;
      transfers.push(owned);
    }

    this.#worker = new Worker("/voice/mithi/worker.mjs", { type: "module" });
    try {
      await withTimeout(new Promise<void>((resolve, reject) => {
        let lastProgress = Date.now();
        const onMessage = (ev: MessageEvent) => {
          const m = ev.data;
          if (m.type === "progress") {
            lastProgress = Date.now();
            emitVoiceProgress({
              stage: "downloading",
              label: m.stage || "Downloading speech voice…",
              loaded: m.loaded ?? 0,
              total: m.total ?? 1,
              feature: "tts",
            });
          } else if (m.type === "ready") {
            cleanup();
            resolve();
          } else if (m.type === "error") {
            cleanup();
            reject(new Error(m.message));
          }
        };
        const onError = (err: ErrorEvent) => { cleanup(); reject(err.error ?? new Error(err.message)); };
        const cleanup = () => {
          this.#worker?.removeEventListener("message", onMessage);
          this.#worker?.removeEventListener("error", onError);
          window.clearInterval(watchdog);
        };
        // Inactivity watchdog: progress messages keep the boot alive.
        const watchdog = window.setInterval(() => {
          if (Date.now() - lastProgress > BOOT_TIMEOUT_MS) {
            cleanup();
            reject(new Error("TTS boot timed out"));
          }
        }, 2_000);
        this.#worker!.addEventListener("message", onMessage);
        this.#worker!.addEventListener("error", onError);
        this.#worker!.postMessage({
          type: "init",
          base: MITHI_BASE,
          threads: ttsDecoderThreads(voiceThreadBudget()),
          frontend: true,
          files,
          preferEnglish: !!opts?.preferEnglish,
          localFiles: true,
        }, transferList(...transfers));
      }), BOOT_TIMEOUT_MS + 5_000, "TTS boot", signal);
    } catch (err) {
      this.#tearDownWorker();
      throw err;
    }

    this.#worker.onmessage = (ev) => {
      const m = ev.data;
      if (m.type === "chunk") {
        const pending = this.#pending.get(m.id);
        pending?.touch();
        pending?.onChunk({ audio: m.audio, piece: m.piece, final: m.final });
      } else if (m.type === "done") {
        const pending = this.#pending.get(m.id);
        this.#pending.delete(m.id);
        pending?.onDone();
      } else if (m.type === "error") {
        const pending = this.#pending.get(m.id);
        this.#pending.delete(m.id);
        pending?.onError(new Error(m.message));
      }
    };
    this.#worker.onerror = () => {
      this.#failAll(new Error("TTS worker crashed"));
      this.#tearDownWorker();
    };

    this.#ready = true;
    voiceMarkEnd("tts-boot");
    emitVoiceProgress({ stage: "ready", label: "Speech voice ready", feature: "tts", loaded: 1, total: 1 });
  }

  speak(text: string, locale: string, speaker: string, opts: {
    onChunk: (chunk: TtsChunk) => void;
    signal?: AbortSignal;
    speed?: number;
  }): Promise<void> {
    if (!this.#worker || !this.#ready) return Promise.reject(new Error("TTS not ready"));
    const id = ++this.#synthId;
    return new Promise((resolve, reject) => {
      let lastChunk = Date.now();
      const touch = () => { lastChunk = Date.now(); };
      const watchdog = window.setInterval(() => {
        if (Date.now() - lastChunk > SYNTH_TIMEOUT_MS) {
          cleanup();
          this.#pending.delete(id);
          this.#failAll(new Error("TTS synth timed out"));
          this.#tearDownWorker();
          reject(new Error("TTS synth timed out"));
        }
      }, 1_000);
      const cleanup = () => {
        window.clearInterval(watchdog);
        opts.signal?.removeEventListener("abort", abort);
      };
      const abort = () => {
        cleanup();
        this.#worker?.postMessage({ type: "stop" });
        this.#pending.delete(id);
        reject(new DOMException("Aborted", "AbortError"));
      };
      if (opts.signal?.aborted) return abort();
      opts.signal?.addEventListener("abort", abort, { once: true });
      this.#pending.set(id, {
        onChunk: opts.onChunk,
        touch,
        onDone: () => { cleanup(); resolve(); },
        onError: (err) => { cleanup(); reject(err); },
      });
      const lang = mithiLang(locale, text);
      this.#worker!.postMessage({
        type: "synth",
        id,
        // Lexicon only — no second model. Fixes Latin Jain/Hindi words inside English.
        text: prepareSpeakText(text, locale, lang),
        lang,
        voice: mithiVoice(speaker),
        // Slightly steadier for English eSpeak → Indic voices; Hindi stays natural at 1×.
        opts: { speed: (opts.speed ?? 1) * (lang === "en" ? 0.96 : 1) },
      });
    });
  }

  #failAll(err: Error) {
    for (const pending of this.#pending.values()) pending.onError(err);
    this.#pending.clear();
  }

  #tearDownWorker() {
    const worker = this.#worker;
    this.#worker = null;
    this.#ready = false;
    try { worker?.postMessage({ type: "dispose" }); } catch { /* */ }
    queueMicrotask(() => { try { worker?.terminate(); } catch { /* */ } });
  }

  dispose() {
    this.#failAll(new DOMException("Aborted", "AbortError"));
    this.#tearDownWorker();
  }
}
