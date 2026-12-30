// Decides when someone has finished speaking, from how loud the microphone is. Times are in milliseconds.
// "quiet" is for how long nobody has spoken, or null when nobody has spoken yet. "still" means that there is nothing but the noise of the room.
const pause = 1_600;
const patience = 8_000;
export const longestQuestion = 29_000;
const glance = 2_000;
const faint = 0.008;
// Far below any spoken word, also a whispered one. Between the two it can be a quiet word.
const silent = 0.0025;

export function createSpeechEnd(start: number) {
  let recent: { level: number; at: number }[] = [];
  let lastLoud: number | null = null;
  return (level: number, now: number) => {
    // A microphone that is still starting gives plain zeros, which say nothing about the room.
    if (level > 0) recent.push({ level, at: now });
    recent = recent.filter(({ at }) => now - at <= glance);
    // People pause between words, so the quietest moment of the last two seconds is the noise of the room.
    const room = now - start < glance ? 0 : Math.min(...recent.map((one) => one.level), 1);
    if (level > Math.max(faint, room * 2.5)) lastLoud = now;
    const quiet = lastLoud === null ? null : now - lastLoud;
    const still = level <= Math.max(silent, Math.min(...recent.map((one) => one.level)) * 1.5);
    return { quiet, still, ended: now - start >= longestQuestion || (quiet === null ? now - start >= patience : quiet >= pause) };
  };
}
