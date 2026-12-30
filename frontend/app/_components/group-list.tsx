"use client";

import { useSyncExternalStore, type MouseEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { getPreferences } from "./device-preferences";
import { Icon, type IconName } from "./icon";
import type { ProfileGroup } from "./workspace-access";

export type GroupRow = {
  id: ProfileGroup; icon: IconName; tone: string; name: string; value?: ReactNode;
  // Something the person should look at. It is a small mark on the closed row, and the value says what it is.
  problem?: boolean;
  // The one choice people change most often, reachable without opening the row.
  quick?: { icon: IconName; label: string; on: boolean; toggle: (button: HTMLButtonElement) => void };
  body: ReactNode;
};

// From this width the chosen group is shown beside the list instead of inside it.
export const besideQuery = "(min-width: 72rem)";
const subscribe = (changed: () => void) => {
  const media = window.matchMedia(besideQuery);
  media.addEventListener("change", changed);
  return () => media.removeEventListener("change", changed);
};
export const useBeside = () => useSyncExternalStore(subscribe, () => window.matchMedia(besideQuery).matches, () => false);

export const rowId = (id: ProfileGroup) => `profile-group-${id}`;

// Closed rows say what is chosen, so most questions are answered without opening anything. Only one row is open at a time.
export function GroupList({ rows, label, open, beside, onOpen, children }: {
  rows: GroupRow[]; label: string; open: ProfileGroup | null; beside: boolean; onOpen: (id: ProfileGroup | null) => void; children?: ReactNode;
}) {
  function toggle(event: MouseEvent<HTMLButtonElement>, id: ProfileGroup) {
    if (beside) return onOpen(id);
    if (open === id) return onOpen(null);
    // The heading of an open row sticks to the top of the screen, so its list item is measured.
    const button = event.currentTarget;
    const item = button.closest("li")!;
    const before = item.getBoundingClientRect().top;
    flushSync(() => onOpen(id));
    // Closing the row above must not move the row under the finger.
    window.scrollBy({ top: item.getBoundingClientRect().top - before, behavior: "instant" });
    const inside = document.getElementById(`${rowId(id)}-panel`)?.firstElementChild;
    if (!inside) return;
    const { top, bottom } = button.getBoundingClientRect();
    const covered = window.innerWidth < 768 ? 96 : 24;
    const hidden = bottom + inside.scrollHeight - (window.innerHeight - covered);
    const still = getPreferences().calm || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (hidden > 0) window.scrollBy({ top: Math.max(0, Math.min(hidden, top - 88)), behavior: still ? "instant" : "smooth" });
  }

  return (
    <ul className="group-list" aria-label={label}>
      {rows.map(({ id, icon, tone, name, value, problem, quick, body }) => {
        const shown = open === id;
        return (
          <li key={id} data-open={shown || undefined} data-tone={tone}>
            <div className="group-row">
              <h3>
                <button type="button" className="link-row" id={rowId(id)} aria-controls={beside ? "profile-pane" : shown ? `${rowId(id)}-panel` : undefined}
                  aria-expanded={beside ? undefined : shown} aria-current={beside && shown ? "true" : undefined} onClick={(event) => toggle(event, id)}>
                  <span className="feature-icon"><Icon name={icon} />{problem && <span className="group-mark" aria-hidden="true">!</span>}</span>
                  <span className="group-name"><span>{name}</span> {value && <small>{value}</small>}</span>
                  <Icon name={beside ? "arrow" : "down"} />
                </button>
              </h3>
              {quick && (
                <button type="button" role="switch" className="round-button group-quick" aria-checked={quick.on} aria-label={quick.label} title={quick.label} onClick={(event) => quick.toggle(event.currentTarget)}>
                  <span className="switch"><Icon name={quick.icon} /></span>
                </button>
              )}
            </div>
            {shown && !beside && <div className="group-panel" id={`${rowId(id)}-panel`} role="region" aria-labelledby={rowId(id)}><div>{body}</div></div>}
          </li>
        );
      })}
      {children}
    </ul>
  );
}

export function GroupPane({ row }: { row: GroupRow }) {
  return (
    <section className="group-pane" id="profile-pane" data-tone={row.tone} aria-labelledby="profile-pane-heading">
      <h3 id="profile-pane-heading"><span className="feature-icon"><Icon name={row.icon} /></span>{row.name}</h3>
      {row.body}
    </section>
  );
}
