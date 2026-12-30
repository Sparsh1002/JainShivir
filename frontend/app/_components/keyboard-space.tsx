"use client";

import { useEffect } from "react";
import { followKeyboard } from "./keyboard";

// On every page: keeps the box being typed in, and its button, above the phone's keyboard.
export function KeyboardSpace() {
  useEffect(followKeyboard, []);
  return null;
}
