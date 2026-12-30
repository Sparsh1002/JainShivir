"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Locale } from "../_i18n/messages";
import { setupMessages } from "../_i18n/setup-messages";
import { keptGroup, rememberedGroup, rememberGroup, type Group } from "./group-choice";

// The chosen group of one Shivir, the same for Attendance, Daily Tap, and Children.
// "listed" is called with the groups of each loaded page. A group that is gone no longer hides anyone.
export function useGroupFilter(shivirId: string) {
  const [group, setGroup] = useState(() => rememberedGroup(shivirId));
  const [groups, setGroups] = useState<Group[]>([]);
  const choose = useCallback((next: string) => {
    setGroup(next);
    rememberGroup(shivirId, next);
  }, [shivirId]);
  const listed = useCallback((list: Group[] = []) => {
    setGroups(list);
    const kept = keptGroup(group, list);
    if (kept !== group) choose(kept);
  }, [group, choose]);
  return { group, groups, choose, listed };
}

// Nothing at all for a Shivir without groups.
export function GroupFilter({ filter: { group, groups }, locale, disabled, onChoose }: {
  filter: { group: string; groups: Group[] }; locale: Locale; disabled?: boolean; onChoose: (group: string) => void;
}) {
  const text = setupMessages[locale].groups;
  const strip = useRef<HTMLDivElement>(null);
  // A remembered group far along the row must be in sight, or a short list would look like missing children.
  useEffect(() => {
    const chip = strip.current?.querySelector<HTMLElement>("[aria-pressed='true']");
    if (chip && strip.current) strip.current.scrollLeft = chip.offsetLeft - (strip.current.clientWidth - chip.offsetWidth) / 2;
  }, [group, groups.length]);
  if (!groups.length) return null;
  return (
    <div className="programme-days group-filter" role="group" aria-label={text.filter} ref={strip}>
      {[{ id: "", name: text.all }, ...groups, { id: "none", name: text.without }].map(({ id, name }) => (
        <button type="button" className="glass-chip" key={id} aria-pressed={group === id} disabled={disabled && group !== id} onClick={() => { if (group !== id) onChoose(id); }}>{name}</button>
      ))}
    </div>
  );
}
