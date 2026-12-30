"use client";

import type { HTMLAttributes, ReactNode } from "react";
import type { DailyMessages } from "../_i18n/daily-messages";
import type { Locale } from "../_i18n/messages";
import { monthTitle, weekLetters } from "./dates";
import { Icon } from "./icon";
import { monthDays } from "./sadhana";

const monthsBack = 12;

// One month of days, with a button for the month before and after. "look" gives the box of a day its marks, and "children" fills it.
export function MonthView({ today, back, locale, copy, look, onBack, children }: {
  today: string; back: number; locale: Locale; copy: DailyMessages["sadhana"];
  look?: (day: string) => HTMLAttributes<HTMLLIElement> & Record<`data-${string}`, unknown>; onBack: (back: number) => void; children: (day: string) => ReactNode;
}) {
  const { blanks, days } = monthDays(today, back);
  return (
    <>
      <div className="month-top">
        <button type="button" className="secondary" aria-label={copy.earlier} disabled={back === monthsBack} onClick={() => onBack(back + 1)}><Icon name="back" /></button>
        <h3 aria-live="polite">{monthTitle(days[0], locale)}</h3>
        <button type="button" className="secondary" aria-label={copy.later} disabled={back === 0} onClick={() => onBack(back - 1)}><Icon name="arrow" /></button>
      </div>
      <ol className="month-grid" key={back}>
        {weekLetters(locale).map((letter, index) => <li key={index} className="month-name" aria-hidden="true">{letter}</li>)}
        {days.map((day, index) => (
          <li key={day} style={index === 0 ? { gridColumnStart: blanks + 1 } : undefined} data-today={day === today || undefined} data-later={day > today || undefined} {...look?.(day)}>{children(day)}</li>
        ))}
      </ol>
    </>
  );
}
