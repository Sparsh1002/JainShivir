// Start and end of each line in a recording, in seconds.
type LineTimes = readonly (readonly number[])[];

// A line lights up a moment before its first sound and stays lit through the pause after it.
const early = 0.06;
// A line played alone ends in the middle of the pause after it, where the recording is silent.
const tail = 0.18;

export function lineAt(times: LineTimes, seconds: number) {
  let line = 0;
  while (line + 1 < times.length && seconds >= times[line + 1][0] - early) line++;
  return line;
}

export const startOf = (times: LineTimes, line: number) => line === 0 ? 0 : times[line][0] - early;
export const endOf = (times: LineTimes, line: number) => times[line][1] + tail;
