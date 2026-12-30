import { sessionEndedEvent, sessionFetch } from "../api-url";
import { readAccess } from "./device-access";
import { listenAhead } from "./listen-ahead";
import type { Microphone, SpokenLanguage } from "./microphone";
import { whyFailed } from "./net";
import { createSpeechEnd } from "./speech-end";
import { transcriptFromSpeechResults } from "./speech-results";

// Records one question and lets our own server write it down, which also finds out whether it was Hindi or English.
// Android and computers record WebM, iPhones MP4. The recording is only in memory and is gone once the text is here.
const kinds = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"];

export function findRecorder(): Microphone | null {
  if (typeof MediaRecorder === "undefined" || typeof AudioContext === "undefined" || !navigator.mediaDevices?.getUserMedia) return null;
  const kind = kinds.find((type) => MediaRecorder.isTypeSupported(type));
  return kind ? { listen: (listener) => record(kind, listener) } : null;
}

type BrowserRecognition = {
  lang: string; continuous: boolean; interimResults: boolean;
  start: () => void; stop: () => void; abort: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal?: boolean }> }) => void) | null;
  onend: (() => void) | null; onerror: ((event: { error: string }) => void) | null;
};

function openLiveCaption(
  language: SpokenLanguage,
  onText: (text: string) => void,
  alive: () => boolean,
  onFatal?: () => void,
) {
  const { SpeechRecognition, webkitSpeechRecognition } = window as unknown as {
    SpeechRecognition?: new () => BrowserRecognition; webkitSpeechRecognition?: new () => BrowserRecognition;
  };
  const Recognizer = SpeechRecognition ?? webkitSpeechRecognition;
  if (!Recognizer) return null;
  const recognition = new Recognizer();
  let base = "";
  let fatal = false;
  recognition.lang = `${language}-IN`;
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.onresult = ({ results }) => {
    const text = transcriptFromSpeechResults(results);
    if (!text) return;
    // Restarts wipe the browser's result list — keep earlier words in `base`.
    const combined = `${base} ${text}`.replace(/\s+/g, " ").trim();
    onText(combined);
    const last = results[results.length - 1];
    if (last?.isFinal) base = combined;
  };
  recognition.onerror = ({ error }) => {
    if (error === "aborted" || error === "no-speech") return;
    if (error === "not-allowed" || error === "service-not-allowed" || error === "network") {
      fatal = true;
      onFatal?.();
    }
  };
  recognition.onend = () => {
    if (!alive() || fatal) return;
    try { recognition.start(); } catch { /* already started */ }
  };
  try { recognition.start(); } catch { return null; }
  return recognition;
}

function record(kind: string, { language, onText, onLevel, onUnderstanding, onEnd, onError }: Parameters<Microphone["listen"]>[0]) {
  const left = new AbortController();
  // Phones allow this only during the tap, so it comes before the wait for the microphone.
  const sound = new AudioContext();
  void sound.resume().catch(() => undefined);
  let stream: MediaStream | undefined;
  let recorder: MediaRecorder | undefined;
  let caption: BrowserRecognition | null = null;
  let timer: number | undefined;
  let finished = false;
  const parts: Blob[] = [];
  let wanted: (() => void)[] = [];

  const headers = { "Content-Type": kind.split(";")[0] };
  // The recording so far. The recorder hands over what it has, and goes on.
  async function soFar() {
    await new Promise<void>((resolve) => {
      if (recorder?.state !== "recording") return resolve();
      wanted.push(resolve);
      recorder.requestData();
    });
    return new Blob(parts, { type: kind });
  }
  // When browser live captions are on, they own the live text; early listen is only for the finished pass.
  let liveCaption = false;
  const ahead = listenAhead(async (signal) => {
    const body = await soFar();
    if (signal.aborted || left.signal.aborted) return null;
    const response = await sessionFetch(`/companion/listen/early?before=${language}`, {
      method: "POST", headers, body, signal: AbortSignal.any([signal, left.signal]),
    }, 30_000);
    if (response.status !== 200) return null;
    const heard = await response.json() as { text: string; language: SpokenLanguage | null };
    return heard?.text ? heard : null;
  }, (heard) => {
    if (!liveCaption) onText(heard.text);
  });

  function release() {
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", hidden);
    window.removeEventListener(sessionEndedEvent, leave);
    try { caption?.abort(); } catch { /* closed */ }
    caption = null;
    stream?.getTracks().forEach((track) => track.stop());
    if (sound.state !== "closed") void sound.close().catch(() => undefined);
  }
  function abort() {
    left.abort();
    ahead.stop();
    finished = true;
    try { caption?.abort(); } catch { /* closed */ }
    caption = null;
    if (recorder && recorder.state !== "inactive") recorder.stop();
    release();
  }
  function stop() {
    finished = true;
    try { caption?.stop(); } catch { /* closed */ }
    caption = null;
    if (recorder && recorder.state !== "inactive") recorder.stop();
  }
  // The microphone never stays on behind another app.
  function hidden() {
    if (document.visibilityState === "hidden") leave();
  }
  // Nor behind the page that asks to sign in again.
  function leave() {
    // Still waiting for the microphone: then it does not start at all.
    if (recorder?.state !== "recording") {
      finished = true;
      return;
    }
    abort();
    onEnd();
  }

  async function send(recording: Blob) {
    onUnderstanding();
    try {
      const early = await ahead.finish();
      if (left.signal.aborted) return;
      if (early?.text) {
        onText(early.text);
        return onEnd();
      }
      const response = await sessionFetch(`/companion/listen?before=${language}`, {
        method: "POST", headers, body: recording, signal: left.signal,
      }, 30_000);
      if (response.status === 400) onError("failed");
      else if (response.status === 429) onError("often");
      else if (response.status === 401) onError("ended");
      else if (!response.ok) onError("off");
      else {
        const { text } = await response.json() as { text: string };
        if (left.signal.aborted) return;
        if (text) onText(text);
        else onError("failed");
      }
    } catch (error) {
      const why = await whyFailed(error);
      if (!left.signal.aborted) onError(why === "slow" ? "off" : why);
    }
    if (!left.signal.aborted) onEnd();
  }

  async function start() {
    window.addEventListener(sessionEndedEvent, leave);
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      // The question for permission can cover the page for a moment, so only a page that is still hidden now counts as left. The login can end meanwhile too.
      if (left.signal.aborted || finished || document.visibilityState === "hidden") {
        release();
        if (!left.signal.aborted) onEnd();
        return;
      }
      recorder = new MediaRecorder(stream, { mimeType: kind, audioBitsPerSecond: 32_000 });
      recorder.ondataavailable = ({ data }) => {
        parts.push(data);
        // Each request gets its own piece, and only that one reaches up to the moment of asking.
        wanted.shift()?.();
      };
      // This also runs when the phone itself takes the microphone away, for example for a call.
      recorder.onstop = () => {
        release();
        wanted.forEach((ready) => ready());
        wanted = [];
        if (!left.signal.aborted) void send(new Blob(parts, { type: kind }));
      };
      // Regular pieces so live text can be asked for while the person is still talking.
      recorder.start(250);
      // Browser live captions for the live line; early listen only fills in when captions are missing.
      caption = openLiveCaption(
        language,
        onText,
        () => !finished && !left.signal.aborted && document.visibilityState !== "hidden",
        () => { liveCaption = false; },
      );
      liveCaption = Boolean(caption);
      document.addEventListener("visibilitychange", hidden);
      const meter = sound.createAnalyser();
      meter.fftSize = 1024;
      sound.createMediaStreamSource(stream).connect(meter);
      const wave = new Float32Array(meter.fftSize);
      const ended = createSpeechEnd(performance.now());
      timer = window.setInterval(() => {
        meter.getFloatTimeDomainData(wave);
        const level = Math.sqrt(wave.reduce((sum, value) => sum + value * value, 0) / wave.length);
        onLevel(Math.min(1, level * 7));
        const now = performance.now();
        const heard = ended(level, now);
        // Live draft only — mic stays open until Send / Done / Cancel.
        ahead.tick(heard, now);
      }, 60);
    } catch (error) {
      release();
      if (left.signal.aborted) return;
      const name = error instanceof DOMException ? error.name : "";
      // The page may be allowed while the phone itself says no. Asking the page again would not help then.
      const refused = name === "NotAllowedError" && await readAccess("microphone") !== "allowed";
      if (left.signal.aborted) return;
      onError(refused ? "refused" : name === "NotFoundError" ? "missing" : "failed");
      onEnd();
    }
  }
  void start();
  return { stop, abort };
}
