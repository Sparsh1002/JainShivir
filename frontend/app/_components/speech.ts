import { useSyncExternalStore } from "react";
import { getPreferences } from "./device-preferences";
import { sessionFetch } from "../api-url";
import { NoVoice, playStream, receive, retryAfter, whole, type LiveSound } from "./live-sound";
import type { Speaker } from "./teacher";
import { bestVoice, fittingVoice, indianVoices, joinRecorded, livePieces, soundFile, speechParts, voiceKey } from "./voices";

// Phones keep these files for a year, so new recordings need a new folder name. make-voice.mjs and the test use it too.
export const recordings = "/audio/v5";

const none: SpeechSynthesisVoice[] = [];
const pace = { slow: 0.84, normal: 1, fast: 1.2 };
let player: HTMLAudioElement | null = null;
let recorded: Promise<Record<string, string>> | null = null;
let files: Record<string, string> | null = null;
let unlocked = false;
let ending: (() => void) | null = null;
let known = none;
let run = 0;
let live = false;
let asking: AbortController | null = null;
let context: AudioContext | null = null;
let endStream: (() => void) | null = null;
let own: Speaker = "man";

// The automatic choice for verses and other readings: the same voice as the person's teacher (use-teacher.ts).
export function setOwnVoice(voice: Speaker) {
  own = voice;
}

// True when the server has a natural voice for text that was never recorded, such as AI answers.
export function setLiveVoice(on: boolean) {
  live = on;
}

export const canSpeak = () => typeof window !== "undefined" && "speechSynthesis" in window;

// Browsers load their voices after the page, and say so with an event.
function subscribe(onChange: () => void) {
  if (!canSpeak()) return () => {};
  const refresh = () => { known = window.speechSynthesis.getVoices(); onChange(); };
  refresh();
  window.speechSynthesis.addEventListener("voiceschanged", refresh);
  return () => window.speechSynthesis.removeEventListener("voiceschanged", refresh);
}
export const useVoices = () => useSyncExternalStore(subscribe, () => known, () => none);

function findVoice(locale: string) {
  return canSpeak() ? bestVoice(window.speechSynthesis.getVoices(), locale, getPreferences().voice) : undefined;
}

// The voice list can arrive a moment after the page. Waits for it, but not for long.
export function whenVoicesLoad(then: () => void) {
  if (!canSpeak() || window.speechSynthesis.getVoices().length) return then();
  const timer = window.setTimeout(done, 1_500);
  function done() {
    window.clearTimeout(timer);
    window.speechSynthesis.removeEventListener("voiceschanged", done);
    then();
  }
  window.speechSynthesis.addEventListener("voiceschanged", done);
}

export function stopSpeaking() {
  const done = ending;
  ending = null;
  run++;
  asking?.abort();
  asking = null;
  player?.pause();
  endStream?.();
  endStream = null;
  if (canSpeak()) window.speechSynthesis.cancel();
  done?.();
}

// iPhones let a player make sound later only if it first played during a touch.
export function unlockSpeech() {
  player ??= new Audio();
  if (live && !context && canStream()) {
    // The voice's own rate, so the parts of a sentence join without a click.
    try { context = new AudioContext({ sampleRate: 24_000 }); } catch { /* The player does it alone. */ }
  }
  if (context?.state !== "running") context?.resume().catch(() => undefined);
  if (unlocked) return;
  unlocked = true;
  player.src = "/audio/quiet.wav";
  // Another sound may take its place at once. Only a refusal means that a touch is still needed.
  player.play().catch((error: unknown) => { if (error instanceof DOMException && error.name === "NotAllowedError") unlocked = false; });
}

// Joined parts need this kind of sound. An older iPhone would mute it together with the ringer, so there the player waits for whole sentences.
type Session = Navigator & { audioSession?: { type: string } };
function canStream() {
  if (typeof AudioContext === "undefined") return false;
  const apple = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.userAgent.includes("Mac") && navigator.maxTouchPoints > 1);
  return !apple || Boolean((navigator as Session).audioSession);
}

// Lends the one player, for sound that is followed line by line. Any other speech takes it back, and onEnd says so.
export function borrowPlayer(onEnd: () => void) {
  stopSpeaking();
  const mine = run;
  ending = onEnd;
  unlockSpeech();
  const audio = player as HTMLAudioElement;
  audio.onended = audio.onerror = null;
  const held = () => mine === run;
  return { audio, held, release: () => { if (held()) stopSpeaking(); } };
}

// onStart runs when the first sound plays. onWait says when a voice that is made on the server falls behind, and when it goes on.
// onEnd runs once, when the speech finishes or when anything else stops it.
// "speaker" is set for a teacher in the chat, who never speaks with the other voice, whatever Settings say.
type Speech = { locale: string; speaker?: Speaker; rate?: number; gap?: number; onStart?: () => void; onWait?: (waiting: boolean) => void; onEnd?: () => void };

// The app brings its own Indian voices for all of its fixed text, so every phone sounds the same.
export function loadRecorded() {
  recorded ??= import("../_i18n/recorded.json").then((file) => files = file.default as Record<string, string>).catch((error: unknown) => {
    // Offline, for example. The next try loads it again.
    recorded = null;
    throw error;
  });
  return recorded;
}

// Speaks one part after another.
export function speak(parts: string[], speech: Speech) {
  stopSpeaking();
  const mine = run;
  ending = speech.onEnd ?? null;
  const { voice } = getPreferences();
  // A device voice chosen for another language does not count here.
  if (!speech.speaker && ownsVoice(voice, speech.locale)) return speakOnDevice(parts, speech, mine);
  const start = (index: Record<string, string>) => {
    if (mine !== run) return;
    const speaker = speech.speaker ?? speakerFor(voice);
    const whole = joinRecorded(parts, index);
    const found = whole.map((part) => soundFile(index[voiceKey(part)], speaker));
    if (found.every(Boolean)) playSounds(found.map((file) => `${recordings}/${file}.mp3`), whole, speech, mine);
    else if (live) playLive(parts, speech, speaker, mine);
    else speakOnDevice(parts, speech, mine);
  };
  // Starting straight away keeps the sound inside the touch, which phones insist on.
  if (files) return start(files);
  unlockSpeech();
  loadRecorded().then(start, () => { if (mine === run) speakOnDevice(parts, speech, mine); });
}

// The server makes four sentences at once, and browsers open six connections at most. The rest of the app needs one too.
const together = 5;
// A sentence may take long. The server gives up by itself when the voice stands still.
const longestSentence = 300_000;

const speakerFor = (voice: string) => voice === "man" || voice === "woman" ? voice : own;
export const speakerNow = () => speakerFor(getPreferences().voice);
// A prayer's recording is named after all of its lines.
export const recordingOf = (lines: string[], speaker: "woman" | "man") => `${recordings}/${speaker}/${voiceKey(lines.join(" "))}.mp3`;
const ownsVoice = (voice: string, locale: string) => canSpeak() && indianVoices(window.speechSynthesis.getVoices(), locale).some(({ voiceURI }) => voiceURI === voice);

const askVoice = (text: string, locale: string, voice: string, place: number, signal: AbortSignal) => receive(sessionFetch("/companion/speech", {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ locale, voice, text, stream: true, place }), signal,
}, longestSentence));

// The server makes the sentences of an answer side by side. The first pieces are short, so the voice starts sooner.
function playLive(parts: string[], speech: Speech, voice: string, mine: number) {
  // The first sound arrives after the tap is over, so the player is made ready now.
  unlockSpeech();
  const pieces = livePieces(parts);
  const stop = asking = new AbortController();
  const made = new Map<number, LiveSound>();
  const make = (index: number, again = false) => {
    const sound = (again ? undefined : made.get(index)) ?? askVoice(pieces[index], speech.locale, voice, index, stop.signal);
    made.set(index, sound);
    return sound;
  };
  const sound = (index: number, again: boolean) => {
    const now = make(index, again);
    for (let ahead = index + 1; ahead < Math.min(pieces.length, index + together); ahead++) make(ahead);
    return now;
  };
  const giveUp = () => {
    asking?.abort();
    asking = null;
  };
  // A slower or faster voice keeps its pitch only in the player.
  if (context && getPreferences().speed === "normal" && (speech.rate ?? 1) === 1) {
    const session = (navigator as Session).audioSession;
    if (session) session.type = "playback";
    const end = playStream({
      context, count: pieces.length, sound, onStart: () => speech.onStart?.(), onWait: (waiting) => speech.onWait?.(waiting),
      pause: (index) => gapAfter(pieces[index], speech) / 1_000,
      onEnd: (how) => {
        if (mine !== run) return;
        if (how !== "complete") giveUp();
        if (how === "never") return speakOnDevice(parts, speech, mine);
        stopSpeaking();
      },
    });
    // The first sound can fail at once, and then something else is already speaking.
    if (mine === run) endStream = () => { end(); if (session) session.type = "auto"; };
    return;
  }
  const sources: string[] = [];
  stop.signal.addEventListener("abort", () => sources.forEach((source) => URL.revokeObjectURL(source)));
  playSounds(pieces.map((_, index) => async (again) => {
    const source = URL.createObjectURL(await whole(sound(index, again)));
    sources.push(source);
    return source;
  }), pieces, speech, mine, giveUp);
}

// A piece that ends in the middle of a sentence is followed at once.
const gapAfter = (part: string, speech: Speech) => speech.gap ?? (/[.!?।॥]$/.test(part) ? 160 : 20);

// One answer is read by one voice. The device's own voice may take over only before the first sound. After that, a missing sound is
// waited for and asked for again. Only when it stays away does the reading end.
function playSounds(sounds: (string | ((again: boolean) => Promise<string>))[], parts: string[], speech: Speech, mine: number, giveUp = () => {}) {
  const audio = player ??= new Audio();
  let heard = false;
  const next = (index: number, tries = 0) => {
    if (mine !== run) return;
    if (index >= sounds.length) return stopSpeaking();
    const notice = heard ? window.setTimeout(() => { if (mine === run) speech.onWait?.(true); }, 700) : undefined;
    // A broken sound can report itself twice.
    let failed = false;
    const fail = (error?: unknown) => {
      window.clearTimeout(notice);
      if (mine !== run || failed) return;
      failed = true;
      if (heard && tries < retryAfter.length && !(error instanceof NoVoice && error.usedUp)) return void window.setTimeout(() => next(index, tries + 1), retryAfter[tries]);
      giveUp();
      if (heard) stopSpeaking();
      // Offline, for example.
      else speakOnDevice(parts, speech, mine);
    };
    const start = (source: string) => {
      if (mine !== run) return;
      audio.onended = () => window.setTimeout(() => next(index + 1), gapAfter(parts[index], speech));
      audio.onerror = () => fail();
      audio.src = source;
      // Prayers ask for a slower voice. Much slower than this sounds stretched.
      audio.playbackRate = pace[getPreferences().speed] * Math.max(speech.rate ?? 1, 0.85);
      audio.play().then(() => {
        window.clearTimeout(notice);
        if (mine !== run) return;
        if (heard) return speech.onWait?.(false);
        heard = true;
        speech.onStart?.();
      }, fail);
    };
    const sound = sounds[index];
    if (typeof sound !== "string") return void sound(tries > 0).then(start, fail);
    start(sound);
    // The next sentence is fetched early, so a slow connection leaves no hole between two sentences.
    const after = sounds[index + 1];
    if (typeof after === "string") void fetch(after).catch(() => undefined);
  };
  next(0);
}

// When there is no recording and no live voice, and for people who chose a voice of their own device.
function speakOnDevice(parts: string[], { locale, speaker, rate = 0.95, gap = 120, onStart }: Speech, mine: number) {
  if (!canSpeak()) return stopSpeaking();
  const voice = speaker ? fittingVoice(window.speechSynthesis.getVoices(), locale, speaker) : findVoice(locale);
  // Silence, and the line about it, is better than Sadhvi ji with a man's voice.
  if (voice === null) return stopSpeaking();
  // A device without a voice only reports an error, so the start is told once something is really heard.
  let begun = false;
  const begin = () => { if (!begun && mine === run) { begun = true; onStart?.(); } };
  function next(index: number) {
    if (mine !== run) return;
    if (index >= parts.length) return stopSpeaking();
    const speech = new SpeechSynthesisUtterance(parts[index]);
    speech.lang = voice?.lang ?? (locale === "en" ? "en-IN" : "hi-IN");
    if (voice) speech.voice = voice;
    speech.rate = rate * pace[getPreferences().speed];
    speech.onstart = begin;
    speech.onend = () => { begin(); window.setTimeout(() => next(index + 1), gap); };
    speech.onerror = () => { if (mine === run) stopSpeaking(); };
    window.speechSynthesis.speak(speech);
  }
  next(0);
}

export const readAloud = (text: string, locale: string, onEnd?: () => void, onStart?: () => void, onWait?: (waiting: boolean) => void, speaker?: Speaker) => speak(speechParts(text), { locale, speaker, onEnd, onStart, onWait });
