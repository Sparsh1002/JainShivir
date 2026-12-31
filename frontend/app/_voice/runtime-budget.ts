/** Shared WASM helper-thread budget so ASR, LID, and Mithi do not each take the full core count. */

export type VoiceThreadBudget = {
  isolated: boolean;
  cores: number;
  mobile: boolean;
  /** TinyASR recognizer helper threads (excluding the primary worker). */
  asrHelpers: number;
  /** TinyLID helpers — stays low when cores are contested. */
  lidHelpers: number;
  /** ORT decoder worker threads requested for Mithi. */
  ttsThreads: number;
};

function isMobileUa(ua: string) {
  return /Android|iPhone|iPad|iPod/i.test(ua);
}

/**
 * Cap helper threads from hardwareConcurrency and isolation.
 * Without cross-origin isolation, SharedArrayBuffer is unavailable → all 1.
 */
export function voiceThreadBudget(
  opts: {
    isolated?: boolean;
    cores?: number;
    userAgent?: string;
  } = {},
): VoiceThreadBudget {
  const isolated = opts.isolated ?? (typeof crossOriginIsolated !== "undefined" && crossOriginIsolated);
  const cores = Math.max(1, opts.cores ?? (typeof navigator !== "undefined" ? navigator.hardwareConcurrency || 2 : 2));
  const mobile = isMobileUa(opts.userAgent ?? (typeof navigator !== "undefined" ? navigator.userAgent : ""));

  if (!isolated) {
    return { isolated: false, cores, mobile, asrHelpers: 0, lidHelpers: 0, ttsThreads: 1 };
  }

  // Total helper slots across engines (primary workers are separate).
  const pool = Math.max(1, Math.min(mobile ? 3 : 5, cores - 1));
  // Prefer ASR when contested; LID stays single-threaded; TTS decoder takes the rest (at least 1).
  const asrHelpers = Math.min(mobile ? 1 : 2, Math.max(1, pool - 2));
  const lidHelpers = 0;
  const ttsThreads = Math.max(1, Math.min(mobile ? 2 : 3, pool - asrHelpers));
  return { isolated: true, cores, mobile, asrHelpers, lidHelpers, ttsThreads };
}

/** TinyASR / TinyLID `threads` argument = helpers + primary lane. */
export function asrWorkerThreads(budget: VoiceThreadBudget = voiceThreadBudget()) {
  return budget.asrHelpers + 1;
}

export function lidWorkerThreads(budget: VoiceThreadBudget = voiceThreadBudget()) {
  return budget.lidHelpers + 1;
}

export function ttsDecoderThreads(budget: VoiceThreadBudget = voiceThreadBudget()) {
  return budget.ttsThreads;
}
