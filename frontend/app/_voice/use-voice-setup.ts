"use client";

import { useEffect, useState } from "react";
import {
  allVoiceAssetIds, getModelStore, readVoiceReadyFlag, readVoiceSkipFlag,
  voiceLooksInstalled, writeVoiceReadyFlag, writeVoiceSkipFlag,
} from "./model-store";
import { emitVoiceProgress, getVoiceProgress, subscribeVoiceProgress, type VoiceProgress } from "./progress";
import { warmVoiceModels } from "./warm-voice";

export type VoiceSetupState = {
  /** True while we still need to show the setup screen. */
  blocking: boolean;
  /** Models + workers ready (not skipped / unsupported). */
  ready: boolean;
  progress: VoiceProgress;
  error: string | null;
  retry: () => void;
  /** Continue into chat without waiting — downloads keep going in the background. */
  skip: () => void;
};

/**
 * First open of AI chat: download packs in parallel and boot workers.
 * Skip only unblocks the UI; background warm keeps fetching so read-aloud works soon after.
 */
export function useVoiceSetup(active: boolean): VoiceSetupState {
  const skippedAtStart = typeof window !== "undefined" && readVoiceSkipFlag();
  const installedHint = typeof window !== "undefined" && voiceLooksInstalled();
  const flagged = typeof window !== "undefined" && readVoiceReadyFlag();
  const [ready, setReady] = useState(flagged);
  // Do not flash the download screen when this manifest version is already on the device.
  const [blocking, setBlocking] = useState(!installedHint && !skippedAtStart);
  const [progress, setProgress] = useState<VoiceProgress>(getVoiceProgress);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => subscribeVoiceProgress(setProgress), []);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    const stop = new AbortController();

    void (async () => {
      try {
        const { canUseClientVoice, getVoiceClient } = await import("./voice-client");
        if (!canUseClientVoice()) {
          if (cancelled) return;
          setReady(true);
          setBlocking(false);
          return;
        }

        // Soft skip: chat opens, packs still warm in the background.
        if (readVoiceSkipFlag() && !readVoiceReadyFlag()) {
          setBlocking(false);
          setReady(false);
          const ok = await warmVoiceModels(stop.signal);
          if (cancelled) return;
          if (ok) {
            setReady(true);
            setError(null);
          }
          return;
        }

        emitVoiceProgress({
          stage: "checking", label: "Checking voice on this device…", detail: "", feature: "all", fraction: 0.02,
        });
        const store = getModelStore();
        // Only fetch what is missing or corrupt for this content stamp — never re-prompt when packs are intact.
        const missing = await store.missing(allVoiceAssetIds());
        if (cancelled) return;

        if (missing.length === 0) {
          // Intact on disk — open chat immediately and boot workers in the background.
          setBlocking(false);
        } else if (voiceLooksInstalled() || readVoiceSkipFlag()) {
          // Partial loss / corruption after a prior install — repair quietly; chat stays open.
          setBlocking(false);
          setError(null);
          await store.ensureAll(stop.signal, true);
          if (cancelled || stop.signal.aborted) return;
        } else {
          // First-time download: show progress in front of the user.
          setReady(false);
          setBlocking(true);
          setError(null);
          await store.ensureAll(stop.signal, false);
          if (cancelled || stop.signal.aborted) return;
          setBlocking(false);
        }

        // Load ASR + TTS together as soon as chat is open — before Speak / Listen taps.
        emitVoiceProgress({
          stage: "loading", label: "Starting voice…", detail: "Almost ready", feature: "all", fraction: 0.92,
        });
        const client = getVoiceClient();
        await Promise.all([client.ensureAsr(stop.signal), client.ensureTts(stop.signal)]);
        if (cancelled || stop.signal.aborted) return;

        writeVoiceReadyFlag();
        emitVoiceProgress({ stage: "ready", label: "Ready", detail: "", feature: "all", fraction: 1 });
        setReady(true);
        setBlocking(false);
        setError(null);
      } catch (err) {
        if (cancelled || stop.signal.aborted) return;
        const message = err instanceof Error ? err.message : String(err);
        setError(message);
        emitVoiceProgress({ stage: "error", label: "Could not finish downloading", detail: message, feature: "all" });
        // Do not trap the person on the error screen forever — open chat and keep retrying behind it.
        setBlocking(false);
        setReady(false);
        window.setTimeout(() => {
          if (!cancelled) void warmVoiceModels();
        }, 8_000);
      }
    })();

    return () => {
      cancelled = true;
      stop.abort();
    };
  }, [active, attempt]);

  // While chat stays open and voice is not ready, quietly retry (cache cleared, flaky CDN, prior skip).
  useEffect(() => {
    if (!active || ready) return;
    const tick = window.setInterval(() => { void warmVoiceModels(); }, 60_000);
    return () => window.clearInterval(tick);
  }, [active, ready]);

  return {
    blocking: active && blocking,
    ready,
    progress,
    error,
    retry: () => { setError(null); setBlocking(true); setAttempt((n) => n + 1); },
    skip: () => {
      writeVoiceSkipFlag();
      setReady(false);
      setBlocking(false);
      setError(null);
      // Stay on "downloading" so the in-chat banner explains background warm (do not fake ready).
      emitVoiceProgress({
        stage: "downloading",
        label: "Downloading voice models…",
        detail: "Chat is open — voice keeps downloading",
        feature: "all",
        fraction: Math.max(0.15, getVoiceProgress().fraction || 0.15),
      });
      void warmVoiceModels().then((ok) => { if (ok) setReady(true); });
    },
  };
}
