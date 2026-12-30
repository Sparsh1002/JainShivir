import { sessionEndedEvent } from "../api-url";
import { readAccess } from "./device-access";
import { whyFailed, type Trouble } from "./net";
import { findRecorder } from "./recorder";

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
  lang: string; interimResults: boolean; start: () => void;
  onstart: (() => void) | null;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null; onend: (() => void) | null;
};
type RecognitionWindow = { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };

// Our own listening service comes first. "service" is whether the API says it is running.
export function findMicrophone(service: boolean): Microphone | null {
  if (typeof window === "undefined") return null;
  return (service && findRecorder()) || findRecognition();
}

// The browser's own recognition. It listens for one language and cannot tell Hindi from English, so it starts with the likelier one.
function findRecognition(): Microphone | null {
  const { SpeechRecognition, webkitSpeechRecognition } = window as unknown as RecognitionWindow;
  const Recognizer = SpeechRecognition ?? webkitSpeechRecognition;
  if (!Recognizer) return null;
  return {
    listen({ language, onText, onEnd, onError }) {
      const recognition = new Recognizer();
      recognition.lang = `${language}-IN`;
      recognition.interimResults = true;
      recognition.onresult = ({ results }) => onText(Array.from(results, (result) => result[0].transcript).join(" "));
      recognition.onerror = ({ error }) => {
        if (error === "aborted") return;
        if (error === "audio-capture") return onError("missing");
        // Its own service needs internet. When ours is reached all the same, saying it once more can help.
        if (error === "network") return void whyFailed(error).then((why) => onError(why === "slow" ? "failed" : why));
        if (error !== "not-allowed" && error !== "service-not-allowed") return onError("failed");
        // When the microphone is allowed but the phone's speech service is off, asking again would not help.
        void readAccess("microphone").then((access) => onError(access === "allowed" ? "failed" : "refused"));
      };
      let started = false;
      const end = () => {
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
        recognition.abort();
        end();
      }
      recognition.onstart = () => {
        started = true;
        hidden();
      };
      recognition.onend = end;
      recognition.start();
      document.addEventListener("visibilitychange", hidden);
      window.addEventListener(sessionEndedEvent, leave);
      return recognition;
    },
  };
}
