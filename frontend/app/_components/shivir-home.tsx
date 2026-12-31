"use client";

import type { ReactNode } from "react";
import type { Locale } from "../_i18n/messages";
import { shivirMessages } from "../_i18n/shivir-messages";
import type { WorkspaceRoleMessages } from "../_i18n/workspace-roles";
import { dayRange } from "./dates";
import { Icon } from "./icon";
import { Loading } from "./placeholders";
import { fill } from "./resource";
import { Sadhak } from "./sadhak";
import { wordsOf } from "./teacher";
import { CouldNotLoad } from "./trouble";
import { useTeacher } from "./use-teacher";
import type { ShivirAccess } from "./workspace-access";

const day = 86_400_000;
const indianToday = () => Date.parse(new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10));

// Older Shivirs often have the city in the venue already.
export const venue = ({ place, city }: Pick<ShivirAccess, "place" | "city">) => place && city && !place.toLowerCase().includes(city.toLowerCase()) ? `${place}, ${city}` : place || city;

// The first thing on the Shivir page for everyone: which Shivir, when, where, and its programme. Organizer tools follow below it. Notices are only in the bell.
export function ShivirHome({ locale, shivirs, loading, roleCopy, programme, onRetry }: {
  locale: Locale; shivirs: ShivirAccess[] | null; loading: string | null; roleCopy: WorkspaceRoleMessages; programme: ReactNode; onRetry: () => void;
}) {
  const text = wordsOf(shivirMessages[locale], useTeacher());
  const current = (shivirs ?? []).filter(({ archived }) => !archived);

  function state({ startsOn, endsOn }: ShivirAccess) {
    if (!startsOn) return null;
    const start = Date.parse(startsOn), end = Date.parse(endsOn ?? startsOn), today = indianToday();
    if (today > end) return { label: text.over };
    if (today === start) return { label: text.today, on: true };
    if (today > start) return { label: fill(text.day, { day: (today - start) / day + 1, days: (end - start) / day + 1 }), on: true };
    const days = (start - today) / day;
    return { label: days === 1 ? text.tomorrow : fill(text.soon, { days }) };
  }

  if (!shivirs) return loading ? <Loading label={loading} shape="shivir" rows={2} /> : <CouldNotLoad onRetry={onRetry}>{roleCopy.unavailable}</CouldNotLoad>;
  return (
    <div className="shivir-home">
      {current.length > 0 ? (
        <ul className="shivir-cards" aria-label={text.heading}>
          {current.map((shivir) => {
            const now = state(shivir);
            return (
              <li key={shivir.id} className="shivir-card">
                {now && <span className="shivir-state" data-on={now.on}>{now.label}</span>}
                <h2>{shivir.name}</h2>
                {venue(shivir) && <p><Icon name="pin" />{venue(shivir)}</p>}
                <p><Icon name="calendar" />{shivir.startsOn ? dayRange(shivir.startsOn, shivir.endsOn ?? shivir.startsOn, locale) : text.noDates}</p>
                <ul className="role-chips" aria-label={roleCopy.label}>{shivir.roles.map((role) => <li key={role}>{roleCopy.roles[role]}</li>)}</ul>
              </li>
            );
          })}
        </ul>
      ) : (
        <section className="shivir-none">
          <div aria-hidden="true"><Sadhak look={{ person: "teen" }} pose="vandan" /><Sadhak look={{ person: "braid" }} pose="vandan" /></div>
          <h2>{text.none}</h2><p>{text.noneText}</p>
        </section>
      )}
      {programme}
    </div>
  );
}
