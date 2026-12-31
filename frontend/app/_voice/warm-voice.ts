import { allVoiceAssetIds, clearVoiceReadyFlag, clearVoiceSkipFlag, getModelStore, writeVoiceReadyFlag } from "./model-store";
import { emitVoiceProgress } from "./progress";
import { canUseClientVoice, getVoiceClient } from "./voice-client";

let warming: Promise<boolean> | null = null;
let lastFailAt = 0;
const RETRY_AFTER = 45_000;

/**
 * Download ASR+TTS packs in parallel and boot both engines.
 * Safe to call often — shares one in-flight promise. Returns true when voice is usable.
 */
export function warmVoiceModels(signal?: AbortSignal): Promise<boolean> {
  if (!canUseClientVoice()) return Promise.resolve(false);
  if (warming) return warming;
  const sinceFail = Date.now() - lastFailAt;
  if (lastFailAt && sinceFail < RETRY_AFTER) return Promise.resolve(false);

  warming = (async () => {
    try {
      const store = getModelStore();
      // Size-check first. Only fetch missing / undersized files; intact packs stay offline.
      if (!(await store.isComplete())) {
        const missing = await store.missing(allVoiceAssetIds());
        if (signal?.aborted) return false;
        if (missing.length > 0) {
          emitVoiceProgress({
            stage: "downloading",
            label: "Downloading voice models…",
            detail: "In the background",
            feature: "all",
            loaded: 0,
            total: 1,
          });
          await store.ensureAll(signal, true);
          if (signal?.aborted) return false;
        }
      }
      const client = getVoiceClient();
      // Prefetch English phoneme pack — bilingual Speak (en + hi) stays hot after warm.
      const ttsOpts = { preferEnglish: true };
      try {
        await Promise.all([client.ensureAsr(signal), client.ensureTts(signal, ttsOpts)]);
      } catch {
        // Boot failed (often a corrupt file) — wipe ready flag, re-fetch from network, retry once.
        clearVoiceReadyFlag();
        await store.ensureAll(signal, true);
        if (signal?.aborted) return false;
        await Promise.all([client.ensureAsr(signal), client.ensureTts(signal, ttsOpts)]);
      }
      if (signal?.aborted) return false;
      if (client.asrReady && client.ttsReady) {
        writeVoiceReadyFlag();
        clearVoiceSkipFlag();
        emitVoiceProgress({ stage: "ready", label: "Ready", detail: "", feature: "all", fraction: 1 });
        lastFailAt = 0;
        return true;
      }
      return false;
    } catch (err) {
      lastFailAt = Date.now();
      const message = err instanceof Error ? err.message : String(err);
      emitVoiceProgress({ stage: "error", label: "Could not finish downloading", detail: message, feature: "all" });
      return false;
    } finally {
      warming = null;
    }
  })();

  return warming;
}

export function voiceWarmInFlight() {
  return warming;
}

/** Test helper. */
export function resetVoiceWarmForTest() {
  warming = null;
  lastFailAt = 0;
}
