import { getPreferences } from "./device-preferences";

// Five recorded turns of one paperback, already quiet and soft. The README names the source.
// Named this way they are built in with the app's files, which the phone keeps for reading without internet.
const files = () => [
  new URL("../../public/audio/page/turn-1.wav", import.meta.url),
  new URL("../../public/audio/page/turn-2.wav", import.meta.url),
  new URL("../../public/audio/page/turn-3.wav", import.meta.url),
  new URL("../../public/audio/page/turn-4.wav", import.meta.url),
  new URL("../../public/audio/page/turn-5.wav", import.meta.url),
];
// Pages turned faster than this share one sound. Those a little slower are softer.
const together = 250;
const quick = 600;
// A sound that cannot start by then would trail behind the page.
const late = 200;

let turns: AudioBuffer[] = [];
let loading = false;
let audio: AudioContext | null = null;
let playing: { paper: AudioBufferSourceNode; level: GainNode } | null = null;
let last = -1;
let turnedAt = -Infinity;

// Only fetches the files, so the phone keeps them for reading without internet.
export const warmTurns = () => Promise.all(files().map(async (file) => {
  if (!(await fetch(file)).ok) throw new Error("No sound");
}));

// Called when a book opens, so the first turn already has its sound. Reading the files this way needs no touch first.
export function loadTurns() {
  if (loading || turns.length || !getPreferences().sound || !("OfflineAudioContext" in window)) return;
  loading = true;
  const reader = new OfflineAudioContext(1, 1, 44_100);
  Promise.all(files().map(async (file) => {
    const response = await fetch(file);
    if (!response.ok) throw new Error("No sound");
    return reader.decodeAudioData(await response.arrayBuffer());
  })).then((sounds) => {
    turns = sounds;
    // The speaker needs a moment to wake. The touch that opened the book already allows it.
    if (navigator.userActivation?.hasBeenActive) audio ??= new AudioContext();
  }).catch(() => undefined).finally(() => { loading = false; });
}

function start(context: AudioContext, back: boolean, volume: number) {
  const now = context.currentTime;
  // Two pages never rustle at once. The earlier one fades out under the new one.
  playing?.level.gain.setTargetAtTime(0, now, 0.02);
  playing?.paper.stop(now + 0.12);
  // Never the same recording twice in a row.
  last = (last + 1 + Math.floor(Math.random() * (turns.length - 1))) % turns.length;
  // Turning back sounds a little lower and slower.
  const paper = new AudioBufferSourceNode(context, { buffer: turns[last], playbackRate: (back ? 0.92 : 1) * (0.97 + Math.random() * 0.06) });
  const level = new GainNode(context, { gain: volume });
  paper.connect(level).connect(context.destination);
  paper.start();
  playing = { paper, level };
}

export function playTurn(back: boolean) {
  if (!getPreferences().sound || !("AudioContext" in window)) return;
  if (!turns.length) return loadTurns();
  const asked = performance.now();
  const since = asked - turnedAt;
  if (since < together) return;
  turnedAt = asked;
  // Stays under a voice of the device that is reading aloud.
  const volume = (since < quick ? 0.7 : 1) * ("speechSynthesis" in window && window.speechSynthesis.speaking ? 0.35 : 1);
  try {
    const context = audio ??= new AudioContext();
    if (context.state === "running") return start(context, back, volume);
    context.resume().then(() => { if (performance.now() - asked < late) start(context, back, volume); }).catch(() => undefined);
  } catch {
    // Sound is a bonus. Nothing depends on it.
  }
}
