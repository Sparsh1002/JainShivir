"use client";

import { useEffect, useEffectEvent } from "react";
import { holdSheet, leaveSheet } from "./group-history";

// While "open" is true, Back runs "back" instead of leaving the page. Returning false keeps the sheet open.
export function useSheetPlace(open: boolean, back: () => boolean | void) {
  const onBack = useEffectEvent(back);
  useEffect(() => open ? holdSheet(() => onBack()) : leaveSheet(), [open]);
}
