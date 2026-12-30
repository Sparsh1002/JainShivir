import { useId, type CSSProperties } from "react";

export type KamalMood = "calm" | "think" | "happy" | "sad";

const petal = "M90 132C62 114 60 78 90 40c30 38 28 74 0 92Z";
const vein = "M90 124C86 100 87 76 90 56";
// Back to front: angle, size, row. The flower opens and closes by scaling every angle together.
const petals = [
  [-84, 0.78, 0], [84, 0.78, 0], [-60, 0.92, 0], [60, 0.92, 0], [-36, 1, 0], [36, 1, 0], [-12, 1.06, 0], [12, 1.06, 0],
  [-72, 0.62, 1], [72, 0.62, 1], [-46, 0.72, 1], [46, 0.72, 1], [-22, 0.8, 1], [22, 0.8, 1], [0, 0.72, 2],
] as const;
const rightPage = "M90 126c14-13 42-18 76-12l8 32c-34-6-64-3-84 12Z";
const leftPage = "M90 126c-14-13-42-18-76-12l-8 32c34-6 64-3 84 12Z";
const spark = "l1.600 4.600 4.600 1.600-4.600 1.600-1.600 4.600-1.600-4.600-4.600-1.600 4.600-1.600Z";

// An original symbol: a lotus rising in the light of an open book, for swadhyay and the purity it brings.
// The book lies open behind and below. The flower rests where its pages meet.
export function Kamal({ mood = "calm", className = "" }: { mood?: KamalMood; className?: string }) {
  const id = useId();
  const paint = (name: string) => `url(#${id}${name})`;
  return (
    <svg className={`kamal ${className}`} data-mood={mood} viewBox="0 0 180 170" aria-hidden="true" focusable="false">
      <defs>
        {[["back", "#d81b72", "#ff7fb2"], ["middle", "#f0428f", "#ffc1da"], ["front", "#ff7db3", "#fff1f7"]].map(([name, tip, base]) => (
          <linearGradient key={name} id={id + name} gradientUnits="userSpaceOnUse" x1="90" y1="40" x2="90" y2="132"><stop offset="0" stopColor={tip} /><stop offset="1" stopColor={base} /></linearGradient>
        ))}
        <radialGradient id={`${id}light`}><stop offset="0" stopColor="#ffe9a3" /><stop offset="0.500" stopColor="#ffd6ec" stopOpacity="0.550" /><stop offset="1" stopColor="#ffd6ec" stopOpacity="0" /></radialGradient>
        <linearGradient id={`${id}page`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f1e2fb" /><stop offset="0.600" stopColor="#ffffff" /></linearGradient>
      </defs>
      <ellipse className="kamal-floor" cx="90" cy="163" rx="76" ry="5" />
      <path className="kamal-cover" d="M90 130c-16-12-46-17-80-11L1 154c35-6 67-3 85 10h8c18-13 50-16 85-10l-9-35c-34-6-64-1-80 11Z" />
      <path className="kamal-edge" d="M6 146l-2 5c34-6 65-3 86 11 21-14 52-17 86-11l-2-5Z" />
      <path className="kamal-page" fill={paint("page")} d={leftPage} />
      <path className="kamal-page" fill={paint("page")} d={rightPage} />
      <path className="kamal-lines" d="M20 124c13-1 25 0 36 3M17 134c14-1 28 0 41 4M160 124c-13-1-25 0-36 3M163 134c-14-1-28 0-41 4" />
      <path className="kamal-page kamal-leaf" fill={paint("page")} d={rightPage} />
      <path className="kamal-fold" d="M90 128v30" />
      <circle className="kamal-light" cx="90" cy="96" r="78" fill={paint("light")} />
      <ellipse className="kamal-shade" cx="90" cy="137" rx="44" ry="8" />
      <g className="kamal-flower">
        {petals.map(([turn, size, row], index) => (
          <g key={index} className="kamal-petal" style={{ "--turn": `${turn}deg`, "--size": size } as CSSProperties}>
            <path fill={paint((["back", "middle", "front"] as const)[row])} d={petal} /><path className="kamal-vein" d={vein} />
          </g>
        ))}
      </g>
      <path className="kamal-spark" d={`M22 40${spark}`} /><path className="kamal-spark" d={`M158 32${spark}`} /><path className="kamal-spark" d={`M148 84${spark}`} />
    </svg>
  );
}
