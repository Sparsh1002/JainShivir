/** Lightweight Performance marks for voice boot / ASR / TTS. No network; safe in production. */

const PREFIX = "jain-voice:";

export type VoiceMetricName =
  | "asr-boot"
  | "tts-boot"
  | "asr-first-partial"
  | "asr-stop-to-final"
  | "tts-ttfa"
  | "tts-synth";

function mark(name: string) {
  try {
    performance.mark(PREFIX + name);
  } catch { /* */ }
}

function measure(name: VoiceMetricName, start: string, end: string) {
  try {
    const measureName = PREFIX + name;
    performance.measure(measureName, PREFIX + start, PREFIX + end);
    const entries = performance.getEntriesByName(measureName);
    const last = entries[entries.length - 1];
    return last?.duration ?? null;
  } catch {
    return null;
  }
}

export function voiceMarkStart(name: VoiceMetricName) {
  mark(`${name}:start`);
}

export function voiceMarkEnd(name: VoiceMetricName) {
  mark(`${name}:end`);
  return measure(name, `${name}:start`, `${name}:end`);
}

export function voiceMarkInstant(name: string) {
  mark(name);
}

/** Recent voice measures for diagnostics (dev tools / optional dump). */
export function readVoiceMetrics() {
  try {
    return performance.getEntriesByType("measure")
      .filter((e) => e.name.startsWith(PREFIX))
      .map((e) => ({ name: e.name.slice(PREFIX.length), ms: Math.round(e.duration) }));
  } catch {
    return [];
  }
}
