import { sessionEndedEvent } from "../api-url";
import { readAccess } from "../_components/device-access";
import type { Listening, Listener, Microphone, SpokenLanguage } from "../_components/microphone";
import { applyAsrChunk } from "../_components/speech-results";
import { createSpeechEnd } from "../_components/speech-end";
import type { AsrEngine } from "./asr-session";
import { languageFromLidScores, scriptSuggestsLanguage } from "./spoken-language";
import { getVoiceClient } from "./voice-client";

/** On-device TinyASR mic path: 16 kHz mono PCM → worker Session. */
export function findClientMicrophone(asr: AsrEngine): Microphone | null {
  if (typeof AudioContext === "undefined" || !navigator.mediaDevices?.getUserMedia) return null;
  return {
    listen(listener) {
      return listenWithAsr(asr, listener);
    },
  };
}

function downsampleTo16k(input: Float32Array, fromRate: number) {
  if (fromRate === 16_000) return input;
  const ratio = fromRate / 16_000;
  const length = Math.max(1, Math.floor(input.length / ratio));
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    for (let j = start; j < end; j++) sum += input[j]!;
    out[i] = sum / Math.max(1, end - start);
  }
  return out;
}

/** Keep ~2.4 s of audio for language-switch replay (TinyASR is one language per session). */
const RING_SAMPLES = 16_000 * 2.4;
/** Run LID about every 1.2 s of speech. */
const LID_EVERY = 19_200;
const LID_MARGIN = 0.1;

function listenWithAsr(asr: AsrEngine, { language, onText, onLevel, onUnderstanding, onEnd, onError }: Listener): Listening {
  const left = new AbortController();
  // Firefox often refuses a forced 16 kHz context with a live mic — use default and resample.
  let sound: AudioContext;
  try {
    sound = new AudioContext({ sampleRate: 16_000 });
  } catch {
    sound = new AudioContext();
  }
  void sound.resume().catch(() => undefined);
  let stream: MediaStream | undefined;
  let processor: ScriptProcessorNode | AudioWorkletNode | undefined;
  let source: MediaStreamAudioSourceNode | undefined;
  let timer: number | undefined;
  let finished = false;
  const asrState = { committed: "", partial: "" };
  let detected: SpokenLanguage = language;
  let asrGen = 0;
  let lidBusy = false;
  let sinceLid = 0;
  const ring: Float32Array[] = [];
  let ringSamples = 0;

  function release() {
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", hidden);
    window.removeEventListener(sessionEndedEvent, leave);
    try { processor?.disconnect(); } catch { /* */ }
    try { source?.disconnect(); } catch { /* */ }
    stream?.getTracks().forEach((t) => t.stop());
    if (sound.state !== "closed") void sound.close().catch(() => undefined);
  }

  function abort() {
    left.abort();
    finished = true;
    // Drop the mic first so late worker events cannot refill the composer after Cancel.
    release();
    void asr.stop().catch(() => undefined);
  }

  function stop() {
    finished = true;
    onUnderstanding();
    // Release the mic immediately; keep waiting for the worker's final commits.
    stream?.getTracks().forEach((t) => t.stop());
    void (async () => {
      try {
        await Promise.race([
          asr.stop(),
          new Promise<void>((resolve) => window.setTimeout(resolve, 2_500)),
        ]);
        if (left.signal.aborted) return;
        const text = `${asrState.committed} ${asrState.partial}`.replace(/\s+/g, " ").trim();
        if (text) onText(text);
        else onError("failed");
      } catch {
        if (!left.signal.aborted) onError("failed");
      }
      if (!left.signal.aborted) onEnd();
      release();
    })();
  }

  function hidden() {
    if (document.visibilityState === "hidden") leave();
  }
  function leave() {
    if (finished) return;
    abort();
    onEnd();
  }

  function publish() {
    const text = `${asrState.committed} ${asrState.partial}`.replace(/\s+/g, " ").trim();
    if (text) onText(text);
  }

  function pushRing(chunk: Float32Array) {
    ring.push(chunk);
    ringSamples += chunk.length;
    while (ringSamples > RING_SAMPLES && ring.length > 1) {
      ringSamples -= ring.shift()!.length;
    }
  }

  function onAsr(message: Parameters<typeof applyAsrChunk>[1]) {
    if (finished || left.signal.aborted) return;
    applyAsrChunk(asrState, message);
    publish();
  }

  function switchLanguage(next: SpokenLanguage) {
    if (next === detected || finished || left.signal.aborted) return;
    detected = next;
    asrGen += 1;
    const gen = asrGen;
    // Seal open words before the pack flip so earlier English/Hindi is not rewritten.
    if (asrState.partial.trim()) {
      asrState.committed = `${asrState.committed} ${asrState.partial}`.replace(/\s+/g, " ").trim();
      asrState.partial = "";
      publish();
    }
    // Fresh session in the new language for the rest of the utterance (TinyASR is one lang per session).
    asr.start(next, (msg) => {
      if (gen !== asrGen || finished || left.signal.aborted) return;
      onAsr(msg);
    });
  }

  function considerLanguage(pcm: Float32Array) {
    if (lidBusy || finished || left.signal.aborted) return;
    lidBusy = true;
    void asr.scoreLanguage(pcm).then((scores) => {
      lidBusy = false;
      if (!scores || finished || left.signal.aborted) return;
      let next = languageFromLidScores(scores, detected, LID_MARGIN);
      // Live text script can confirm a bad pack (English words on the Hindi model, etc.).
      const fromScript = scriptSuggestsLanguage(`${asrState.committed} ${asrState.partial}`);
      if (fromScript && fromScript !== detected) {
        const favor = fromScript === "en" ? scores.en - scores.hi : scores.hi - scores.en;
        if (favor > -0.05) next = fromScript;
      }
      if (next !== detected) switchLanguage(next);
    }).catch(() => { lidBusy = false; });
  }

  void (async () => {
    window.addEventListener(sessionEndedEvent, leave);
    try {
      await getVoiceClient().ensureAsr(left.signal);
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      if (left.signal.aborted || finished || document.visibilityState === "hidden") {
        release();
        if (!left.signal.aborted) onEnd();
        return;
      }

      source = sound.createMediaStreamSource(stream);
      detected = language;
      asr.start(language, onAsr);

      // ScriptProcessor is deprecated but widely available; 4096 ≈ 256 ms at 16 kHz.
      const node = sound.createScriptProcessor(4096, 1, 1);
      processor = node;
      node.onaudioprocess = (ev) => {
        if (finished || left.signal.aborted) return;
        const input = ev.inputBuffer.getChannelData(0);
        const forAsr = downsampleTo16k(input, sound.sampleRate);
        pushRing(forAsr);
        sinceLid += forAsr.length;
        if (sinceLid >= LID_EVERY) {
          sinceLid = 0;
          const joined = new Float32Array(Math.min(ringSamples, LID_EVERY));
          let off = joined.length;
          for (let i = ring.length - 1; i >= 0 && off > 0; i--) {
            const c = ring[i]!;
            const take = Math.min(c.length, off);
            off -= take;
            joined.set(c.subarray(c.length - take), off);
          }
          considerLanguage(joined);
        }
        asr.push(forAsr.slice());
      };
      const mute = sound.createGain();
      mute.gain.value = 0;
      source.connect(node);
      node.connect(mute);
      mute.connect(sound.destination);

      document.addEventListener("visibilitychange", hidden);
      const meter = sound.createAnalyser();
      meter.fftSize = 1024;
      sound.createMediaStreamSource(stream).connect(meter);
      const wave = new Float32Array(meter.fftSize);
      const ended = createSpeechEnd(performance.now());
      timer = window.setInterval(() => {
        if (finished || left.signal.aborted) return;
        meter.getFloatTimeDomainData(wave);
        const level = Math.sqrt(wave.reduce((sum, v) => sum + v * v, 0) / wave.length);
        onLevel(Math.min(1, level * 7));
        // Meter only — never auto-stop on silence or length; Send / Done / Cancel end listening.
        ended(level, performance.now());
      }, 50);
    } catch (error) {
      release();
      if (left.signal.aborted) return;
      const name = error instanceof DOMException ? error.name : "";
      if (name === "NotAllowedError" || name === "SecurityError") {
        const access = await readAccess("microphone");
        onError(access === "allowed" ? "failed" : "refused");
      } else if (name === "NotFoundError") onError("missing");
      else onError("failed");
      onEnd();
    }
  })();

  return { stop, abort };
}
