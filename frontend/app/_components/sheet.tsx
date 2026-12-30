"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Icon } from "./icon";

// Slides up from the bottom on a phone and opens in the middle on a wide screen. Escape and the phone's back gesture close it.
// "full" fills the screen, for reading and watching. "mayClose" can ask first when something is not saved yet.
export function Sheet({ title, close, full, mayClose, onClose, children }: { title: string; close: string; full?: boolean; mayClose?: () => boolean; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pressedOutside = useRef(false);
  const opener = useRef<Element | null>(null);
  const heading = useId();

  useEffect(() => {
    const sheet = dialog.current;
    opener.current ??= document.activeElement;
    if (!sheet?.open) sheet?.showModal();
    // The newest dialog is on top, and nothing may come above the page that asks to sign in again.
    const cover = document.querySelector<HTMLDialogElement>("dialog[data-cover]");
    if (cover?.open && !cover.contains(sheet)) {
      cover.close();
      cover.showModal();
    }
    // The browser returns the focus only when the sheet closes by itself, not when the page takes it away after Save or Back.
    return () => queueMicrotask(() => {
      if (!sheet?.isConnected && document.activeElement === document.body && opener.current instanceof HTMLElement) opener.current.focus({ preventScroll: true });
    });
  }, []);

  // Another title is another step in the same sheet.
  const shown = useRef(title);
  useEffect(() => {
    if (shown.current === title) return;
    shown.current = title;
    dialog.current?.querySelector("h2")?.focus({ preventScroll: true });
    dialog.current?.scrollTo(0, 0);
  }, [title]);

  const leave = () => { if (!mayClose || mayClose()) dialog.current?.close(); };

  return (
    <dialog ref={dialog} className="sheet" data-full={full || undefined} aria-labelledby={heading} onClose={onClose}
      onKeyDown={(event) => {
        // A browser may close at a second Escape without asking, so the key is answered here.
        if (!mayClose || event.key !== "Escape" || event.defaultPrevented) return;
        event.preventDefault();
        leave();
      }}
      onCancel={(event) => { if (event.target === event.currentTarget && mayClose && !mayClose()) event.preventDefault(); }}
      onPointerDown={(event) => { pressedOutside.current = event.target === event.currentTarget; }}
      onClick={(event) => { if (pressedOutside.current && event.target === event.currentTarget) leave(); }}>
      <div className="sheet-body">
        <header className="sheet-header">
          <h2 id={heading} tabIndex={-1} autoFocus>{title}</h2>
          <button type="button" className="secondary sheet-close" aria-label={close} onClick={leave}><Icon name="close" /></button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
