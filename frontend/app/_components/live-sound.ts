// Sound that is still being made. The server sends each sentence in parts, and this plays them without a seam.

const rate = 24_000;
// How long to wait before each new try, when a sentence does not arrive. In the meantime it is simply quiet.
export const retryAfter = [500, 2_000, 5_000, 10_000, 20_000];
// If the voice falls behind in the middle of a sentence, it goes on when this many seconds are ready.
const reserve = 0.8;
// A pause up to this long sounds natural. After that, the person sees that the voice is being prepared.
const calm = 700;

// Mu-law, the simple format of telephones: one byte for each sample.
const loudness = Float32Array.from({ length: 256 }, (_, byte) => {
  const value = ~byte & 255;
  const size = ((((value & 15) << 3) + 132) << ((value >> 4) & 7)) - 132;
  return (value & 128 ? -size : size) / 32_768;
});
export const fromMulaw = (bytes: Uint8Array) => Float32Array.from(bytes, (byte) => loudness[byte]);

// "used_up" means that asking again today is useless.
export class NoVoice extends Error {
  readonly usedUp: boolean;
  constructor(usedUp = false) {
    super("No voice");
    this.usedUp = usedUp;
  }
}

export type LiveSound = {
  parts: Float32Array<ArrayBuffer>[];
  // A sentence in another format arrives in one piece and has to be decoded first.
  file?: Blob;
  state: "coming" | "whole" | "failed";
  usedUp: boolean;
  watch: (onChange: () => void) => () => void;
};

export function receive(asked: Promise<Response>): LiveSound {
  const watchers = new Set<() => void>();
  const sound: LiveSound = { parts: [], state: "coming", usedUp: false, watch: (onChange) => { watchers.add(onChange); return () => watchers.delete(onChange); } };
  const change = (state: LiveSound["state"]) => {
    sound.state = state;
    for (const onChange of [...watchers]) onChange();
  };
  const read = async () => {
    const response = await asked;
    if (!response.ok) throw new NoVoice(response.status === 429 && (await response.json().catch(() => null) as { error?: string } | null)?.error === "used_up");
    if (!response.headers.get("content-type")?.startsWith("audio/x-mulaw")) sound.file = await response.blob();
    else if (!response.body?.getReader) sound.parts.push(fromMulaw(new Uint8Array(await response.arrayBuffer())));
    else {
      const reader = response.body.getReader();
      for (let part = await reader.read(); !part.done; part = await reader.read()) {
        sound.parts.push(fromMulaw(part.value));
        change("coming");
      }
    }
    change("whole");
  };
  read().catch((error: unknown) => {
    sound.usedUp = error instanceof NoVoice && error.usedUp;
    change("failed");
  });
  return sound;
}

// The finished sentence as a file, for players that need one.
export function whole(sound: LiveSound): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const look = () => {
      if (sound.state === "coming") return;
      stop();
      if (sound.state === "failed") reject(new NoVoice(sound.usedUp));
      else resolve(sound.file ?? toWav(sound.parts));
    };
    const stop = sound.watch(look);
    look();
  });
}

function toWav(parts: Float32Array[]) {
  const length = parts.reduce((sum, part) => sum + part.length, 0);
  const view = new DataView(new ArrayBuffer(44 + length * 2));
  const write = (at: number, text: string) => { for (let index = 0; index < text.length; index++) view.setUint8(at + index, text.charCodeAt(index)); };
  write(0, "RIFF"); view.setUint32(4, 36 + length * 2, true); write(8, "WAVEfmt "); view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); view.setUint16(22, 1, true); view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true); view.setUint16(34, 16, true); write(36, "data"); view.setUint32(40, length * 2, true);
  let at = 44;
  for (const part of parts) for (const value of part) { view.setInt16(at, value * 32_767, true); at += 2; }
  return new Blob([view.buffer], { type: "audio/wav" });
}

type Stream = {
  context: AudioContext;
  count: number;
  // Asks for a sentence. "again" asks anew after a failure.
  sound: (index: number, again: boolean) => LiveSound;
  // Seconds of quiet after a sentence.
  pause: (index: number) => number;
  onStart: () => void;
  onWait: (waiting: boolean) => void;
  // "never" means that no sound was heard at all.
  onEnd: (how: "complete" | "broken" | "never") => void;
};

// Plays the sentences in order, each as soon as enough of it has arrived. When the voice cannot keep up, it pauses and then goes on.
export function playStream({ context, count, sound, pause, onStart, onWait, onEnd }: Stream) {
  const playing = new Set<AudioBufferSourceNode>();
  const timers = new Set<ReturnType<typeof setTimeout>>();
  let over = false;
  let heard = false;
  let waiting = false;
  let index = 0;
  let tries = 0;
  let until = 0; // when the sound so far ends, on the clock of the context
  let played = 0; // parts of this sentence that have been handed over
  let current: LiveSound;
  let unwatch = () => {};
  let notice: ReturnType<typeof setTimeout> | undefined;

  const later = (run: () => void, ms: number) => {
    const timer = setTimeout(() => { timers.delete(timer); if (!over) run(); }, ms);
    timers.add(timer);
    return timer;
  };
  const stop = () => {
    over = true;
    unwatch();
    for (const timer of timers) clearTimeout(timer);
    for (const source of playing) source.stop();
    playing.clear();
  };
  const end = (how: "complete" | "broken" | "never") => { stop(); onEnd(how); };
  const wait = (on: boolean) => {
    if (waiting === on || !heard) return;
    waiting = on;
    onWait(on);
  };
  // Says so only when the quiet lasts longer than a natural pause.
  const watchQuiet = () => {
    if (notice) { clearTimeout(notice); timers.delete(notice); }
    if (heard) notice = later(() => wait(true), Math.max(0, until - context.currentTime) * 1_000 + calm);
  };

  function play(samples: Float32Array<ArrayBuffer>, sampleRate = rate) {
    if (!samples.length) return;
    const buffer = context.createBuffer(1, samples.length, sampleRate);
    buffer.copyToChannel(samples, 0);
    hand(buffer);
  }
  function hand(buffer: AudioBuffer) {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    playing.add(source);
    source.onended = () => playing.delete(source);
    const start = Math.max(until, context.currentTime + 0.05);
    source.start(start);
    until = start + buffer.duration;
    if (!heard) {
      heard = true;
      onStart();
    }
    wait(false);
    watchQuiet();
  }

  function begin(again: boolean) {
    unwatch();
    played = 0;
    current = sound(index, again);
    unwatch = current.watch(look);
    look();
  }

  function look() {
    if (over) return;
    if (current.state === "failed") return fail();
    if (current.file && current.state === "whole") {
      const mine = current;
      unwatch();
      void mine.file!.arrayBuffer().then((bytes) => context.decodeAudioData(bytes)).then((buffer) => {
        if (over || mine !== current) return;
        hand(buffer);
        next();
      }, () => { if (!over && mine === current) fail(); });
      return;
    }
    const fresh = current.parts.slice(played);
    const seconds = fresh.reduce((sum, part) => sum + part.length, 0) / rate;
    const behind = played > 0 && context.currentTime > until;
    if (current.state === "coming" && behind && seconds < reserve) return;
    for (const part of fresh) play(part);
    played = current.parts.length;
    if (current.state === "whole") next();
  }

  function next() {
    unwatch();
    tries = 0;
    until += pause(index);
    index++;
    if (index < count) return begin(false);
    if (notice) clearTimeout(notice);
    later(() => end("complete"), Math.max(0, until - context.currentTime) * 1_000);
  }

  // Before the first sound, something else can still speak. After it, the same voice is waited for.
  function fail() {
    unwatch();
    if (!heard) return end("never");
    if (current.usedUp || tries >= retryAfter.length) return void later(() => end("broken"), Math.max(0, until - context.currentTime) * 1_000);
    later(() => begin(true), retryAfter[tries++]);
  }

  begin(false);
  return stop;
}
