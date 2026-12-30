"use client";

import "lenis/dist/lenis.css";
import { useEffect } from "react";

type LenisLike = {
  raf: (t: number) => void;
  destroy: () => void;
  resize: () => void;
  start: () => void;
  stop: () => void;
  scrollTo: (target: number | string | HTMLElement, opts?: { immediate?: boolean; lock?: boolean }) => void;
};

declare global {
  interface Window {
    __jainLenis?: LenisLike | null;
  }
}

/** Overlays and nested scrollers that must keep native scroll, not page Lenis. */
function shouldPrevent(node: HTMLElement) {
  return Boolean(
    node.closest(
      "[data-lenis-prevent], .companion, .companion-log, dialog, .ask-corner, .notice-panel, .sheet, .reader, .library-player, [role='dialog']",
    ),
  );
}

/**
 * Lenis on the document for smooth page scrolling.
 * Nested overflow panels keep native scroll (with the app scrollbar styles).
 * Skips when the device asks for reduced motion.
 */
export function SmoothScroll() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let frame = 0;
    let destroyed = false;
    let lenis: LenisLike | null = null;
    let watch: MutationObserver | null = null;
    const onResize = () => lenis?.resize();

    function pauseForOverlay() {
      if (!lenis) return;
      // Full chat / open dialogs: freeze page scroll so the homepage does not move under them.
      const freeze = Boolean(
        document.querySelector(
          ".workspace-anchor:not([hidden]) > .companion, dialog[open], .ask-corner[data-open], [data-lenis-stop]",
        ),
      );
      if (freeze) lenis.stop();
      else lenis.start();
    }

    void import("lenis").then(({ default: Lenis }) => {
      if (destroyed) return;
      lenis = new Lenis({
        lerp: 0.1,
        smoothWheel: true,
        syncTouch: false,
        touchMultiplier: 1.1,
        wheelMultiplier: 0.92,
        autoRaf: false,
        allowNestedScroll: true,
        prevent: shouldPrevent,
      }) as LenisLike;
      window.__jainLenis = lenis;
      const tick = (time: number) => {
        lenis?.raf(time);
        frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
      window.addEventListener("resize", onResize);
      pauseForOverlay();
      watch = new MutationObserver(pauseForOverlay);
      watch.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "open", "data-open", "class"] });
    }).catch(() => undefined);

    return () => {
      destroyed = true;
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
      watch?.disconnect();
      lenis?.destroy();
      if (window.__jainLenis === lenis) window.__jainLenis = null;
      lenis = null;
    };
  }, []);

  return null;
}

/** Jump the page without fighting a running Lenis animation. */
export function scrollPageTo(top = 0) {
  const lenis = typeof window !== "undefined" ? window.__jainLenis : null;
  if (lenis) lenis.scrollTo(top, { immediate: true });
  else window.scrollTo(0, top);
}
