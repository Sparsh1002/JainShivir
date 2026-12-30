import { getPreferences } from "./device-preferences";

// Notes as [frequency in hertz, start in seconds]. Made in the browser, so there are no sound files to load.
const sounds = {
  right: [[659, 0], [880, 0.1]],
  wrong: [[330, 0], [262, 0.12]],
  bead: [[1046, 0]],
  complete: [[523, 0], [659, 0.18], [784, 0.36], [1046, 0.54]],
} satisfies Record<string, [number, number][]>;
let audio: AudioContext | null = null;

// A gentle repeating chime after Samayik (or similar). Stops itself after about a minute.
const ringMs = 60_000;
const ringGapMs = 2_400;
let ringUntil = 0;
let ringTimer: ReturnType<typeof setInterval> | null = null;
let ringDone: (() => void) | null = null;

export function play(name: keyof typeof sounds) {
  if (!getPreferences().sound || !("AudioContext" in window)) return;
  try {
    audio ??= new AudioContext();
    void audio.resume();
    const long = name === "complete";
    for (const [frequency, delay] of sounds[name]) {
      const start = audio.currentTime + delay;
      const tone = audio.createOscillator();
      const level = audio.createGain();
      tone.frequency.value = frequency;
      level.gain.setValueAtTime(0.0001, start);
      level.gain.exponentialRampToValueAtTime(name === "bead" ? 0.05 : 0.14, start + 0.015);
      level.gain.exponentialRampToValueAtTime(0.0001, start + (long ? 1.1 : 0.3));
      tone.connect(level).connect(audio.destination);
      tone.start(start);
      tone.stop(start + (long ? 1.2 : 0.35));
    }
  } catch {
    // Sound is a bonus. Nothing depends on it.
  }
}

export function ringing() {
  return ringUntil > Date.now();
}

export function stopRing() {
  if (ringTimer !== null) {
    clearInterval(ringTimer);
    ringTimer = null;
  }
  ringUntil = 0;
  const done = ringDone;
  ringDone = null;
  done?.();
  if ("vibrate" in navigator) navigator.vibrate(0);
}

// Plays the complete chime every few seconds until stopped or the minute is up.
export function ringComplete(onDone?: () => void) {
  stopRing();
  const prefs = getPreferences();
  if (!prefs.sound && !prefs.vibration) return false;
  ringDone = onDone ?? null;
  ringUntil = Date.now() + ringMs;
  const chime = () => {
    if (!ringing()) {
      stopRing();
      return;
    }
    play("complete");
    buzz([80, 120, 80, 120, 160]);
  };
  chime();
  ringTimer = setInterval(chime, ringGapMs);
  return true;
}

// After the phone muted AudioContext behind another app, bring the chime back if time remains.
export function resumeRing() {
  if (!ringing()) return;
  play("complete");
}

// Tells the hand and the ear whether an answer was right.
export function signal(right: boolean) {
  play(right ? "right" : "wrong");
  buzz(right ? 40 : [30, 60, 30]);
}

export function buzz(pattern: number | number[]) {
  if (getPreferences().vibration && "vibrate" in navigator) navigator.vibrate(pattern);
}
