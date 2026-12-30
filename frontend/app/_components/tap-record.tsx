"use client";

import { useId, useState } from "react";
import { dailyMessages } from "../_i18n/daily-messages";
import { extraMessages } from "../_i18n/extra-messages";
import type { Locale } from "../_i18n/messages";
import { fullDay, monthTitle, shortDay } from "./dates";
import { buzz } from "./feedback";
import { Icon } from "./icon";
import { MonthView } from "./month-view";
import { fill } from "./resource";
import { isKnown, isWhole, monthDays, tapKinds, tapsOn, tapTotals, type SadhanaDays, type TapKind } from "./sadhana";
import { Sheet } from "./sheet";

type Toggle = (day: string, kind: TapKind, whole?: boolean) => void;

// The names on the daily list and the times card are used again, so a name is never written in two ways.
function tapName(locale: Locale, kind: TapKind) {
  const { items, tap } = dailyMessages[locale].sadhana;
  if (isKnown(kind)) return items[kind];
  return kind === "ekasana" || kind === "ayambil" || kind === "upvas" ? tap.items[kind] : extraMessages[locale].sun.names[kind];
}

function TapChoice({ days, day, legend, locale, onToggle }: { days: SadhanaDays; day: string; legend: string; locale: Locale; onToggle: Toggle }) {
  const copy = dailyMessages[locale].sadhana.tap;
  const id = useId();
  const [last, setLast] = useState<{ kind: TapKind; on: boolean; whole: boolean } | null>(null);
  const noted = tapsOn(days, day);

  function change(kind: TapKind) {
    onToggle(day, kind);
    buzz(12);
    setLast({ kind, on: !noted.includes(kind), whole: isWhole(days, day) });
  }
  function undo(kind: TapKind, whole: boolean) {
    onToggle(day, kind, whole);
    setLast(null);
    document.getElementById(`${id}-${kind}`)?.focus();
  }
  return (
    <div className="tap-choice">
      <fieldset className="choice-chips">
        <legend>{legend}</legend>
        {tapKinds.map((kind) => (
          <label key={kind}><input type="checkbox" id={`${id}-${kind}`} checked={noted.includes(kind)} onChange={() => change(kind)} /><span>{tapName(locale, kind)}</span></label>
        ))}
      </fieldset>
      <div className="tap-undo">
        <p role="status">{last && fill(last.on ? copy.noted : copy.removed, { name: tapName(locale, last.kind) })}</p>
        {last && <button type="button" className="auth-link" onClick={() => undo(last.kind, last.whole)}>{copy.undo}</button>}
      </div>
    </div>
  );
}

// A person's own tap, kept in the same record on this device as the rest of My sadhana. A child's Daily Tap, which the staff write, is not part of it.
// It only counts days. There is no target, no streak, and nothing to compare.
export function TapRecord({ days, today, locale, onToggle }: { days: SadhanaDays; today: string; locale: Locale; onToggle: Toggle }) {
  const copy = dailyMessages[locale].sadhana.tap;
  const [open, setOpen] = useState(false);
  const noted = tapsOn(days, today);
  return (
    <details className="more-options tap-record">
      <summary><span className="feature-icon"><Icon name="leaf" /></span><span className="row-text">{copy.heading}{noted.length > 0 && <small>{noted.map((kind) => tapName(locale, kind)).join(", ")}</small>}</span></summary>
      <div>
        <TapChoice days={days} day={today} legend={copy.today} locale={locale} onToggle={onToggle} key={today} />
        <p>{copy.children}</p>
        <button type="button" className="auth-link" onClick={() => setOpen(true)}><Icon name="calendar" />{copy.open}</button>
        <p className="role-hint">{copy.stays}</p>
      </div>
      {open && <TapSheet days={days} today={today} locale={locale} onToggle={onToggle} onClose={() => setOpen(false)} />}
    </details>
  );
}

function TapSheet({ days, today, locale, onToggle, onClose }: { days: SadhanaDays; today: string; locale: Locale; onToggle: Toggle; onClose: () => void }) {
  const sadhana = dailyMessages[locale].sadhana;
  const copy = sadhana.tap;
  const [back, setBack] = useState(0);
  const [day, setDay] = useState<string | null>(today);
  const month = monthDays(today, back).days;
  const totals = tapTotals(days, month);

  return (
    <Sheet title={copy.heading} close={sadhana.close} onClose={onClose}>
      <div className="sadhana-sheet tap-sheet" data-tone="shivir">
        <MonthView today={today} back={back} locale={locale} copy={sadhana} onBack={(next) => { setBack(next); setDay(next === 0 ? today : null); }}>
          {(value) => {
            if (value > today) return <span>{Number(value.slice(8))}</span>;
            const noted = tapsOn(days, value);
            return (
              <button type="button" aria-pressed={value === day} data-noted={noted.length > 0 || undefined} onClick={() => setDay(value)}
                aria-label={`${fullDay(value, locale)}: ${noted.map((kind) => tapName(locale, kind)).join(", ") || copy.empty}`}>{Number(value.slice(8))}</button>
            );
          }}
        </MonthView>
        {day ? <TapChoice days={days} day={day} legend={day === today ? copy.today : fill(copy.day, { date: shortDay(day, locale) })} locale={locale} onToggle={onToggle} key={day} />
          : <p className="role-hint">{copy.pick}</p>}
        <section className="tap-totals">
          <h3>{fill(copy.totals, { month: monthTitle(month[0], locale) })}</h3>
          {totals.length > 0 ? <dl>{totals.map(({ kind, count }) => <div key={kind}><dt>{tapName(locale, kind)}</dt><dd>{count}</dd></div>)}</dl> : <p>{copy.none}</p>}
        </section>
        <p className="role-hint">{copy.stays}</p>
      </div>
    </Sheet>
  );
}
