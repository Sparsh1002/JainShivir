import { TTS_IDS } from "./manifest";
import { getModelStore } from "./model-store";
import { emitVoiceProgress } from "./progress";

export type TtsChunk = { audio: Float32Array; piece: number; final: boolean };

const MITHI_BASE = "https://huggingface.co/Oomni/mithi-v1-edge/resolve/main/";

/** Map app speakers to Mithi voices. */
export function mithiVoice(speaker: "woman" | "man" | string): string {
  if (speaker === "man" || speaker === "nakul") return "nakul";
  return "jahnavi";
}

export function mithiLang(locale: string): "hi" | "en" {
  return locale.toLowerCase().startsWith("en") ? "en" : "hi";
}

export class TtsEngine {
  #worker: Worker | null = null;
  #ready = false;
  #synthId = 0;
  #pending = new Map<number, {
    onChunk: (chunk: TtsChunk) => void;
    onDone: () => void;
    onError: (err: Error) => void;
  }>();

  get ready() { return this.#ready; }

  async boot(signal?: AbortSignal) {
    if (this.#ready) return;
    const store = getModelStore();
    emitVoiceProgress({ stage: "downloading", label: "Downloading speech voice…", feature: "tts", loaded: 0, total: 1 });
    await store.ensureTts(signal);

    const files: Record<string, ArrayBuffer> = {};
    for (const id of TTS_IDS) {
      const buf = await store.readCached(id);
      if (buf) files[id] = buf.slice(0);
    }

    this.#worker = new Worker("/voice/mithi/worker.mjs", { type: "module" });
    await new Promise<void>((resolve, reject) => {
      const onMessage = (ev: MessageEvent) => {
        const m = ev.data;
        if (m.type === "progress") {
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
      };
      this.#worker!.addEventListener("message", onMessage);
      this.#worker!.addEventListener("error", onError);
      this.#worker!.postMessage({
        type: "init",
        base: MITHI_BASE,
        threads: crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1,
        frontend: true,
        files,
      });
    });

    this.#worker.onmessage = (ev) => {
      const m = ev.data;
      if (m.type === "chunk") {
        this.#pending.get(m.id)?.onChunk({ audio: m.audio, piece: m.piece, final: m.final });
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

    this.#ready = true;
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
      const abort = () => {
        this.#worker?.postMessage({ type: "stop" });
        this.#pending.delete(id);
        reject(new DOMException("Aborted", "AbortError"));
      };
      if (opts.signal?.aborted) return abort();
      opts.signal?.addEventListener("abort", abort, { once: true });
      this.#pending.set(id, {
        onChunk: opts.onChunk,
        onDone: () => { opts.signal?.removeEventListener("abort", abort); resolve(); },
        onError: (err) => { opts.signal?.removeEventListener("abort", abort); reject(err); },
      });
      this.#worker!.postMessage({
        type: "synth",
        id,
        text,
        lang: mithiLang(locale),
        voice: mithiVoice(speaker),
        opts: { speed: opts.speed ?? 1 },
      });
    });
  }

  dispose() {
    this.#worker?.postMessage({ type: "dispose" });
    this.#worker?.terminate();
    this.#worker = null;
    this.#ready = false;
    this.#pending.clear();
  }
}
