import { emitVoiceProgress, getVoiceProgress, subscribeVoiceProgress } from "./progress";
import { AsrEngine } from "./asr-session";
import { TtsEngine, mithiVoice, type TtsChunk } from "./tts-session";

export type VoiceClient = {
  asrReady: boolean;
  ttsReady: boolean;
  ensureAsr: (signal?: AbortSignal) => Promise<void>;
  ensureTts: (signal?: AbortSignal, opts?: { preferEnglish?: boolean }) => Promise<void>;
  /** On-device Speak — Mithi only (Hindi-trained voices for Hindi and English). */
  speak: (text: string, locale: string, speaker: string, opts: {
    onChunk: (chunk: TtsChunk) => void;
    signal?: AbortSignal;
    speed?: number;
  }) => Promise<void>;
  asr: AsrEngine;
  tts: TtsEngine;
  dispose: () => void;
};

let client: VoiceClient | null = null;
let asrBoot: Promise<void> | null = null;
let ttsBoot: Promise<void> | null = null;

function makeClient(): VoiceClient {
  const asr = new AsrEngine();
  const tts = new TtsEngine();
  return {
    get asrReady() { return asr.ready; },
    get ttsReady() { return tts.ready; },
    asr,
    tts,
    async ensureAsr(signal) {
      asrBoot ??= asr.boot(signal).catch((err) => {
        asrBoot = null;
        emitVoiceProgress({ stage: "error", label: String(err?.message || err), feature: "asr", loaded: 0, total: 1 });
        throw err;
      });
      await asrBoot;
    },
    async ensureTts(signal, opts) {
      if (tts.ready) return;
      // Drop a stale resolved boot if the engine was torn down after a crash/timeout.
      ttsBoot ??= tts.boot(signal, opts).catch((err) => {
        ttsBoot = null;
        emitVoiceProgress({ stage: "error", label: String(err?.message || err), feature: "tts", loaded: 0, total: 1 });
        throw err;
      });
      await ttsBoot;
      if (!tts.ready) {
        ttsBoot = null;
        throw new Error("tts not ready");
      }
    },
    async speak(text, locale, speaker, opts) {
      if (!tts.ready) throw new Error("TTS not ready");
      await tts.speak(text, locale, speaker, opts);
    },
    dispose() {
      asr.dispose();
      tts.dispose();
      asrBoot = null;
      ttsBoot = null;
      client = null;
      emitVoiceProgress({ stage: "idle", label: "", feature: "all", loaded: 0, total: 0 });
    },
  };
}

/** Lazy singleton. Import this module only from mic/speak handlers. */
export function getVoiceClient(): VoiceClient {
  return client ?? (client = makeClient());
}

/** Test-only: inject a stub client (or null to clear). */
export function setVoiceClientForTest(next: VoiceClient | null) {
  client = next;
  asrBoot = next ? Promise.resolve() : null;
  ttsBoot = next ? Promise.resolve() : null;
}

export { getVoiceProgress, subscribeVoiceProgress, mithiVoice };

/** Feature detection: WASM + Workers required for on-device voice. */
export function canUseClientVoice() {
  if (typeof window === "undefined") return false;
  if (typeof Worker === "undefined") return false;
  if (typeof WebAssembly === "undefined") return false;
  return true;
}
