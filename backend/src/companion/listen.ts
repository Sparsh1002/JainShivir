// Optional server STT fallback when on-device TinyASR is not ready. The recording passes through memory only: it is never saved or logged.
export type SpokenLanguage = "hi" | "en";
export type Heard = { text: string; language: SpokenLanguage | null };
type Result = { kind: "heard"; heard: Heard } | { kind: "bad_recording" } | { kind: "unavailable" };
export type Ear = {
  // Whether the service answers right now. When it does not, the app uses the browser's own recognition from the start.
  ready(): Promise<boolean>;
  // "before" is the language of the last question. It decides only when a few words are unclear.
  hear(type: string, recording: Buffer, signal: AbortSignal, before?: SpokenLanguage): Promise<Result>;
};

// Android and computers record WebM, iPhones record MP4 with AAC, and Firefox can record Ogg.
export const recordingTypes = ["audio/webm", "audio/mp4", "audio/ogg", "audio/wav"];
// Thirty seconds of plain WAV is just under one megabyte. The others are far smaller.
export const largestRecording = 1024 * 1024;
const longestText = 600;
const patience = 25_000;
const checkedFor = 10_000;

export function readListenConfig(env: NodeJS.ProcessEnv): string | undefined {
  if (!env.LISTEN_URL) return undefined;
  const url = URL.parse(env.LISTEN_URL);
  const local = url?.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
  if (!url || (url.protocol !== "https:" && !local) || url.username || url.search) throw new Error("LISTEN_URL must be an HTTPS address, or HTTP on this machine.");
  return env.LISTEN_URL.replace(/\/+$/, "");
}

const usable = ({ text, language }: Partial<Heard>) => typeof text === "string" && (language === "hi" || language === "en" || language === null);

export function createEar(url: string, onError: (error?: unknown) => void = () => {}): Ear {
  let checked: { at: number; ready: Promise<boolean> } | undefined;
  const post = (query: string, type: string, recording: Buffer, signal: AbortSignal) => fetch(`${url}/listen${query}`, {
    method: "POST", redirect: "error", headers: { "Content-Type": type }, body: new Uint8Array(recording), signal: AbortSignal.any([signal, AbortSignal.timeout(patience)]),
  });
  return {
    ready() {
      if (!checked || Date.now() - checked.at > checkedFor) checked = {
        at: Date.now(), ready: fetch(`${url}/health`, { redirect: "error", signal: AbortSignal.timeout(1_000) }).then(({ ok }) => ok, () => false),
      };
      return checked.ready;
    },
    async hear(type, recording, signal, before) {
      try {
        const response = await post(before ? `?before=${before}` : "", type, recording, signal);
        if (!response.ok) {
          await response.body?.cancel();
          if (response.status === 400) return { kind: "bad_recording" };
          throw new Error(`The listening service answered with status ${response.status}.`);
        }
        const heard = await response.json() as Heard;
        if (!usable(heard)) throw new Error("The listening service sent no usable text.");
        return { kind: "heard", heard: { text: heard.text.slice(0, longestText), language: heard.language } };
      } catch (error) {
        checked = undefined;
        if (!signal.aborted) onError(error);
        return { kind: "unavailable" };
      }
    },
  };
}
