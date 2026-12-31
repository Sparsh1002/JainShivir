"use client";

import { useEffect, useRef } from "react";
import { useCalm, useDevicePreferences } from "./device-preferences";
import type { WorkspaceView } from "./workspace-access";
import { viewTone } from "./workspace-access";

type Scene = WorkspaceView | "entry";
type Draw = (pen: CanvasRenderingContext2D, size: number) => void;
type Mote = { x: number; y: number; size: number; depth: number; phase: number; color: string };

const petal: Draw = (pen, size) => {
  pen.moveTo(0, -size);
  pen.bezierCurveTo(size * 0.9, -size * 0.3, size * 0.7, size * 0.7, 0, size);
  pen.bezierCurveTo(-size * 0.7, size * 0.7, -size * 0.9, -size * 0.3, 0, -size);
  pen.fill();
};
const leaf: Draw = (pen, size) => {
  pen.moveTo(0, -size);
  pen.quadraticCurveTo(size, 0, 0, size);
  pen.quadraticCurveTo(-size, 0, 0, -size);
  pen.fill();
  pen.beginPath();
  pen.moveTo(0, -size * 0.6);
  pen.lineTo(0, size * 1.4);
  pen.stroke();
};
const bubble: Draw = (pen, size) => {
  pen.arc(0, 0, size, 0, Math.PI * 2);
  pen.stroke();
  pen.globalAlpha *= 0.35;
  pen.fill();
  pen.globalAlpha /= 0.35;
  pen.beginPath();
  pen.arc(0, 0, size * 0.65, Math.PI * 1.05, Math.PI * 1.45);
  pen.stroke();
};
const page: Draw = (pen, size) => {
  pen.roundRect(-size * 0.75, -size, size * 1.5, size * 2, size * 0.25);
  pen.stroke();
  pen.beginPath();
  for (const line of [-0.45, 0, 0.45]) {
    pen.moveTo(-size * 0.4, size * line);
    pen.lineTo(size * (line > 0 ? 0.1 : 0.4), size * line);
  }
  pen.stroke();
};
const heart: Draw = (pen, size) => {
  pen.moveTo(0, size * 0.9);
  pen.bezierCurveTo(-size * 1.7, -size * 0.2, -size * 0.8, -size * 1.3, 0, -size * 0.45);
  pen.bezierCurveTo(size * 0.8, -size * 1.3, size * 1.7, -size * 0.2, 0, size * 0.9);
  pen.fill();
};
const sparkle: Draw = (pen, size) => {
  pen.moveTo(0, -size);
  pen.quadraticCurveTo(0, 0, size, 0);
  pen.quadraticCurveTo(0, 0, 0, size);
  pen.quadraticCurveTo(0, 0, -size, 0);
  pen.quadraticCurveTo(0, 0, 0, -size);
  pen.fill();
};
const dot: Draw = (pen, size) => {
  pen.arc(0, 0, size * 0.4, 0, Math.PI * 2);
  pen.fill();
};

// fall and sway are in pixels, per second and side to side. turn is in radians per second.
const scenes: Record<Scene, { draw: Draw; fall: number; sway: number; turn: number; twinkle?: boolean; linked?: boolean }> = {
  entry: { draw: petal, fall: 16, sway: 26, turn: 0.5 },
  home: { draw: petal, fall: 16, sway: 26, turn: 0.5 },
  shivir: { draw: leaf, fall: 24, sway: 38, turn: 0.8 },
  quizzes: { draw: bubble, fall: -26, sway: 14, turn: 0 },
  library: { draw: page, fall: -14, sway: 12, turn: 0.18 },
  family: { draw: heart, fall: -20, sway: 20, turn: 0 },
  guide: { draw: sparkle, fall: -14, sway: 24, turn: 0.6, twinkle: true },
  dashboard: { draw: bubble, fall: -18, sway: 16, turn: 0 },
  staff: { draw: dot, fall: -6, sway: 40, turn: 0, linked: true },
  activity: { draw: page, fall: -10, sway: 14, turn: 0.12 },
  feedback: { draw: bubble, fall: -12, sway: 18, turn: 0 },
  help: { draw: petal, fall: 12, sway: 22, turn: 0.4 },
  profile: { draw: sparkle, fall: -5, sway: 8, turn: 0.2, twinkle: true },
};
const chosenScene = { petals: "home", leaves: "shivir", stars: "profile" } as const;
const frameMs = 1000 / 30;
const linkReach = 150;

// A slow moving background with its own shapes in each section. Decorative only, so it stays faint and behind everything.
export function Ambient({ scene }: { scene: Scene }) {
  const { background } = useDevicePreferences();
  return (
    <div className="ambient" data-still={background === "off" || undefined} data-tone={scene === "entry" ? "home" : viewTone(scene)} data-scene={scene} aria-hidden="true" key={scene}>
      {background !== "off" && <Motes scene={background === "page" ? scene : chosenScene[background]} />}
    </div>
  );
}

function Motes({ scene }: { scene: Scene }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const still = useCalm();

  useEffect(() => {
    const surface = canvas.current;
    const pen = surface?.getContext("2d");
    if (!surface || !pen) return;
    const { draw, fall, sway, turn, twinkle, linked } = scenes[scene];
    const style = getComputedStyle(surface);
    const colors = ["--fill-from", "--fill-to", "--glow"].map((name) => style.getPropertyValue(name).trim());
    const pointer = { x: -999, y: -999 };
    let motes: Mote[] = [];
    let width = 0;
    let height = 0;
    let time = 0;
    let last = 0;
    let frame = 0;

    function paint(seconds: number) {
      if (!pen || !width) return;
      time += seconds;
      pen.clearRect(0, 0, width, height);
      const placed = motes.map((mote) => {
        mote.y += fall * mote.depth * seconds;
        const margin = mote.size * 2;
        if (mote.y > height + margin) mote.y = -margin;
        if (mote.y < -margin) mote.y = height + margin;
        let x = mote.x * width + Math.sin(time * 0.5 + mote.phase) * sway;
        let y = mote.y;
        const away = Math.hypot(x - pointer.x, y - pointer.y);
        if (away < 130 && away > 0) {
          const push = (130 - away) * 0.35;
          x += (x - pointer.x) / away * push;
          y += (y - pointer.y) / away * push;
        }
        return { mote, x, y };
      });
      if (linked) {
        placed.forEach((one, index) => {
          for (const other of placed.slice(index + 1)) {
            const gap = Math.hypot(one.x - other.x, one.y - other.y);
            if (gap > linkReach) continue;
            pen.globalAlpha = (1 - gap / linkReach) * 0.35;
            pen.strokeStyle = one.mote.color;
            pen.lineWidth = 1.5;
            pen.beginPath();
            pen.moveTo(one.x, one.y);
            pen.lineTo(other.x, other.y);
            pen.stroke();
          }
        });
      }
      for (const { mote, x, y } of placed) {
        pen.save();
        pen.translate(x, y);
        pen.rotate(turn ? Math.sin(time * turn + mote.phase) * 0.9 + mote.phase : 0);
        pen.globalAlpha = 0.16 + mote.depth * 0.2;
        if (twinkle) pen.globalAlpha *= 0.55 + 0.45 * Math.sin(time * 1.6 + mote.phase);
        pen.fillStyle = mote.color;
        pen.strokeStyle = mote.color;
        pen.lineWidth = 1.5;
        pen.beginPath();
        draw(pen, mote.size);
        pen.restore();
      }
    }

    function resize() {
      if (!surface || !pen) return;
      const ratio = Math.min(1.5, window.devicePixelRatio || 1);
      const oldHeight = height;
      width = surface.clientWidth;
      height = surface.clientHeight;
      if (!width) return;
      surface.width = width * ratio;
      surface.height = height * ratio;
      pen.setTransform(ratio, 0, 0, ratio, 0, 0);
      const count = Math.round(Math.min(38, 12 + width / 50));
      if (motes.length !== count) {
        motes = Array.from({ length: count }, (_, index) => {
          const depth = 0.4 + Math.random() * 0.6;
          return { x: (index + Math.random()) / count, y: Math.random() * height, size: 5 + depth * 9, depth, phase: Math.random() * 6.28, color: colors[index % 3] };
        });
      } else if (oldHeight) for (const mote of motes) mote.y *= height / oldHeight;
      paint(0);
    }

    function tick(now: number) {
      frame = requestAnimationFrame(tick);
      if (now - last < frameMs - 2) return;
      paint(Math.min(0.1, (now - last) / 1_000));
      last = now;
    }

    const watcher = new ResizeObserver(resize);
    watcher.observe(surface);
    resize();
    const follow = (event: PointerEvent) => {
      if (event.pointerType === "mouse") Object.assign(pointer, { x: event.clientX, y: event.clientY });
    };
    if (!still) {
      frame = requestAnimationFrame(tick);
      window.addEventListener("pointermove", follow, { passive: true });
    }
    return () => {
      cancelAnimationFrame(frame);
      watcher.disconnect();
      window.removeEventListener("pointermove", follow);
    };
  }, [scene, still]);

  return <canvas ref={canvas} />;
}

// One set of listeners for the whole page: light spreads from a press, and tiles lean toward a mouse.
export function TouchLight() {
  const still = useCalm();
  useEffect(() => {
    if (still) return;
    function place(element: HTMLElement, event: PointerEvent) {
      const box = element.getBoundingClientRect();
      const x = event.clientX - box.left;
      const y = event.clientY - box.top;
      element.style.setProperty("--x", `${x}px`);
      element.style.setProperty("--y", `${y}px`);
      return { x: x / box.width - 0.5, y: y / box.height - 0.5, reach: Math.hypot(box.width, box.height) };
    }
    function press(event: PointerEvent) {
      const button = event.target instanceof Element ? event.target.closest<HTMLElement>("button:not(:disabled, .nav-item, .auth-link), .button") : null;
      if (!button) return;
      const { reach } = place(button, event);
      button.animate([
        { opacity: 1, clipPath: "circle(0 at var(--x) var(--y))" },
        { opacity: 0, clipPath: `circle(${reach}px at var(--x) var(--y))` },
      ], { duration: 650, easing: "ease-out", pseudoElement: "::before" });
    }
    function lean(event: PointerEvent) {
      if (event.pointerType !== "mouse" || !(event.target instanceof Element)) return;
      const tile = event.target.closest<HTMLElement>(".action-tile, .learning-card, .vows li");
      if (!tile) return;
      const { x, y } = place(tile, event);
      tile.style.setProperty("--lean-x", `${(-y * 9).toFixed(1)}deg`);
      tile.style.setProperty("--lean-y", `${(x * 9).toFixed(1)}deg`);
    }
    document.addEventListener("pointerdown", press, { passive: true });
    document.addEventListener("pointermove", lean, { passive: true });
    return () => {
      document.removeEventListener("pointerdown", press);
      document.removeEventListener("pointermove", lean);
    };
  }, [still]);
  return null;
}
