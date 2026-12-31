"use client";

import { useId, useState } from "react";
import type { LearningMessages } from "../_i18n/learning-messages";

type Item = { shivirId?: string | null; shivirName?: string | null };

// A filter for lists whose items may belong to one Shivir. It is shown only when some of them do.
export function useShivirFilter(items: Item[], copy: LearningMessages) {
  const [picked, setPicked] = useState("all");
  const id = useId();
  const shivirs = [...new Map(items.flatMap(({ shivirId, shivirName }) => shivirId ? [[shivirId, shivirName ?? ""] as const] : []))]
    .sort(([, a], [, b]) => a.localeCompare(b));
  // A Shivir that has left the list is no longer chosen.
  const chosen = picked === "everyone" || shivirs.some(([value]) => value === picked) ? picked : "all";
  const text = copy.shivirs.show;
  return {
    filtered: chosen !== "all",
    matches: ({ shivirId }: Item) => chosen === "all" || (chosen === "everyone" ? !shivirId : shivirId === chosen),
    control: shivirs.length > 0 && (
      <div className="form-field">
        <label htmlFor={id}>{text.label}</label>
        <select id={id} value={chosen} onChange={(event) => setPicked(event.target.value)}>
          <option value="all">{text.all}</option>
          <option value="everyone">{text.everyone}</option>
          {shivirs.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
        </select>
      </div>
    ),
  };
}
