"use client";

import Image from "next/image";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { allowMusic } from "./ambience";
import { stopSpeaking } from "./speech";

// Whatever was playing would go on with no way to stop it. A video from YouTube stops when its frame loads again.
function hush() {
  stopSpeaking();
  allowMusic(false);
  document.querySelectorAll<HTMLMediaElement>("audio, video").forEach((media) => media.pause());
  document.querySelectorAll("iframe").forEach((frame) => frame.setAttribute("src", frame.src));
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
}

// Covers the whole app after a login ended. As the newest dialog it is above every open sheet, and the browser makes everything else inert.
// Only signing in takes it away: Escape and the phone's back gesture do not.
export function LoginCover({ children }: { children: ReactNode }) {
  const cover = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const before = document.activeElement;
    cover.current?.showModal();
    cover.current?.querySelector("h1")?.focus({ preventScroll: true });
    hush();
    return () => void window.setTimeout(() => {
      if (document.activeElement !== document.body) return;
      if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true });
      if (document.activeElement === document.body) document.getElementById("workspace-heading")?.focus({ preventScroll: true });
    });
  }, []);

  return (
    <dialog ref={cover} className="login-cover" data-cover aria-labelledby="sign-in-heading"
      onCancel={(event) => { if (event.target === event.currentTarget) event.preventDefault(); }}
      onClose={() => { if (!cover.current?.open) cover.current?.showModal(); }}>
      <div className="login-cover-page">
        <span className="login-cover-mark"><Image src="/brand/emblem.webp" width={336} height={336} alt="" unoptimized /></span>
        {children}
      </div>
    </dialog>
  );
}
