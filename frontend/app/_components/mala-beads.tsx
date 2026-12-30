import { useId, type CSSProperties } from "react";

// Nine beads on a thread that hangs in a soft curve. The large one at the end is the Meru bead.
const beads = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((index) => ({ x: 9 + index * 14.5, y: 9 + 9 * (1 - ((index - 4) / 4) ** 2), size: index === 8 ? 7.4 : 5.6 }));

// Shown only while an answer is awaited. The beads fill one after another, as in a jaap.
export function MalaBeads() {
  const id = useId();
  return (
    <svg className="mala-beads" viewBox="0 0 136 36" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={`${id}on`} cx="0.35" cy="0.3" r="0.85"><stop offset="0" stopColor="#ffe9ad" /><stop offset="0.45" stopColor="#f59a23" /><stop offset="1" stopColor="#b9480b" /></radialGradient>
        <radialGradient id={`${id}meru`} cx="0.35" cy="0.3" r="0.85"><stop offset="0" stopColor="#ffd3ea" /><stop offset="0.45" stopColor="#d93b8c" /><stop offset="1" stopColor="#8b1a8f" /></radialGradient>
      </defs>
      <path className="mala-thread" d="M3 7C30 22 95 24 125 9" />
      {beads.map(({ x, y, size }, index) => (
        <g key={index} style={{ "--bead": index } as CSSProperties}>
          <circle className="mala-empty" cx={x} cy={y} r={size} />
          <circle className="mala-full" cx={x} cy={y} r={size} fill={`url(#${id}${index === 8 ? "meru" : "on"})`} />
        </g>
      ))}
      <path className="mala-tassel" d="M125 17v5m0 0-3.500 9m3.500-9v10m0-10 3.500 9" />
    </svg>
  );
}
