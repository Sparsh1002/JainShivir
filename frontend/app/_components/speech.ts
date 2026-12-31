import { useSyncExternalStore } from "react";
import { getPreferences } from "./device-preferences";
import { sessionFetch } from "../api-url";
import { NoVoice, playStream, receive, retryAfter, whole, type LiveSound } from "./live-sound";
import type { Speaker } from "./teacher";
import { clientSpeakPieces, fittingVoice, joinRecorded, livePieces, soundFile, speechParts, voiceKey } from "./voices";

// Phones keep these files for a year, so new recordings need a new folder name. make-voice.mjs and the test use it too.
export const recordings = "/audio/v6";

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
let liveSources = new Set<AudioBufferSourceNode>();
/** Cap how far ahead of the playhead we schedule so Stop stays responsive. */
const LOOK_AHEAD = 0.85;
// True when live TTS is available (on-device Mithi or server) for anything that is not a fixed Navkar clip.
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
  for (const node of liveSources) {
    try { node.stop(); } catch { /* already ended */ }
  }
  liveSources.clear();
  if (canSpeak()) window.speechSynthesis.cancel();
  done?.();
}

// iPhones let a player make sound later only if it first played during a touch.
export function unlockSpeech() {
  player ??= new Audio();
  // Keep a 24 kHz graph ready whenever live / on-device TTS may speak — avoids first-click AudioContext setup.
  if ((live || clientTts) && !context && canStream()) {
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
  // Chat passes speaker for Sadhu (man) / Sadhvi (woman). Everywhere else uses Settings (default woman).
  const speaker = speech.speaker ?? speakerNow();
  const start = (index: Record<string, string>) => {
    if (mine !== run) return;
    const whole = joinRecorded(parts, index);
    const found = whole.map((part) => soundFile(index[voiceKey(part)], speaker));
    const allClips = found.every(Boolean);
    // Only the fixed Navkar mantra stays pre-recorded. Gatha, chat, quizzes, and other text use TTS.
    if (allClips) playSounds(found.map((file) => `${recordings}/${file}.mp3`), whole, speech, mine);
    else if (live || clientTts) playLive(parts, speech, speaker, mine);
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

/** Settings reading voice — woman by default, or man when the person picks it. */
export const speakerNow = (): Speaker => getPreferences().voice === "man" ? "man" : "woman";

/** Test helper: speak through the live path only (skip recorded clips). */
export function speakLiveOnly(parts: string[], speech: Speech) {
  stopSpeaking();
  const mine = run;
  ending = speech.onEnd ?? null;
  const speaker = speech.speaker ?? speakerNow();
  if (live) playLive(parts, speech, speaker, mine);
  else speakOnDevice(parts, speech, mine);
}
// A prayer's recording is named after all of its lines.
export const recordingOf = (lines: string[], speaker: "woman" | "man") => `${recordings}/${speaker}/${voiceKey(lines.join(" "))}.mp3`;

const askVoice = (text: string, locale: string, voice: string, place: number, signal: AbortSignal) => receive(sessionFetch("/companion/speech", {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ locale, voice, text, stream: true, place }), signal,
}, longestSentence));

let clientTts = false;
/** Prefer on-device Mithi when the voice client has finished loading. */
export function setClientTts(on: boolean) {
  clientTts = on;
  if (on) live = true;
}

function schedulePcm(ctx: AudioContext, pcm: Float32Array, when: number) {
  const buffer = ctx.createBuffer(1, pcm.length, 24_000);
  // copyToChannel needs a Float32Array backed by ArrayBuffer (not SharedArrayBuffer).
  const channel = pcm.buffer instanceof ArrayBuffer && pcm.byteOffset === 0 && pcm.byteLength === pcm.buffer.byteLength
    ? pcm as Float32Array<ArrayBuffer>
    : new Float32Array(pcm);
  buffer.copyToChannel(channel, 0);
  const startAt = Math.max(when, ctx.currentTime + 0.003);
  const node = ctx.createBufferSource();
  node.buffer = buffer;
  node.connect(ctx.destination);
  liveSources.add(node);
  const ended = new Promise<void>((resolve) => {
    node.onended = () => {
      liveSources.delete(node);
      resolve();
    };
  });
  try { node.start(startAt); } catch { /* context closed */ }
  return { when: startAt + buffer.duration, ended };
}

async function waitLookAhead(ctx: AudioContext, when: number, signal: AbortSignal) {
  const behind = when - ctx.currentTime - LOOK_AHEAD;
  if (behind <= 0 || signal.aborted) return;
  await new Promise<void>((resolve) => {
    const timer = window.setTimeout(resolve, behind * 1_000);
    signal.addEventListener("abort", () => { window.clearTimeout(timer); resolve(); }, { once: true });
  });
}

async function playClientLive(parts: string[], speech: Speech, voice: string, mine: number) {
  // Unlock + open the audio graph during the same tap so the first sample can start immediately.
  unlockSpeech();
  const stop = asking = new AbortController();
  let heard = false;
  let started = false;
  const noteStart = () => {
    if (started || mine !== run) return;
    started = true;
    speech.onStart?.();
  };
  try {
    const [
      { getVoiceClient, canUseClientVoice },
      { readSpeechCache, writeSpeechCache },
      { voiceMarkEnd, voiceMarkStart },
    ] = await Promise.all([
      import("../_voice/voice-client"),
      import("../_voice/speech-audio-cache"),
      import("../_voice/voice-metrics"),
    ]);
    if (!canUseClientVoice()) throw new Error("no client voice");
    const client = getVoiceClient();
    // Spinner until first audio (Mithi only — Hindi-trained voices for en + hi).
    speech.onWait?.(true);
    // TTS-only boot — do not force a full ASR warm on Speak.
    if (!client.ttsReady) {
      const preferEnglish = speech.locale.toLowerCase().startsWith("en") || speech.locale.toLowerCase().startsWith("hinglish");
      await client.ensureTts(stop.signal, { preferEnglish });
    }
    if (!client.ttsReady) throw new Error("tts not ready");
    if (mine !== run) return;
    const ctx = context ?? new AudioContext({ sampleRate: 24_000 });
    context = ctx;
    if (ctx.state !== "running") {
      // iOS can leave resume() pending forever if it is not tied to a fresh gesture.
      await Promise.race([
        ctx.resume().catch(() => undefined),
        new Promise((resolve) => window.setTimeout(resolve, 1_000)),
      ]);
    }
    if (ctx.state !== "running") throw new Error("audio context blocked");

    // One synth call per paragraph (not per sentence): Mithi pipelines clauses inside the worker.
    const pieces = clientSpeakPieces(parts);
    const rate = pace[getPreferences().speed] ?? 1;
    // Tiny lead so the first buffer is not late; cache hits play almost at once.
    let when = ctx.currentTime + 0.008;
    let lastEnd = Promise.resolve();
    voiceMarkStart("tts-ttfa");
    const leave = () => {
      // Clear spinner only when this Speak is still the active one.
      if (mine === run) speech.onWait?.(false);
    };

    for (let i = 0; i < pieces.length; i++) {
      if (mine !== run || stop.signal.aborted) return leave();
      const part = pieces[i]!;
      const cacheId = { text: part, locale: speech.locale, voice, speed: rate };
      const cached = readSpeechCache(cacheId);
      if (cached) {
        for (const chunk of cached) {
          if (mine !== run || stop.signal.aborted) return leave();
          await waitLookAhead(ctx, when, stop.signal);
          if (mine !== run || stop.signal.aborted) return leave();
          heard = true;
          if (!started) voiceMarkEnd("tts-ttfa");
          noteStart();
          const scheduled = schedulePcm(ctx, chunk, when);
          when = scheduled.when;
          lastEnd = scheduled.ended;
        }
      } else {
        const queue: Float32Array[] = [];
        const collected: Float32Array[] = [];
        let done = false;
        let notify: (() => void) | null = null;
        const wait = () => new Promise<void>((resolve) => { if (queue.length || done) resolve(); else notify = resolve; });
        let speakFailed: unknown = null;
        const speak = client.speak(part, speech.locale, voice, {
          signal: stop.signal,
          speed: rate,
          onChunk: ({ audio }) => {
            if (!audio.length) return;
            // Keep one view for playback + cache; Web Audio copyToChannel does not detach the buffer.
            queue.push(audio);
            collected.push(audio);
            notify?.();
            notify = null;
          },
        }).then(() => {
          done = true;
          notify?.();
          notify = null;
        }).catch((err) => {
          speakFailed = err;
          done = true;
          notify?.();
          notify = null;
        });

        while (mine === run && !stop.signal.aborted) {
          await wait();
          if (speakFailed) throw speakFailed;
          const chunk = queue.shift();
          if (!chunk) { if (done) break; continue; }
          await waitLookAhead(ctx, when, stop.signal);
          if (mine !== run || stop.signal.aborted) break;
          heard = true;
          if (!started) voiceMarkEnd("tts-ttfa");
          noteStart();
          const scheduled = schedulePcm(ctx, chunk, when);
          when = scheduled.when;
          lastEnd = scheduled.ended;
        }
        await speak;
        if (speakFailed) throw speakFailed;
        // Only cache finished utterances — aborted / partial synths stay out.
        if (mine === run && !stop.signal.aborted) writeSpeechCache(cacheId, collected.map((c) => c.slice()));
      }
      // Tiny natural breath only between paragraphs — not after every sentence.
      if (i + 1 < pieces.length) when += (speech.gap ?? 45) / 1_000;
    }
    await lastEnd;
    if (mine === run) stopSpeaking();
  } catch {
    // Do not clear the *new* Speak's spinner when an older request fails.
    if (mine !== run) return;
    speech.onWait?.(false);
    // If some audio already played, do not restart the whole answer from the server.
    if (heard) {
      stopSpeaking();
      return;
    }
    playServerLive(parts, speech, voice, mine);
  }
}

// The server makes the sentences of an answer side by side. The first pieces are short, so the voice starts sooner.
function playLive(parts: string[], speech: Speech, voice: string, mine: number) {
  if (clientTts) return void playClientLive(parts, speech, voice, mine);
  playServerLive(parts, speech, voice, mine);
}

function playServerLive(parts: string[], speech: Speech, voice: string, mine: number) {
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

// Natural breath after a finished sentence — keep it short so paragraphs feel continuous.
const gapAfter = (part: string, speech: Speech) => speech.gap ?? (/[.!?।॥]$/.test(part) ? 55 : 15);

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

// Fallback when recordings and on-device TTS are unavailable — still respect woman/man.
function speakOnDevice(parts: string[], { locale, speaker, rate = 0.95, gap = 120, onStart }: Speech, mine: number) {
  if (!canSpeak()) return stopSpeaking();
  const who = speaker ?? speakerNow();
  const voice = fittingVoice(window.speechSynthesis.getVoices(), locale, who);
  // Silence is better than the wrong gender when no matching system voice exists.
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
