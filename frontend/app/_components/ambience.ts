import { useSyncExternalStore } from "react";
import { navkar } from "../_i18n/navkar";
import type { MusicChoice } from "./device-boot";
import { getPreferences } from "./device-preferences";
import { restoreSamayik, samayikKey } from "./samayik";
import { loadRecorded, speak, stopSpeaking, unlockSpeech, whenVoicesLoad } from "./speech";

type Music = Exclude<MusicChoice, "off">;
const played = "shivir-music-played";
const lengths: Record<Music, number> = { tune: 34, navkar: 110 };
// Seconds for the four plucked notes of the drone, and how often they come in one Navkar drone.
const droneRound = 4.4;
const droneRounds = Math.ceil((lengths.navkar - 5) / droneRound);
let playing: { kind: Music; stop: () => void } | null = null;
// Music belongs to the sign-in page and Home only.
let allowed = true;
let stops = 0;
const listeners = new Set<() => void>();

function setPlaying(next: typeof playing) {
  playing = next;
  for (const listener of listeners) listener();
}
function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => { listeners.delete(onChange); };
}
export const useMusic = () => useSyncExternalStore(subscribe, () => playing?.kind ?? null, () => null);

// Original music, made note by note in the browser, so there is nothing to license or download.
// A soft drone on Sa and Pa, with a slow five-note melody (Sa Re Ga Pa Dha) that settles back on Sa.
const sa = 138.59;
const melody: [semitones: number, start: number, hold: number][] = [
  [12, 2.5, 4], [14, 5.5, 3.5], [16, 8, 5], [19, 12, 4.5], [21, 15.5, 3], [19, 17.5, 5], [16, 21.5, 4], [14, 24.5, 3], [12, 26.5, 6],
];
const pitch = (semitones: number) => sa * 2 ** (semitones / 12);

// A short decaying noise burst gives the sound of a large, quiet hall.
function hall(context: BaseAudioContext) {
  const seconds = 3.2;
  const buffer = context.createBuffer(2, context.sampleRate * seconds, context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const samples = buffer.getChannelData(channel);
    for (let index = 0; index < samples.length; index++) samples[index] = (Math.random() * 2 - 1) * (1 - index / samples.length) ** 3.2;
  }
  const reverb = context.createConvolver();
  reverb.buffer = buffer;
  return reverb;
}

function note(context: BaseAudioContext, output: AudioNode, frequency: number, start: number, hold: number, volume: number, attack: number) {
  for (const [multiple, share] of [[1, 1], [2.001, 0.22], [3, 0.06]]) {
    const tone = context.createOscillator();
    const level = context.createGain();
    tone.frequency.value = frequency * multiple;
    level.gain.setValueAtTime(0, start);
    level.gain.linearRampToValueAtTime(volume * share, start + attack);
    level.gain.setTargetAtTime(0, start + attack, hold / 3);
    tone.connect(level).connect(output);
    tone.start(start);
    tone.stop(start + attack + hold * 2);
  }
}

function compose(context: BaseAudioContext, kind: Music = "tune", begin = context.currentTime + 0.05) {
  const length = lengths[kind];
  const loudness = kind === "tune" ? 0.5 : 0.26;
  const master = context.createGain();
  const soften = context.createBiquadFilter();
  const dry = context.createGain();
  const wet = context.createGain();
  const bus = context.createGain();
  soften.type = "lowpass";
  soften.frequency.value = 1_900;
  dry.gain.value = 0.6;
  wet.gain.value = 0.5;
  bus.connect(dry).connect(soften);
  bus.connect(hall(context)).connect(wet).connect(soften);
  soften.connect(master).connect(context.destination);
  master.gain.setValueAtTime(0, begin);
  master.gain.linearRampToValueAtTime(loudness, begin + 3);
  master.gain.setValueAtTime(loudness, begin + length - 7);
  master.gain.linearRampToValueAtTime(0, begin + length);

  // Plucked like a tanpura: Pa, Sa, Sa, low Sa.
  for (let round = 0; round * droneRound < length - 5; round++) {
    [7, 12, 12, 0].forEach((semitones, index) => note(context, bus, pitch(semitones), begin + round * droneRound + index * 1.1, 3.4, semitones ? 0.1 : 0.16, 0.05));
  }
  if (kind === "tune") for (const [semitones, start, hold] of melody) note(context, bus, pitch(semitones + 12), begin + start, hold, 0.13, 0.35);
  return { master, length };
}

// A soft tanpura under a verse, while it is recited. Returns the way to end it.
export function playTanpura() {
  if (!getPreferences().tanpura || !("AudioContext" in window)) return () => {};
  try {
    const context = new AudioContext();
    const parts: GainNode[] = [];
    let timer = 0;
    // A repeated Navkar can last longer than one drone. The next one takes over on the beat, without a break.
    const lay = (begin: number) => {
      const { master } = compose(context, "navkar", begin);
      master.gain.cancelScheduledValues(0);
      master.gain.setValueAtTime(parts.length ? 0.2 : 0, begin);
      master.gain.linearRampToValueAtTime(0.2, begin + 1.2);
      parts.splice(0, parts.length - 1);
      parts.push(master);
      timer = window.setTimeout(() => lay(begin + droneRounds * droneRound), (begin - context.currentTime + (droneRounds - 1) * droneRound) * 1_000);
    };
    lay(context.currentTime + 0.05);
    context.resume().catch(() => {});
    return () => {
      window.clearTimeout(timer);
      const end = context.currentTime;
      for (const { gain } of parts) {
        gain.cancelScheduledValues(end);
        gain.setTargetAtTime(0, end, 0.5);
      }
      window.setTimeout(() => void context.close(), 2_200);
    };
  } catch {
    return () => {};
  }
}

export function stopMusic() {
  stops++;
  const current = playing;
  if (!current) return;
  // Cleared first, because stopping the mantra's voice calls this again.
  setPlaying(null);
  current.stop();
}

// Called whenever the open page changes. Leaving Home stops the music.
export function allowMusic(here: boolean) {
  allowed = here;
  if (!here) stopMusic();
}

// The mantra is recited over the drone by the voice the person chose.
export function playMusic(kind: MusicChoice = getPreferences().music) {
  stopMusic();
  if (kind === "off" || !("AudioContext" in window)) return;
  try {
    const context = new AudioContext();
    const { master, length } = compose(context, kind);
    // Rejected when the music is stopped before it could start.
    context.resume().catch(() => {});
    // Phones only allow speech that starts straight after a touch, so the voice does not wait for the drone.
    if (kind === "navkar") speak(navkar, { locale: "hi", rate: 0.95, onEnd: () => stopMusic() });
    const timer = window.setTimeout(() => stopMusic(), (length + 1) * 1_000);
    setPlaying({
      kind,
      stop() {
        window.clearTimeout(timer);
        if (kind === "navkar") stopSpeaking();
        const now = context.currentTime;
        master.gain.cancelScheduledValues(now);
        master.gain.setTargetAtTime(0, now, 0.18);
        window.setTimeout(() => void context.close(), 900);
      },
    });
  } catch {
    // Music is a bonus. Nothing depends on it.
  }
}

// Browsers allow sound only after a touch, so the music waits for the first one. It plays once each time the app is opened.
export function armMusic() {
  // Loaded early, so the first touch on any Listen button can start at once.
  whenVoicesLoad(() => {});
  loadRecorded().catch(() => {});
  const hide = () => { if (document.visibilityState === "hidden") stopMusic(); };
  document.addEventListener("visibilitychange", hide);
  const wanted = () => {
    try {
      return getPreferences().music !== "off" && !sessionStorage.getItem(played) && !Object.keys(localStorage).some((key) => key.startsWith(samayikKey) && restoreSamayik(localStorage.getItem(key), Date.now()));
    } catch {
      return false;
    }
  };
  const leave = () => {
    document.removeEventListener("click", begin, true);
    document.removeEventListener("keydown", begin, true);
  };
  // Runs before the touched button does its work, so a verse or video it starts is noticed below.
  function begin() {
    leave();
    const before = stops;
    if (getPreferences().music === "navkar") unlockSpeech();
    // The touch may have switched the music off, started it, begun a Samayik, or opened another page, which should stay quiet.
    window.setTimeout(() => whenVoicesLoad(() => {
      if (!wanted() || !allowed || playing || stops !== before) return;
      sessionStorage.setItem(played, "1");
      playMusic();
    }), 250);
  }
  if (wanted()) {
    document.addEventListener("click", begin, true);
    document.addEventListener("keydown", begin, true);
  }
  return () => {
    leave();
    document.removeEventListener("visibilitychange", hide);
    stopMusic();
  };
}
