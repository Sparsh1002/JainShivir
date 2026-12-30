import type { Locale } from "./notes.js";

type SpeechVoice = "woman" | "man";
type SpeechConfig = { url: string; murfKey?: string; dailyLetters: number };
// The sound can still be on its way. It breaks off with an error when the rest does not come.
type Sound = { type: string; bytes: Buffer | AsyncIterable<Buffer> };
type Result = { kind: "sound"; sound: Sound } | { kind: "used_up" } | { kind: "unavailable" };
// "stream" is for apps that play a sentence while it is being made. "place" is its number in the answer: the first ones are made first.
export type Asked = { locale: Locale; voice: SpeechVoice; text: string; stream?: boolean; place?: number };
export type Speech = { say(accountId: string, asked: Asked, signal: AbortSignal): Promise<Result> };

const day = 24 * 3_600_000;
const largestSound = 4 * 1024 * 1024;
const keptBytes = 24 * 1024 * 1024;

// Murf's free trial makes at most five sounds at once, and refuses more.
const murfTogether = 5;
const murfVoices = { woman: "Anisha", man: "Abhinav" };

// The voice server says itself when it is stuck, so a long sentence on a slow computer gets the time it needs. These are only the last resort.
const longestStart = 300_000;
const longestSilence = 45_000;
const murfLimit = (text: string) => 20_000 + text.length * 200;

// Either the voice server from the "voice" folder, on this machine or one with a graphics card, or the paid Murf service.
export function readSpeechConfig(env: NodeJS.ProcessEnv): SpeechConfig | undefined {
  const murfKey = env.MURF_API_KEY || undefined;
  if (murfKey && env.VOICE_URL) throw new Error("Set VOICE_URL or MURF_API_KEY, not both.");
  const address = murfKey ? "https://in.api.murf.ai/v1/speech/stream" : env.VOICE_URL;
  if (!address) return undefined;
  const url = URL.parse(address);
  const local = url?.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
  if (!url || (url.protocol !== "https:" && !local) || url.username || url.search) throw new Error("VOICE_URL must be an HTTPS address, or HTTP on this machine.");
  const dailyLetters = Number(env.VOICE_DAILY_LETTERS ?? 20_000);
  if (!Number.isInteger(dailyLetters) || dailyLetters < 1_000 || dailyLetters > 1_000_000) throw new Error("VOICE_DAILY_LETTERS must be a whole number from 1000 to 1000000.");
  return { url: address.replace(/\/+$/, ""), ...(murfKey && { murfKey }), dailyLetters };
}

export function createSpeech({ url, murfKey, dailyLetters }: SpeechConfig, onError: (error?: unknown) => void = () => {}, silence = longestSilence): Speech {
  // The newest sentences stay in memory, so listening again is instant. The text is never written anywhere.
  const kept = new Map<string, { type: string; bytes: Buffer }>();
  let size = 0;
  let used = new Map<string, number>();
  let started = Date.now();

  let making = 0;
  const line: (() => void)[] = [];
  async function inTurn<T>(signal: AbortSignal, work: () => Promise<T>): Promise<T> {
    signal.throwIfAborted();
    if (!murfKey) return work();
    if (making < murfTogether) making++;
    else await new Promise<void>((resolve, reject) => {
      const leave = () => {
        line.splice(line.indexOf(enter), 1);
        reject(signal.reason);
      };
      const enter = () => {
        signal.removeEventListener("abort", leave);
        resolve();
      };
      line.push(enter);
      // Someone who stops listening gives up the place in the line.
      signal.addEventListener("abort", leave, { once: true });
    });
    try {
      return await work();
    } finally {
      // The place goes straight to the next one waiting.
      const next = line.shift();
      if (next) next();
      else making--;
    }
  }

  function keep(key: string, sound: { type: string; bytes: Buffer }) {
    if (kept.has(key)) return;
    kept.set(key, sound);
    size += sound.bytes.length;
    for (const [oldest, { bytes }] of kept) {
      if (size <= keptBytes) break;
      kept.delete(oldest);
      size -= bytes.length;
    }
  }

  async function make({ locale, voice, text, stream = false, place = 0 }: Asked, signal: AbortSignal) {
    const stop = new AbortController();
    const limit = setTimeout(() => stop.abort(), murfKey ? murfLimit(text) : longestStart);
    try {
      // The Hindi voice also reads Hinglish correctly.
      const response = await fetch(murfKey ? url : `${url}/speak`, {
        method: "POST", redirect: "error", signal: AbortSignal.any([signal, stop.signal]),
        headers: { "Content-Type": "application/json", ...(murfKey && { "api-key": murfKey }) },
        body: JSON.stringify(murfKey
          ? { text, voiceId: murfVoices[voice], model: "falcon-2.1", format: "MP3", sampleRate: 24_000 }
          : { text, lang: locale === "en" ? "en" : "hi", voice, stream, place }),
      });
      const type = response.headers.get("content-type") ?? "";
      if (!response.ok || !type.startsWith("audio/") || !response.body) {
        await response.body?.cancel();
        throw new Error(`The voice service answered with status ${response.status}.`);
      }
      return { type, parts: arriving(response.body, stop) };
    } finally {
      clearTimeout(limit);
    }
  }

  // Each part may take a while, but not for ever.
  async function* arriving(body: ReadableStream<Uint8Array>, stop: AbortController) {
    let size = 0;
    let limit = setTimeout(() => stop.abort(), silence);
    try {
      for await (const part of body) {
        clearTimeout(limit);
        size += part.length;
        if (size > largestSound) throw new Error("The voice service sent no usable sound.");
        yield Buffer.from(part);
        limit = setTimeout(() => stop.abort(), silence);
      }
      if (!size) throw new Error("The voice service sent no usable sound.");
    } finally {
      clearTimeout(limit);
    }
  }

  async function collect(parts: AsyncIterable<Buffer>) {
    const all: Buffer[] = [];
    for await (const part of parts) all.push(part);
    return Buffer.concat(all);
  }

  return {
    async say(accountId, asked, signal) {
      const { locale, voice, text } = asked;
      const stream = Boolean(asked.stream && !murfKey);
      const key = `${stream} ${voice} ${locale} ${text}`;
      const ready = kept.get(key);
      if (ready) return { kind: "sound", sound: ready };
      if (Date.now() - started > day) {
        used = new Map();
        started = Date.now();
      }
      const letters = (used.get(accountId) ?? 0) + text.length;
      if (letters > dailyLetters) return { kind: "used_up" };
      const today = used;
      today.set(accountId, letters);
      let begun = false;
      const failed = (error: unknown) => {
        // Only sound that was made counts, or that was stopped halfway.
        if (!begun || !signal.aborted) today.set(accountId, (today.get(accountId) ?? 0) - text.length);
        if (!signal.aborted) onError(error);
      };
      try {
        if (stream) {
          signal.throwIfAborted();
          begun = true;
          const { type, parts } = await make(asked, signal);
          const passOn = async function* () {
            const all: Buffer[] = [];
            try {
              for await (const part of parts) {
                all.push(part);
                yield part;
              }
            } catch (error) {
              failed(error);
              throw error;
            }
            keep(key, { type, bytes: Buffer.concat(all) });
          };
          return { kind: "sound", sound: { type, bytes: passOn() } };
        }
        const sound = await inTurn(signal, async () => {
          begun = true;
          const { type, parts } = await make(asked, signal);
          return { type, bytes: await collect(parts) };
        });
        keep(key, sound);
        return { kind: "sound", sound };
      } catch (error) {
        failed(error);
        return { kind: "unavailable" };
      }
    },
  };
}
