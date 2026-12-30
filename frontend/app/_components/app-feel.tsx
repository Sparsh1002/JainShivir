"use client";

import { useEffect } from "react";
import { leavePicker } from "./picker-place";
import { startTracking } from "./track";

const editable = "input, textarea, select, [contenteditable], video, .bubble, .visit-end blockquote";

// Menus and dragging stay away, as in an installed app. People can still paste into fields, and copy what stands in them and the words of a chat.
export function AppFeel() {
  useEffect(startTracking, []);
  // A picker that was open when the page was loaded again is gone, but its place in the history is not.
  useEffect(leavePicker, []);
  useEffect(() => {
    const typing = ({ target }: Event) => (target instanceof Element ? target : target instanceof Node ? target.parentElement : null)?.closest(editable);
    const block = (event: Event) => { if (!typing(event)) event.preventDefault(); };
    const drag = (event: Event) => event.preventDefault();
    // The outline around the chosen button is for keyboards and screen readers. A finger does not need it.
    let touched = false;
    const show = () => { document.documentElement.dataset.keys = ""; };
    const keys = ({ key }: KeyboardEvent) => {
      touched = false;
      if (key === "Tab" || key.startsWith("Arrow")) show();
    };
    const focus = ({ target }: FocusEvent) => { if (!touched && target instanceof Element && target.matches(":focus-visible") && !target.matches("input, textarea, select")) show(); };
    const touch = () => {
      touched = true;
      delete document.documentElement.dataset.keys;
    };
    document.addEventListener("selectstart", block);
    document.addEventListener("keydown", keys, true);
    document.addEventListener("focusin", focus);
    document.addEventListener("pointerdown", touch, true);
    document.addEventListener("contextmenu", block);
    document.addEventListener("dragstart", drag);
    return () => {
      document.removeEventListener("selectstart", block);
      document.removeEventListener("keydown", keys, true);
      document.removeEventListener("focusin", focus);
      document.removeEventListener("pointerdown", touch, true);
      document.removeEventListener("contextmenu", block);
      document.removeEventListener("dragstart", drag);
    };
  }, []);
  return null;
}
