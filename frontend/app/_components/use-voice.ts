"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { stopMusic } from "./ambience";
import { findMicrophone, type Listening, type SpokenLanguage } from "./microphone";
import { netNow, type Trouble } from "./net";
import { readAloud, stopSpeaking, useVoices } from "./speech";
import { voiceOf, type Teacher } from "./teacher";

export type VoiceProblem = "unheard" | "off" | "missing" | Trouble;

// Buttons appear only where listening and reading aloud are possible. "service" is whether our own listening service is running.
// "understanding" follows "listening" while that service writes the question down.
export function useVoice(service: boolean, onText: (text: string) => void, onLevel: (level: number) => void) {
  const [listening, setListening] = useState(false);
  const [understanding, setUnderstanding] = useState(false);
  const [failed, setFailed] = useState<VoiceProblem | null>(null);
  // After the service has failed once, the browser listens until the page is opened again.
  const [serviceFailed, setServiceFailed] = useState(false);
  // The microphone is not allowed, so the page asks for it again.
  const [refused, setRefused] = useState(false);
  const [reading, setReading] = useState<string | null>(null);
  // A voice that is made on the server needs a moment before the first sound, and sometimes later on.
  const [preparing, setPreparing] = useState(false);
  // The message that could not be read aloud, because no voice started.
  const [unread, setUnread] = useState<string | null>(null);
  const turn = useRef<object | null>(null);
  const active = useRef<Listening | null>(null);
  const microphone = findMicrophone(service && !serviceFailed);
  const canListen = Boolean(microphone);
  const canRead = typeof Audio !== "undefined";
  // Asking for the voices early gives the browser time to load them.
  useVoices();

  const quiet = useCallback(() => {
    active.current?.abort();
    active.current = null;
    turn.current = null;
    stopSpeaking();
    setFailed(null);
    setUnread(null);
    setListening(false);
    setUnderstanding(false);
    setReading(null);
    setPreparing(false);
  }, []);

  useEffect(() => () => {
    active.current?.abort();
    stopSpeaking();
  }, []);

  function listen(language: SpokenLanguage) {
    if (!microphone) return;
    stopMusic();
    quiet();
    setRefused(false);
    // Our service could not write it down now, so nobody speaks for nothing.
    const net = netNow();
    if (service && !serviceFailed && net !== "online") return setFailed(net);
    try {
      const started = microphone.listen({
        language, onText, onLevel,
        onUnderstanding: () => { setListening(false); setUnderstanding(true); },
        onError: (reason) => {
          if (reason === "refused") return setRefused(true);
          if (reason === "off") setServiceFailed(true);
          setFailed(reason === "failed" ? "unheard" : reason);
        },
        onEnd: () => {
          if (active.current !== started) return;
          active.current = null;
          setListening(false);
          setUnderstanding(false);
        },
      });
      active.current = started;
      setListening(true);
    } catch {
      setFailed("unheard");
    }
  }

  // The language is the one the text is written in, which can differ from the app's. The voice is always that of the teacher who wrote it.
  function read(id: string, text: string, language: string, teacher: Teacher) {
    const wasReading = reading === id;
    quiet();
    if (wasReading) return;
    stopMusic();
    setReading(id);
    setPreparing(true);
    const mine = turn.current = {};
    let started = false;
    readAloud(text, language, () => {
      setReading((current) => current === id ? null : current);
      setPreparing(false);
      if (turn.current === mine && !started) setUnread(id);
    }, () => { started = true; setPreparing(false); }, setPreparing, voiceOf(teacher));
  }

  return { canListen, canRead, listening, understanding, failed, refused, dismiss: () => setRefused(false), reading, preparing, unread, listen, finish: () => active.current?.stop(), read, quiet };
}
