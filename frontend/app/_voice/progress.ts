export type VoiceProgress = {
  stage: "idle" | "checking" | "downloading" | "loading" | "ready" | "error";
  label: string;
  detail: string;
  loaded: number;
  total: number;
  feature: "asr" | "tts" | "all";
  /** 0..1 overall, including load phase after download. */
  fraction: number;
};

type Listener = (progress: VoiceProgress) => void;

const listeners = new Set<Listener>();
let current: VoiceProgress = {
  stage: "idle", label: "", detail: "", loaded: 0, total: 0, feature: "all", fraction: 0,
};

export function getVoiceProgress() {
  return current;
}

export function subscribeVoiceProgress(listener: Listener) {
  listeners.add(listener);
  listener(current);
  return () => { listeners.delete(listener); };
}

export function emitVoiceProgress(next: Partial<VoiceProgress> & Pick<VoiceProgress, "stage">) {
  const loaded = next.loaded ?? current.loaded;
  const total = next.total ?? current.total;
  let fraction = next.fraction;
  if (fraction === undefined) {
    if (next.stage === "ready") fraction = 1;
    else if (next.stage === "loading") fraction = Math.min(0.97, total ? 0.85 + 0.12 * (loaded / Math.max(total, 1)) : 0.9);
    else if (next.stage === "checking") fraction = 0.02;
    else if (total > 0) fraction = Math.min(0.85, loaded / total);
    else fraction = current.fraction;
  }
  current = { ...current, ...next, loaded, total, fraction };
  listeners.forEach((listener) => listener(current));
}
