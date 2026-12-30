"use client";

import { animate } from "motion/react";
import { useEffect, useState } from "react";
import { useCalm } from "./device-preferences";

const colors = ["#ffb02e", "#ff5c7a", "#a855f7", "#2ee6a6", "#38bdf8"];

// Loaded only when there is something to celebrate, and skipped when the device asks for less motion.
export function useConfetti(when: boolean, big = false) {
  const still = useCalm();
  useEffect(() => {
    if (!when || still) return;
    let current = true;
    void import("canvas-confetti").then(({ default: confetti }) => {
      if (!current) return;
      const shared = { colors, disableForReducedMotion: true, zIndex: 10 };
      if (big) {
        void confetti({ ...shared, particleCount: 90, angle: 60, spread: 70, origin: { x: 0, y: 0.75 } });
        void confetti({ ...shared, particleCount: 90, angle: 120, spread: 70, origin: { x: 1, y: 0.75 } });
      } else void confetti({ ...shared, particleCount: 70, spread: 75, startVelocity: 34, origin: { y: 0.65 } });
    }, () => undefined);
    return () => { current = false; };
  }, [when, big, still]);
}

export function CountUp({ value, from = 0 }: { value: number; from?: number }) {
  const still = useCalm();
  const [shown, setShown] = useState(from);
  useEffect(() => {
    if (still) return;
    const run = animate(from, value, { duration: 0.9, delay: from ? 0.7 : 0, ease: "easeOut", onUpdate: (next) => setShown(Math.round(next)) });
    return () => run.stop();
  }, [value, from, still]);
  return <><span aria-hidden="true">{still ? value : shown}</span><span className="sr-only">{value}</span></>;
}
