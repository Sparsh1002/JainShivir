import { sessionEndedEvent } from "../api-url";
import { readAccess } from "../_components/device-access";
import type { Listening, Listener, Microphone, SpokenLanguage } from "../_components/microphone";
import { applyAsrChunk } from "../_components/speech-results";
import type { AsrEngine } from "./asr-session";
import { languageFromLidScores, scriptSuggestsLanguage } from "./spoken-language";
import { voiceMarkEnd, voiceMarkStart } from "./voice-metrics";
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
/** First LID after ~0.6 s so English/Hindi packs lock sooner. */
const LID_FIRST = 9_600;
/** Later LID about every 1.0 s of speech. */
const LID_EVERY = 16_000;
const LID_MARGIN = 0.08;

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
  let meterSource: MediaStreamAudioSourceNode | undefined;
  let mute: GainNode | undefined;
  let timer: number | undefined;
  /** Mic capture stopped — still accept final worker events until `closed`. */
  let captureClosed = false;
  let closed = false;
  const asrState = { committed: "", partial: "" };
  let detected: SpokenLanguage = language;
  let listenSession = 0;
  let lidBusy = false;
  let sinceLid = 0;
  let lidChecks = 0;
  const ring: Float32Array[] = [];
  let ringSamples = 0;
  let ringStart = 0;
  let sawPartial = false;

  function trimRing() {
    while (ringSamples > RING_SAMPLES && ringStart < ring.length - 1) {
      ringSamples -= ring[ringStart]!.length;
      ringStart += 1;
    }
    if (ringStart > 8) {
      ring.splice(0, ringStart);
      ringStart = 0;
    }
  }

  function release() {
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", hidden);
    window.removeEventListener(sessionEndedEvent, leave);
    try { processor?.disconnect(); } catch { /* */ }
    try { source?.disconnect(); } catch { /* */ }
    try { meterSource?.disconnect(); } catch { /* */ }
    try { mute?.disconnect(); } catch { /* */ }
    stream?.getTracks().forEach((t) => t.stop());
    if (sound.state !== "closed") void sound.close().catch(() => undefined);
  }

  function abort() {
    left.abort();
    captureClosed = true;
    closed = true;
    release();
    void asr.stop().catch(() => undefined);
  }

  function stop() {
    captureClosed = true;
    onUnderstanding();
    // Release the mic immediately; keep waiting for the worker's final commits.
    try { processor?.disconnect(); } catch { /* */ }
    stream?.getTracks().forEach((t) => t.stop());
    voiceMarkStart("asr-stop-to-final");
    void (async () => {
      try {
        await Promise.race([
          asr.stop(),
          new Promise<void>((resolve) => window.setTimeout(resolve, 2_500)),
        ]);
        if (left.signal.aborted) return;
        voiceMarkEnd("asr-stop-to-final");
        const text = `${asrState.committed} ${asrState.partial}`.replace(/\s+/g, " ").trim();
        if (text) onText(text);
        else onError("failed");
      } catch {
        if (!left.signal.aborted) onError("failed");
      }
      closed = true;
      if (!left.signal.aborted) onEnd();
      release();
    })();
  }

  function hidden() {
    if (document.visibilityState === "hidden") leave();
  }
  function leave() {
    if (closed || captureClosed) return;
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
    trimRing();
  }

  function onAsr(message: Parameters<typeof applyAsrChunk>[1] & { session?: number }) {
    if (closed || left.signal.aborted) return;
    if (message.session != null && message.session !== listenSession) return;
    applyAsrChunk(asrState, message);
    if (!sawPartial && (asrState.partial || asrState.committed)) {
      sawPartial = true;
      voiceMarkEnd("asr-first-partial");
    }
    publish();
  }

  function switchLanguage(next: SpokenLanguage) {
    if (next === detected || closed || left.signal.aborted) return;
    detected = next;
    // Never seal wrong-pack open words into committed — they poison the draft.
    asrState.partial = "";
    publish();
    const chunks = ring.slice(ringStart).map((c) => c.slice());
    const early = asrState.committed.trim();
    const earlyWords = early ? early.split(/\s+/).length : 0;
    // Early flips: replay the ring in the correct pack. Later flips keep committed text.
    if (earlyWords <= 4) {
      listenSession = asr.replay(next, chunks, (msg) => {
        if (closed || left.signal.aborted) return;
        onAsr(msg);
      });
      return;
    }
    listenSession = asr.start(next, (msg) => {
      if (closed || left.signal.aborted) return;
      onAsr(msg);
    });
  }

  function considerLanguage(pcm: Float32Array) {
    if (lidBusy || closed || left.signal.aborted || captureClosed) return;
    lidBusy = true;
    void asr.scoreLanguage(pcm).then((scores) => {
      lidBusy = false;
      if (!scores || closed || left.signal.aborted) return;
      let next = languageFromLidScores(scores, detected, LID_MARGIN);
      const fromScript = scriptSuggestsLanguage(`${asrState.committed} ${asrState.partial}`);
      if (fromScript && fromScript !== detected) {
        const favor = fromScript === "en" ? scores.en - scores.hi : scores.hi - scores.en;
        // Script mismatch with near-tie LID → trust the live caption script.
        if (favor > -0.08) next = fromScript;
      }
      if (next !== detected) switchLanguage(next);
    }).catch(() => { lidBusy = false; });
  }

  function handlePcm(forAsr: Float32Array) {
    if (captureClosed || closed || left.signal.aborted) return;
    pushRing(forAsr);
    sinceLid += forAsr.length;
    const need = lidChecks === 0 ? LID_FIRST : LID_EVERY;
    if (sinceLid >= need && !lidBusy) {
      sinceLid = 0;
      lidChecks += 1;
      const window = Math.min(ringSamples, Math.max(need, LID_EVERY));
      const joined = new Float32Array(window);
      let off = joined.length;
      for (let i = ring.length - 1; i >= ringStart && off > 0; i--) {
        const c = ring[i]!;
        const take = Math.min(c.length, off);
        off -= take;
        joined.set(c.subarray(c.length - take), off);
      }
      considerLanguage(joined);
    }
    asr.push(forAsr);
  }

  async function attachCapture() {
    source = sound.createMediaStreamSource(stream!);
    mute = sound.createGain();
    mute.gain.value = 0;

    const workletOk = typeof AudioWorkletNode !== "undefined" && !!sound.audioWorklet;
    if (workletOk) {
      try {
        await sound.audioWorklet.addModule("/voice/asr/capture-worklet.js");
        const node = new AudioWorkletNode(sound, "jain-capture", { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1 });
        processor = node;
        node.port.onmessage = (ev) => {
          const samples = ev.data?.samples as Float32Array | undefined;
          if (samples) handlePcm(samples);
        };
        source.connect(node);
        node.connect(mute);
        mute.connect(sound.destination);
        return;
      } catch {
        // Fall through to ScriptProcessor on older WebViews.
      }
    }

    const node = sound.createScriptProcessor(4096, 1, 1);
    processor = node;
    node.onaudioprocess = (ev) => {
      if (captureClosed || closed || left.signal.aborted) return;
      const input = ev.inputBuffer.getChannelData(0);
      const forAsr = downsampleTo16k(input, sound.sampleRate);
      // Own a copy — the input buffer is reused by the audio thread.
      handlePcm(forAsr === input ? forAsr.slice() : forAsr);
    };
    source.connect(node);
    node.connect(mute);
    mute.connect(sound.destination);
  }

  void (async () => {
    window.addEventListener(sessionEndedEvent, leave);
    try {
      await getVoiceClient().ensureAsr(left.signal);
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      if (left.signal.aborted || closed || document.visibilityState === "hidden") {
        release();
        if (!left.signal.aborted) onEnd();
        return;
      }

      detected = language;
      voiceMarkStart("asr-first-partial");
      listenSession = asr.start(language, onAsr);
      await attachCapture();

      document.addEventListener("visibilitychange", hidden);
      const meter = sound.createAnalyser();
      meter.fftSize = 1024;
      meterSource = sound.createMediaStreamSource(stream);
      meterSource.connect(meter);
      const wave = new Float32Array(meter.fftSize);
      timer = window.setInterval(() => {
        if (closed || left.signal.aborted) return;
        meter.getFloatTimeDomainData(wave);
        let sum = 0;
        for (let i = 0; i < wave.length; i++) sum += wave[i]! * wave[i]!;
        const level = Math.sqrt(sum / wave.length);
        onLevel(Math.min(1, level * 7));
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
