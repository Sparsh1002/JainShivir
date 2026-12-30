"use client";

import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState, type ReactNode, type SyntheticEvent } from "react";
import { createPortal } from "react-dom";
import { holdPicker, leavePicker, placeBeside } from "./picker-place";
import { Sheet } from "./sheet";

// Room for a box beside the field. Otherwise, as on a phone or with very large letters, the picker is a sheet.
function hasRoom() {
  const letter = parseFloat(getComputedStyle(document.documentElement).fontSize);
  return window.innerWidth >= Math.max(640, 40 * letter) && window.innerHeight >= 30 * letter;
}

// The frame of both pickers. It is drawn outside the form it belongs to, but inside the open sheet, in the colour of its section.
export function PickerShell({ field, title, close, onClose, children }: { field: HTMLElement; title: string; close: string; onClose: () => void; children: ReactNode }) {
  const [beside] = useState(hasRoom);
  const frame = useRef<HTMLDivElement>(null);
  const onBack = useEffectEvent(onClose);

  useEffect(() => beside ? leavePicker() : holdPicker(() => onBack()), [beside]);
  useEffect(() => {
    // After the sheet has opened, because opening it moves the focus to its title.
    const start = frame.current?.querySelector<HTMLElement>("[data-start]");
    start?.focus({ preventScroll: true });
    // On a low screen the chosen day can be further down. The browser would count with the place the sheet still slides in from.
    for (let box = start?.parentElement; start && box && box !== frame.current; box = box.parentElement) {
      const hidden = start.getBoundingClientRect().bottom + 8 - box.getBoundingClientRect().top - box.clientHeight;
      if (hidden > 0 && box.scrollHeight > box.clientHeight) box.scrollTop += hidden;
    }
    return () => queueMicrotask(() => { if (!document.querySelector(".picker-root")) field.focus({ preventScroll: true }); });
  }, [field]);

  // What happens in here is not meant for the form or the sheet underneath.
  const keep = (event: SyntheticEvent) => event.stopPropagation();
  return createPortal(
    <div className="picker-root" data-tone={field.closest<HTMLElement>("[data-tone]")?.dataset.tone} ref={frame} onKeyDown={keep} onClick={keep} onPointerDown={keep}>
      {beside ? <Beside field={field} title={title} onClose={onClose}>{children}</Beside> : <Sheet title={title} close={close} onClose={onClose}>{children}</Sheet>}
    </div>,
    field.closest("dialog") ?? document.body,
  );
}

function Beside({ field, title, onClose, children }: { field: HTMLElement; title: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pressedOutside = useRef(false);
  const heading = useId();

  useLayoutEffect(() => {
    const box = dialog.current;
    if (!box) return;
    if (!box.open) box.showModal();
    function place() {
      if (!box?.firstElementChild) return;
      const { clientWidth: width, clientHeight: height } = document.documentElement;
      const spot = placeBeside(field.getBoundingClientRect(), { width: box.offsetWidth, height: box.firstElementChild.scrollHeight }, { width, height });
      box.dataset.side = spot.side;
      box.style.left = `${spot.left}px`;
      box.style.top = `${spot.top}px`;
      box.style.height = `${spot.height}px`;
    }
    place();
    const watch = new ResizeObserver(place);
    if (box.firstElementChild) watch.observe(box.firstElementChild);
    window.addEventListener("resize", place);
    document.addEventListener("scroll", place, true);
    return () => {
      watch.disconnect();
      window.removeEventListener("resize", place);
      document.removeEventListener("scroll", place, true);
    };
  }, [field]);

  return (
    <dialog ref={dialog} className="picker-beside" aria-labelledby={heading} onClose={onClose}
      onPointerDown={(event) => { pressedOutside.current = event.target === event.currentTarget; }}
      onClick={(event) => { if (pressedOutside.current && event.target === event.currentTarget) dialog.current?.close(); }}>
      <div className="picker-inside">
        <h2 id={heading} className="sr-only" tabIndex={-1}>{title}</h2>
        {children}
      </div>
    </dialog>
  );
}
