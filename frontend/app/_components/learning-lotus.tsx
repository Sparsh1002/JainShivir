import { useId, type CSSProperties } from "react";
import { petalPlaces } from "./presence";

const outerPetal = "M100 92C80 72 78 34 100 8c22 26 20 64 0 84Z";
const innerPetal = "M100 94C86 80 85 56 100 38c15 18 14 42 0 56Z";

// A lotus seen from above, with one petal for each topic of the notes. A topic that was talked about has its own petal open and coloured.
export function LearningLotus({ topics, open, className = "" }: { topics: string[]; open: string[]; className?: string }) {
  const id = useId();
  const places = petalPlaces(topics.length);
  return (
    <svg className={`learning-lotus ${className}`} viewBox="0 0 200 200" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}outer`} gradientUnits="userSpaceOnUse" x1="100" y1="8" x2="100" y2="92"><stop offset="0" stopColor="#d81b72" /><stop offset="0.55" stopColor="#ff6fae" /><stop offset="1" stopColor="#ffc6df" /></linearGradient>
        <linearGradient id={`${id}inner`} gradientUnits="userSpaceOnUse" x1="100" y1="38" x2="100" y2="94"><stop offset="0" stopColor="#ff7db3" /><stop offset="1" stopColor="#fff1f7" /></linearGradient>
        <radialGradient id={`${id}heart`} cx="0.4" cy="0.35" r="0.75"><stop offset="0" stopColor="#fff3c4" /><stop offset="0.6" stopColor="#ffc53d" /><stop offset="1" stopColor="#e08a0b" /></radialGradient>
      </defs>
      {places.map(({ outer, turn }, index) => (
        <path key={topics[index]} d={outer ? outerPetal : innerPetal} transform={`rotate(${turn} 100 100)`} style={{ "--petal": index } as CSSProperties}
          className="lotus-petal" data-open={open.includes(topics[index]) || undefined} fill={open.includes(topics[index]) ? `url(#${id}${outer ? "outer" : "inner"})` : undefined} />
      ))}
      <circle cx="100" cy="100" r="13" fill={`url(#${id}heart)`} />
      {[0, 60, 120, 180, 240, 300].map((turn) => <circle key={turn} className="lotus-seed" cx="100" cy="93" r="1.6" transform={`rotate(${turn} 100 100)`} />)}
    </svg>
  );
}
