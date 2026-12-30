"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { stopMusic } from "./ambience";
import { findMicrophone, type Listening, type Microphone, type SpokenLanguage } from "./microphone";
import { netNow, type Trouble } from "./net";
import { readAloud, setClientTts, setLiveVoice, stopSpeaking, useVoices } from "./speech";
import { voiceOf, type Teacher } from "./teacher";

export type VoiceProblem = "unheard" | "off" | "missing" | Trouble;

async function bootClientVoice() {
  const { canUseClientVoice, getVoiceClient } = await import("../_voice/voice-client");
  const { warmVoiceModels } = await import("../_voice/warm-voice");
  if (!canUseClientVoice()) return null;
  await warmVoiceModels();
  const client = getVoiceClient();
  await Promise.all([
    client.asrReady ? Promise.resolve() : client.ensureAsr().catch(() => undefined),
    client.ttsReady ? Promise.resolve() : client.ensureTts().catch(() => undefined),
  ]);
  if (client.ttsReady) {
    setClientTts(true);
    setLiveVoice(true);
  }
  return client;
}

// Buttons appear only where listening and reading aloud are possible. "service" is whether our own listening service is running.
// "clientReady" means the on-device voice gate finished (or background warm already succeeded).
export function useVoice(service: boolean, onText: (text: string) => void, onLevel: (level: number) => void, clientReady = true) {
  const [listening, setListening] = useState(false);
  const [understanding, setUnderstanding] = useState(false);
  const [failed, setFailed] = useState<VoiceProblem | null>(null);
  const [serviceFailed, setServiceFailed] = useState(false);
  const [refused, setRefused] = useState(false);
  const [reading, setReading] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [unread, setUnread] = useState<string | null>(null);
  const [clientMic, setClientMic] = useState<Microphone | null>(null);
  const turn = useRef<object | null>(null);
  const active = useRef<Listening | null>(null);
  const hot = useRef(false);
  const microphone = findMicrophone(service && !serviceFailed, clientMic);
  const canListen = Boolean(microphone) || (clientReady && typeof Worker !== "undefined") || typeof Worker !== "undefined";
  const canRead = typeof Audio !== "undefined";
  useVoices();

  // As soon as AI chat is open, load ASR + TTS in parallel — do not wait for Speak / Listen.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const client = await bootClientVoice();
        if (cancelled || !client) return;
        hot.current = client.ttsReady && client.asrReady;
        if (client.asrReady) {
          const { findClientMicrophone } = await import("../_voice/client-microphone");
          setClientMic(findClientMicrophone(client.asr));
        }
      } catch {
        // Server / browser fallbacks remain.
      }
    })();
    return () => { cancelled = true; };
  }, [clientReady]);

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

  function listen(language: SpokenLanguage, micOverride?: Microphone | null) {
    const mic = micOverride ?? findMicrophone(service && !serviceFailed, clientMic);
    if (!mic) {
      void (async () => {
        try {
          setPreparing(true);
          const client = await bootClientVoice();
          if (!client?.asrReady) {
            setPreparing(false);
            return setFailed("unheard");
          }
          const { findClientMicrophone } = await import("../_voice/client-microphone");
          const next = findClientMicrophone(client.asr);
          setClientMic(next);
          setPreparing(false);
          if (next) listen(language, next);
          else setFailed("unheard");
        } catch {
          setPreparing(false);
          setFailed("unheard");
        }
      })();
      return;
    }
    stopMusic();
    quiet();
    setRefused(false);
    const net = netNow();
    if (!micOverride && !clientMic && service && !serviceFailed && net !== "online") return setFailed(net);
    try {
      const started = mic.listen({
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

  function read(id: string, text: string, language: string, teacher: Teacher) {
    const wasReading = reading === id;
    quiet();
    if (wasReading) return;
    stopMusic();
    setReading(id);
    const mine = turn.current = {};
    let started = false;

    const speakNow = () => {
      if (turn.current !== mine) return;
      readAloud(text, language, () => {
        setReading((current) => current === id ? null : current);
        setPreparing(false);
        if (turn.current === mine && !started) setUnread(id);
      }, () => { started = true; setPreparing(false); }, setPreparing, voiceOf(teacher));
    };

    // Models already hot from chat open — speak immediately, no "preparing" wait.
    if (hot.current || clientReady) {
      void (async () => {
        try {
          const { canUseClientVoice, getVoiceClient } = await import("../_voice/voice-client");
          if (canUseClientVoice()) {
            const client = getVoiceClient();
            if (client.ttsReady) {
              setClientTts(true);
              setLiveVoice(true);
              hot.current = true;
              speakNow();
              return;
            }
          }
        } catch { /* fall through */ }
        if (turn.current !== mine) return;
        setPreparing(true);
        try { await bootClientVoice(); } catch { /* device / server fallback */ }
        if (turn.current !== mine) return;
        speakNow();
      })();
      return;
    }

    setPreparing(true);
    void (async () => {
      try { await bootClientVoice(); } catch { /* device / server fallback */ }
      if (turn.current !== mine) return;
      speakNow();
    })();
  }

  return {
    canListen, canRead, listening, understanding, failed, refused, dismiss: () => setRefused(false),
    reading, preparing, unread, listen, finish: () => active.current?.stop(), read, quiet,
  };
}
