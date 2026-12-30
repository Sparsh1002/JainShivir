// The account id follows, so people who share a phone each have their own timer.
export const samayikKey = "shivir-samayik-ends-at:";
const samayikMinutes = 48;
export const samayikBeads = 108;
const duration = samayikMinutes * 60_000;

export function startSamayik(now: number) {
  return now + duration;
}

// Saved with the end is the last time the running timer was seen. An older entry has only the end.
export const savedSamayik = (endsAt: number, now: number) => `${endsAt} ${now}`;

// A saved timer is only worth restoring while it is still running. If the phone's clock was set back meanwhile, what was left when it was last seen is still left.
export function restoreSamayik(saved: string | null, now: number) {
  const [endsAt, seen = 0] = (saved ?? "").split(" ").map(Number);
  if (!Number.isSafeInteger(endsAt) || !Number.isSafeInteger(seen)) return null;
  const last = Math.max(seen, endsAt - duration);
  const end = now < last ? now + endsAt - last : endsAt;
  return end > now ? end : null;
}

type Clocks = { wall: number; steady: number };
export const readClocks = (): Clocks => ({ wall: Date.now(), steady: performance.now() });

// The end of a running Samayik after a look at both clocks. A sleeping phone can stop the steady clock, and then the wall clock is right to be ahead.
// So a step forward counts as a changed clock only when the page was awake all the time. A step back is always one.
export function followClock(endsAt: number, before: Clocks, now: Clocks, awake: boolean) {
  const jump = now.wall - before.wall - (now.steady - before.steady);
  const moved = jump < -2_000 || (awake && jump > 2_000) ? endsAt + Math.round(jump) : endsAt;
  return Math.min(moved, now.wall + duration);
}

export function samayikProgress(endsAt: number | null, now: number) {
  const left = endsAt === null ? duration : Math.min(duration, Math.max(0, endsAt - now));
  const seconds = Math.ceil(left / 1_000);
  return {
    complete: endsAt !== null && left === 0,
    lit: endsAt === null ? 0 : Math.floor((duration - left) / duration * samayikBeads),
    clock: `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`,
  };
}
