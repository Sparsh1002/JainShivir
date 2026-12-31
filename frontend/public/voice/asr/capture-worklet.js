/** 16 kHz mono capture worklet — resamples in the audio thread, posts transferable PCM. */
class JainCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._phase = 0;
    this._from = sampleRate;
    this._ratio = sampleRate / 16_000;
  }

  process(inputs) {
    const input = inputs[0] && inputs[0][0];
    if (!input || !input.length) return true;
    if (this._from === 16_000) {
      const copy = new Float32Array(input.length);
      copy.set(input);
      this.port.postMessage({ type: "pcm", samples: copy }, [copy.buffer]);
      return true;
    }
    const ratio = this._ratio;
    const length = Math.max(1, Math.floor((input.length - this._phase) / ratio));
    const out = new Float32Array(length);
    let phase = this._phase;
    for (let i = 0; i < length; i++) {
      const start = Math.floor(phase);
      const end = Math.min(input.length, Math.floor(phase + ratio));
      let sum = 0;
      for (let j = start; j < end; j++) sum += input[j];
      out[i] = sum / Math.max(1, end - start);
      phase += ratio;
    }
    this._phase = phase - input.length;
    if (this._phase < 0) this._phase = 0;
    this.port.postMessage({ type: "pcm", samples: out }, [out.buffer]);
    return true;
  }
}

registerProcessor("jain-capture", JainCaptureProcessor);
