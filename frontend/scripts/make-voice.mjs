// Records the app's fixed text (verses, Navkar, study notes, and what Sadhu ji and Sadhvi ji always say) in two Indian voices. voice-texts.mjs lists it.
// Everything is read by Maya 2 Native, the same voices that read live answers, so the app always sounds like one person.
// Run it again after changing any of that text. It keeps the recordings that are still right.
//
// A speech model reads a little differently each time, and sometimes swallows a word. So every sentence is recorded
// several times, check-voice.py listens to all of them with speech recognition, and same-voice.py measures which ones sound most
// like the same person. The Navkar and each verse are recited in one go and kept whole, with their own pauses and loudness, so they
// play as one unbroken recitation. They are cut into lines only to be listened to, and to know when each Navkar line begins.
// Takes and their scores stay in VOICE_DIR, so nothing is recorded or listened to twice.
// To record a sentence again, delete its mp3 files here and its wav files in VOICE_DIR/takes.
//
//   $env:VOICE_DIR = "C:\\path\\to\\voice"
//   node scripts/make-voice.mjs
//
// VOICE_DIR needs:
//   maya/code   https://github.com/MayaResearch/maya2-native (Apache 2.0)
//   maya/model  maya-research/maya2-native from Hugging Face (Apache 2.0)
//   mimi        kyutai/mimi from Hugging Face (CC BY 4.0)
//   ear         openai/whisper-large-v3 from Hugging Face (Apache 2.0)
//   ear-maya    maya-research/maya-transcribe from Hugging Face (Apache 2.0)
//   same        microsoft/wavlm-base-plus-sv from Hugging Face (MIT)
//   env         Python 3.12 with torch and torchaudio for your graphics card, transformers 5.6.2, soundfile, and numpy
//   ear-env     Python packages for listening only: transformers 5.20.2
//   and the npm package wasm-media-encoders
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { voiceKey } from "../app/_components/voices.ts";
import { entryOf, missing, prayers, wanted } from "./voice-texts.mjs";

const folder = process.env.VOICE_DIR;
if (!folder) throw new Error("Set VOICE_DIR to the folder with the speech model.");
const require = createRequire(join(folder, "package.json"));
const { createMp3Encoder } = require("wasm-media-encoders");

const voices = { woman: "Vaidehi", man: "Siddhant" };
const takesFor = { plain: 5, navkar: 32, verse: 14 };
const people = ["woman", "man"];
const output = fileURLToPath(new URL("../public/audio/v5/", import.meta.url));
const index = fileURLToPath(new URL("../app/_i18n/recorded.json", import.meta.url));
// When each line of the Navkar begins and ends in the two recordings, in seconds.
const timesFile = fileURLToPath(new URL("../app/_i18n/navkar-times.json", import.meta.url));

const encoder = await createMp3Encoder();

// The model works in blocks of 80 ms, and its last one often begins another sound that is cut off. Such a sound still goes on at the very
// end, begins in the last block, and follows a pause of at least 60 ms. It becomes silence. Every other ending stays as it is: after a
// real last letter, such as the t in "contentment", it is quiet again.
function withoutStray(all, sampleRate) {
  const step = Math.round(sampleRate / 200);
  const loud = Array.from({ length: Math.floor(all.length / step) }, (_, at) => Math.sqrt(all.subarray(at * step, (at + 1) * step).reduce((sum, value) => sum + value * value, 0) / step));
  const limit = [...loud].sort((a, b) => a - b)[Math.floor(loud.length * 0.98)] * 0.0126;
  const quiet = loud.map((value) => value < limit), pause = 12;
  if (quiet.slice(-4).every(Boolean)) return all;
  let start = loud.length;
  while (start > pause && !quiet.slice(start - pause, start).every(Boolean)) start--;
  if (start <= pause || loud.length - start > 19) return all;
  // The first 15 ms of the sound are too soft to count as loud. Before them the pause fades out.
  const end = (start - 3) * step, fade = 4 * step;
  return all.map((value, at) => at >= end ? 0 : value * Math.min(1, (end - at) / fade));
}

// 16-bit mono WAV
function readWave(file) {
  const bytes = readFileSync(file);
  const all = Float32Array.from(new Int16Array(bytes.buffer, bytes.byteOffset + 44, (bytes.length - 44) >> 1), (value) => value / 32_768);
  return { sampleRate: bytes.readUInt32LE(24), all: withoutStray(all, bytes.readUInt32LE(24)) };
}

function writeWave(file, sampleRate, samples) {
  const bytes = Buffer.alloc(44 + samples.length * 2);
  bytes.write("RIFF", 0); bytes.writeUInt32LE(36 + samples.length * 2, 4); bytes.write("WAVEfmt ", 8); bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20); bytes.writeUInt16LE(1, 22); bytes.writeUInt32LE(sampleRate, 24); bytes.writeUInt32LE(sampleRate * 2, 28);
  bytes.writeUInt16LE(2, 32); bytes.writeUInt16LE(16, 34); bytes.write("data", 36); bytes.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((value, at) => bytes.writeInt16LE(Math.round(Math.max(-1, Math.min(1, value)) * 32_767), 44 + at * 2));
  writeFileSync(file, bytes);
}

// Finds the pauses between the lines of a prayer: long ones, near where each line should end by its length. Answers with the start and
// end of each line, in hundredths of a second.
function findLines({ sampleRate, all }, parts) {
  const step = Math.round(sampleRate / 100);
  const loud = Array.from({ length: Math.floor(all.length / step) }, (_, at) => Math.sqrt(all.subarray(at * step, (at + 1) * step).reduce((sum, value) => sum + value * value, 0) / step) > 0.012);
  const [first, last] = [loud.indexOf(true), loud.lastIndexOf(true)];
  const pauses = [];
  for (let at = first, start = -1; at <= last; at++) {
    if (!loud[at] && start < 0) start = at;
    if (loud[at] && start >= 0) { if (at - start >= 8) pauses.push({ start, end: at }); start = -1; }
  }
  if (pauses.length < parts.length - 1) return null;
  const letters = parts.map((part) => part.length + 2), total = letters.reduce((a, b) => a + b);
  // best[line][pause]: the smallest cost when this line ends at this pause.
  let best = [{ at: first, cost: 0, cuts: [] }];
  letters.forEach((count, line) => {
    const share = (count / total) * (last - first);
    const ends = line === parts.length - 1 ? [{ start: last, end: last }] : pauses;
    best = ends.flatMap(({ start, end }) => {
      const from = best.filter(({ at }) => at < start).map(({ at, cost, cuts }) => ({ at: end, cost: cost + ((start - at - share) / share) ** 2 - Math.min(end - start, 60) / 60, cuts: [...cuts, [at, start]] }));
      return from.length ? [from.reduce((a, b) => b.cost < a.cost ? b : a)] : [];
    });
  });
  return best[0]?.cuts ?? null;
}

// Cuts the silence at both ends, and brings every sentence to the same loudness.
function readSpeech(file) {
  const { sampleRate, all } = readWave(file);
  const spare = Math.round(sampleRate * 0.06);
  const from = Math.max(0, all.findIndex((value) => Math.abs(value) > 0.01) - spare);
  const spoken = all.slice(from, all.findLastIndex((value) => Math.abs(value) > 0.01) + spare * 2);
  // Phones and wireless speakers often swallow the first moment of a sound, so the first word starts a little later.
  const samples = new Float32Array(Math.round(sampleRate * 0.2) + spoken.length);
  samples.set(spoken, samples.length - spoken.length);
  const peak = samples.reduce((most, value) => Math.max(most, Math.abs(value)), 0.01);
  const loudness = Math.sqrt(spoken.reduce((sum, value) => sum + value * value, 0) / spoken.length) || 0.01;
  const level = Math.min(0.12 / loudness, 0.95 / peak);
  return { sampleRate, samples: samples.map((value) => value * level), later: (samples.length - spoken.length - from) / sampleRate };
}

function toMp3({ samples, sampleRate }) {
  encoder.configure({ sampleRate, channels: 1, bitrate: 48 });
  // The encoder reuses its memory, so each part is copied.
  return Buffer.concat([Buffer.from(encoder.encode([samples])), Buffer.from(encoder.finalize())]);
}

// An mp3 plays this many seconds behind the sound it was made from.
const encoderDelay = 0.04;

const units = " एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह".split(" ");
const numbers = { 24: "चौबीस", 32: "बत्तीस", 48: "अड़तालीस", 527: "पाँच सौ सत्ताईस", 599: "पाँच सौ निन्यानवे" };
// What a listener should hear, for the comparison.
const asHeard = ({ text, lang }) => lang === "hi" ? text.replace(/\d+/g, (digits) => numbers[digits] ?? units[digits] ?? digits) : text;

const files = new Map([...wanted.values()].map((item) => [item.file, item]));
// A sentence that only one teacher says is recorded in that voice only.
const says = (who, { voice }) => !voice || voice === who;
const targets = people.flatMap((who) => [...files.values()]
  .filter((item) => says(who, item)).filter(({ file }) => !existsSync(join(output, who, `${file}.mp3`)))
  .map((item) => ({ who, ...item, say: asHeard(item), start: `${who}-${item.file}-` })));
const takes = join(folder, "takes");
const scoreFile = join(folder, "scores.json");
const likeFile = join(folder, "likeness.json");
mkdirSync(takes, { recursive: true });
function python(script, args, extra = {}) {
  const program = join(folder, "env", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
  const { status } = spawnSync(program, [fileURLToPath(new URL(script, import.meta.url)), ...args], { stdio: "inherit", env: { ...process.env, PYTHONUTF8: "1", ...extra } });
  if (status !== 0) throw new Error(`${script} stopped with an error.`);
}
const takesOf = ({ start }) => readdirSync(takes).filter((name) => name.startsWith(start) && name.endsWith(".wav")).map((name) => name.slice(0, -4));
const readScores = () => existsSync(scoreFile) ? JSON.parse(readFileSync(scoreFile, "utf8")) : {};
const job = ({ text, say, lang }, id, voice) => ({ id, text, say, lang, voice });
const list = join(folder, "jobs.json");

const record = (jobs, ...how) => {
  const left = jobs.filter(({ id }) => !existsSync(join(takes, `${id}.wav`)));
  if (!left.length) return;
  writeFileSync(list, JSON.stringify(left));
  python("make-voice.py", [list, takes, ...how]);
};
// The quick form of the model, if convert.py has made it, is enough for plain sentences. The same checks choose the best take.
const quick = existsSync(join(folder, "fast", "backbone-int8.xml")) ? ["quick"] : [];
record(targets.filter(({ prayer }) => prayer === undefined).flatMap((target) => Array.from({ length: takesFor.plain }, (_, take) => job(target, `${target.start}m${take}`, voices[target.who]))), ...quick);
// Speech models know Prakrit least, so prayers get the most takes.
// Every take of a prayer, with a name for each of its lines.
const wholes = targets.flatMap(({ who, prayer }) => {
  if (prayer === undefined) return [];
  const { kind, id, text, parts } = prayers[prayer];
  return Array.from({ length: takesFor[kind] }, (_, take) => ({
    who, prayer, parts, id: `${who}-${id}-w${take}`, text, lang: "hi", voice: voices[who], lines: parts.map((part) => `${who}-${voiceKey(part)}-w${prayer}x${take}`),
  }));
});
record(wholes);
const toHear = [];
for (const { id, parts, lines } of wholes) {
  if (lines.some((line) => !existsSync(join(takes, `${line}.wav`)))) {
    const { sampleRate, all } = readWave(join(takes, `${id}.wav`));
    const step = Math.round(sampleRate / 100), spare = Math.round(sampleRate * 0.04);
    findLines({ sampleRate, all }, parts)?.forEach(([from, to], at) => writeWave(join(takes, `${lines[at]}.wav`), sampleRate, all.slice(Math.max(0, from * step - spare), (to + 1) * step + spare)));
  }
  lines.forEach((line, at) => { if (existsSync(join(takes, `${line}.wav`))) toHear.push({ id: line, text: parts[at], say: parts[at], lang: "hi" }); });
}
const known = readScores();
for (const target of targets) if (target.prayer === undefined) toHear.push(...takesOf(target).map((id) => job(target, id)));
const unheard = toHear.filter(({ id }) => !known[id]);
if (unheard.length) {
  writeFileSync(list, JSON.stringify(unheard));
  python("check-voice.py", [list, takes, scoreFile], { PYTHONPATH: join(folder, "ear-env", process.platform === "win32" ? "Lib/site-packages" : "lib/python3.12/site-packages") });
}
const scores = readScores();
python("same-voice.py", [takes, likeFile]);
const likeness = JSON.parse(readFileSync(likeFile, "utf8"));
// Being understood decides, together with sounding like the same person. After that, a natural pace without long pauses.
function clear(id, slow, fast) {
  const { match, pace, gap } = scores[id];
  return match.reduce((sum, part) => sum + part, 0) / match.length - Math.max(0, slow - pace, pace - fast) * 0.03 - Math.max(0, gap - 0.6) * 0.1;
}
// Very short phrases never compare well, so they are measured less strictly.
const strange = (id, short = false) => Math.max(0, (short ? 0.9 : 0.965) - likeness[id].like) * 2 + Math.max(0, likeness[id].tone - 2) * 0.03;
// Takes that a second, line by line comparison found clearer than the one with the best score, by the first word of the verse.
const preferred = { "woman जो": 2, "woman अप्पा": 8, "woman कुसग्गे": 3, "woman खामेमि": 0, "man कुसग्गे": 0 };
// The take of a prayer whose weakest line is still good.
function worth({ id, lines }) {
  const all = lines.map((line) => clear(line, 7, 12));
  return Math.min(...all) + all.reduce((sum, one) => sum + one, 0) / all.length - strange(id);
}
for (const who of people) mkdirSync(join(output, who), { recursive: true });
const times = existsSync(timesFile) ? JSON.parse(readFileSync(timesFile, "utf8")) : {};
for (const { who, file, text, start, prayer } of targets) {
  const short = text.length < 20;
  const value = (id) => clear(id, short ? 7 : 11.5, 16) - strange(id, short);
  const able = prayer === undefined ? [] : wholes.filter((one) => one.who === who && one.prayer === prayer && one.lines.every((line) => scores[line]));
  const liked = preferred[`${who} ${text.split(" ")[0]}`];
  const whole = able.find(({ id }) => id.endsWith(`-w${liked}`)) ?? able.reduce((a, b) => a && worth(a) >= worth(b) ? a : b, null);
  const best = whole?.id ?? takesOf({ start }).reduce((a, b) => value(b) > value(a) ? b : a);
  const sound = readSpeech(join(takes, `${best}.wav`));
  writeFileSync(join(output, who, `${file}.mp3`), toMp3(sound));
  if (whole && prayers[prayer].kind === "navkar") times[who] = findLines(readWave(join(takes, `${best}.wav`)), whole.parts).map((line) => line.map((at) => Number((at / 100 + sound.later + encoderDelay).toFixed(2))));
  // These deserve a human ear first.
  for (const id of whole?.lines ?? [best]) if (scores[id].score < 0.8) console.log(`Listen to ${who}/${file}, ${id}\n  heard as ${scores[id].heard.join(" | ")}`);
  if (whole) console.log(`${who} ${text.slice(0, 24)}: ${best.split("-").at(-1)}, like ${likeness[best].like}, pitch ${likeness[best].tone}`);
}
writeFileSync(timesFile, `${JSON.stringify(times)}\n`);
for (const who of people) {
  for (const name of readdirSync(join(output, who))) if (!says(who, files.get(name.replace(".mp3", "")) ?? { voice: "none" })) unlinkSync(join(output, who, name));
}
writeFileSync(index, `${JSON.stringify(Object.fromEntries([...wanted].map(([key, item]) => [key, entryOf(item)]).sort(([a], [b]) => a.localeCompare(b))))}\n`);
const size = people.flatMap((voice) => readdirSync(join(output, voice)).map((name) => readFileSync(join(output, voice, name)).length)).reduce((sum, bytes) => sum + bytes, 0);
console.log(`${targets.length} new recordings, ${files.size} sentences, ${(size / 1e6).toFixed(1)} MB.`);
if (missing.length) console.log(`Hinglish text whose sentences do not match the Hindi:\n${missing.join("\n")}`);
