"use client";

import type { LearningMessages } from "../_i18n/learning-messages";
import type { Locale } from "../_i18n/messages";
import { shivirMessages } from "../_i18n/shivir-messages";
import { shivirToday } from "./attendance-state";
import { shivirPhase } from "./child-days";
import { dayRange } from "./dates";
import { Icon } from "./icon";
import { fill } from "./resource";
import type { Shivir } from "./shivir-details";
import { venue } from "./shivir-home";

export const phases = ["running", "upcoming", "past", "archived"] as const;
export type Phase = typeof phases[number];
export type Chosen = { query: string; filter: Phase | "all"; limit: number };
// How many rows are shown at first, and how many more "Load more" adds.
const pageSize = 12;
export const firstChoice: Chosen = { query: "", filter: "all", limit: pageSize };

export function phaseOf({ name, startsOn = null, endsOn = null, archived }: { name: string; startsOn?: string | null; endsOn?: string | null; archived?: boolean }, today = shivirToday()): Phase {
  if (archived) return "archived";
  const { kind } = shivirPhase({ name, place: null, startsOn, endsOn, archived: false, contact: null }, today);
  return kind === "over" ? "past" : kind === "before" ? "upcoming" : "running";
}

// Every Shivir this person looks after, grouped by when it runs.
export function ShivirChooser({ copy, locale, shivirs, canCreate, chosen, onChosen, onOpen, onCreate }: {
  copy: LearningMessages; locale: Locale; shivirs: Shivir[]; canCreate: boolean;
  chosen: Chosen; onChosen: (next: Chosen) => void; onOpen: (id: string) => void; onCreate: () => void;
}) {
  const text = copy.shivirs;
  const today = shivirToday();
  const { query, filter, limit } = chosen;
  const term = query.trim().toLocaleLowerCase();
  const found = shivirs.filter(({ name, place, city }) => [name, place, city].some((value) => value?.toLocaleLowerCase().includes(term)));
  const grouped = Object.fromEntries(phases.map((phase) => [phase, found.filter((shivir) => phaseOf(shivir, today) === phase)])) as Record<Phase, Shivir[]>;
  // The next one comes first. The others arrive newest first from the server.
  grouped.upcoming.sort((a, b) => (a.startsOn ?? "").localeCompare(b.startsOn ?? ""));
  const matches = filter === "all" ? phases.flatMap((phase) => grouped[phase]) : grouped[filter];
  const shown = matches.slice(0, limit);
  const narrow = (nextQuery: string, nextFilter: Chosen["filter"]) => onChosen({ query: nextQuery, filter: nextFilter, limit: pageSize });
  const create = <button type="button" id="shivir-new" onClick={onCreate}><Icon name="plus" />{text.create}</button>;

  return (
    <div className="staff-registration shivir-browse">
      <div className="staff-title">
        <h2 id="shivir-manage-heading">{text.heading}</h2>
        <p>{text.intro}</p>
      </div>
      <div className="shivir-toolbar">
        <div className="search-field"><Icon name="search" />
          <input type="search" enterKeyHint="search" autoComplete="off" maxLength={120} aria-label={text.search} placeholder={text.search} value={query} onChange={(event) => narrow(event.target.value, filter)} /></div>
        {canCreate && create}
      </div>
      <div className="choice-chips" role="radiogroup" aria-label={text.filter}>
        {(["all", ...phases] as const).map((value) => (
          <label key={value}><input type="radio" name="shivir-filter" checked={filter === value} onChange={() => narrow(query, value)} />
            <span>{text.filters[value]} ({value === "all" ? found.length : grouped[value].length})</span></label>
        ))}
      </div>
      {shown.length > 0 ? (
        <>
          {phases.map((phase) => {
            const rows = shown.filter((shivir) => grouped[phase].includes(shivir));
            return rows.length > 0 && (
              <section className="shivir-group" key={phase} aria-labelledby={`shivir-group-${phase}`}>
                <h3 id={`shivir-group-${phase}`}>{text.filters[phase]} <span>{grouped[phase].length}</span></h3>
                <ul className="link-list">
                  {rows.map((shivir) => (
                    <li key={shivir.id}>
                      <button type="button" className="link-row" id={`shivir-row-${shivir.id}`} onClick={() => onOpen(shivir.id)}>
                        <span className="feature-icon" data-tone="shivir"><Icon name="shivir" /></span>
                        <span className="row-text">{shivir.name}
                          {venue(shivir) && <small>{venue(shivir)}</small>}
                          <small>{shivir.startsOn ? dayRange(shivir.startsOn, shivir.endsOn ?? shivir.startsOn, locale) : shivirMessages[locale].noDates}</small>
                        </span>
                        <Icon name="arrow" />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
          <div className="shivir-more">
            <p className="role-hint" role="status">{fill(text.showing, { shown: shown.length, total: matches.length })}</p>
            {matches.length > shown.length && <button type="button" className="secondary" onClick={() => onChosen({ ...chosen, limit: limit + pageSize })}>{text.more}</button>}
          </div>
        </>
      ) : (
        <>
          <p role="status">{!shivirs.length ? text.none : term ? text.noMatch : text.emptyGroup}</p>
          {shivirs.length > 0 && <button type="button" className="secondary" onClick={() => narrow("", "all")}>{text.clear}</button>}
        </>
      )}
    </div>
  );
}
