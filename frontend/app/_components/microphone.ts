import { sessionEndedEvent } from "../api-url";
import { readAccess } from "./device-access";
import { whyFailed, type Trouble } from "./net";
import { findRecorder } from "./recorder";
import { transcriptFromSpeechResults } from "./speech-results";

export type SpokenLanguage = "hi" | "en";
export type Listening = { stop: () => void; abort: () => void };
export type Listener = {
  // The likelier language: that of the last question, or else the app's. The browser's own recognition listens for only this one.
  // Our listening service finds the language out by itself, and leans on this only when one to three words are unclear.
  language: SpokenLanguage;
  onText: (text: string) => void; onEnd: () => void;
  // How loud it is, from 0 to 1.
  onLevel: (level: number) => void;
  // The recording is finished and is being written down.
  onUnderstanding: () => void;
  // "refused" means the microphone is not allowed, so asking for it can help. "missing" means there is none.
  // "off" means our listening service did not answer. The others say what is wrong with the connection.
  onError: (reason: "refused" | "failed" | "off" | "missing" | Trouble) => void;
};
export type Microphone = { listen: (listener: Listener) => Listening };

type Recognition = Listening & {
  lang: string; continuous: boolean; interimResults: boolean; start: () => void;
  onstart: (() => void) | null;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal?: boolean }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null; onend: (() => void) | null;
};
type RecognitionWindow = { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };

// On-device TinyASR (when passed), then the listen API, then the browser. "service" is whether the API says it is running.
export function findMicrophone(service: boolean, client?: Microphone | null): Microphone | null {
  if (typeof window === "undefined") return null;
  if (client) return client;
  if (service) {
    const recorder = findRecorder();
    if (recorder) return recorder;
  }
  return findRecognition();
}

// The browser's own recognition. It listens for one language and cannot tell Hindi from English, so it starts with the likelier one.
function findRecognition(): Microphone | null {
  const { SpeechRecognition, webkitSpeechRecognition } = window as unknown as RecognitionWindow;
  const Recognizer = SpeechRecognition ?? webkitSpeechRecognition;
  if (!Recognizer) return null;
  return {
    listen({ language, onText, onEnd, onError }) {
      const recognition = new Recognizer();
      let closed = false;
      let stopping = false;
      let fatal = false;
      let started = false;
      recognition.lang = `${language}-IN`;
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.onresult = ({ results }) => {
        const text = transcriptFromSpeechResults(results);
        if (text) onText(text);
      };
      recognition.onerror = ({ error }) => {
        if (error === "aborted" || error === "no-speech") return;
        if (error === "audio-capture") return onError("missing");
        // Its own service needs internet. When ours is reached all the same, saying it once more can help.
        if (error === "network") {
          fatal = true;
          return void whyFailed(error).then((why) => onError(why === "slow" ? "failed" : why));
        }
        if (error === "not-allowed" || error === "service-not-allowed") {
          fatal = true;
          // When the microphone is allowed but the phone's speech service is off, asking again would not help.
          return void readAccess("microphone").then((access) => onError(access === "allowed" ? "failed" : "refused"));
        }
        // Other errors: keep the session open and let onend restart continuous recognition.
      };
      const finish = () => {
        if (closed) return;
        closed = true;
        document.removeEventListener("visibilitychange", hidden);
        window.removeEventListener(sessionEndedEvent, leave);
        onEnd();
      };
      // The microphone never stays on behind another app. The question for permission comes before the start, so it does not count.
      function hidden() {
        if (started && document.visibilityState === "hidden") leave();
      }
      // Nor behind the page that asks to sign in again.
      function leave() {
        stopping = true;
        try { recognition.abort(); } catch { /* */ }
        finish();
      }
      recognition.onstart = () => {
        started = true;
        hidden();
      };
      // Browsers end recognition after a pause — restart so listening stays open until Send / Done / Cancel.
      recognition.onend = () => {
        if (closed || stopping || fatal) return finish();
        try { recognition.start(); } catch { finish(); }
      };
      recognition.start();
      document.addEventListener("visibilitychange", hidden);
      window.addEventListener(sessionEndedEvent, leave);
      return {
        stop: () => { stopping = true; try { recognition.stop(); } catch { /* */ } finish(); },
        abort: () => { stopping = true; try { recognition.abort(); } catch { /* */ } finish(); },
      };
    },
  };
}
