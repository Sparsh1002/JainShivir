"use client";

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { Locale } from "../_i18n/messages";
import { pickerMessages } from "../_i18n/picker-messages";
import { daysAway, fullDay, indiaDay, monthNames, monthTitle, shortDay, weekdayOf, weekLetters, weekNames } from "./dates";
import { Icon } from "./icon";
import { PickerCells, rowsOf } from "./picker-cells";
import { addDays, addMonths, allowed, dayAtKey, monthWeeks, stepAtKey, within, yearOf, yearsAround, type Limits } from "./picker-days";
import { fill } from "./resource";

type View = "days" | "months" | "years";
const yearColumns = 4;
const monthColumns = 3;
// Where the years of a birth date open when nothing is chosen yet.
const usualAge = { adult: 35, child: 10 };

// A month of days. The title leads to the years, then the months, so a day long ago is three taps away.
// "birth" starts there at once. "quick" are days to offer below, counted from today.
export function DatePicker({ value, min, max, birth, quick = [], locale, onPick, onClear }: Limits & {
  value: string; birth?: "adult" | "child"; quick?: number[]; locale: Locale; onPick: (day: string) => void; onClear?: () => void;
}) {
  const text = pickerMessages[locale];
  const limits = { min, max };
  const [today] = useState(() => indiaDay());
  const [at, setAt] = useState(() => within(value || (birth ? addMonths(today, -12 * usualAge[birth]) : today), limits));
  const [view, setView] = useState<View>(birth && !value ? "years" : "days");
  const [turn, setTurn] = useState<"later" | "earlier" | "in">("in");
  const frame = useRef<HTMLDivElement>(null);
  const follow = useRef(false);
  const typed = useRef("");
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const year = yearOf(at);
  const month = Number(at.slice(5, 7));
  const years = yearsAround(at, limits);
  const names = monthNames(locale);

  // The chosen year stands in the middle of its list.
  useLayoutEffect(() => {
    const list = frame.current?.querySelector<HTMLElement>(".picker-years");
    const chosen = list?.querySelector<HTMLElement>("[data-start]");
    if (list && chosen) list.scrollTop += chosen.getBoundingClientRect().top - list.getBoundingClientRect().top - (list.clientHeight - chosen.clientHeight) / 2;
  }, [view]);
  useEffect(() => {
    if (!follow.current) return;
    follow.current = false;
    const cell = frame.current?.querySelector<HTMLElement>("[data-start]");
    cell?.focus({ preventScroll: true });
    cell?.scrollIntoView({ block: "nearest" });
  }, [at, view]);

  function move(next: string) {
    const day = within(next, limits);
    setTurn(day.slice(0, 7) === at.slice(0, 7) ? turn : day > at ? "later" : "earlier");
    setAt(day);
  }
  function show(next: View) {
    follow.current = true;
    setTurn("in");
    setView(next);
  }
  function step(event: KeyboardEvent, next: string | null) {
    if (!next) return;
    event.preventDefault();
    if (within(next, limits) === at) return;
    follow.current = true;
    move(next);
  }
  const toYear = (next: number) => addMonths(at, (Math.max(years[0], Math.min(next, years[years.length - 1])) - year) * 12);
  function yearKey(event: KeyboardEvent) {
    if (/^\d$/.test(event.key)) {
      typed.current = (typed.current + event.key).slice(-4);
      if (typed.current.length === 4 && years.includes(Number(typed.current))) {
        step(event, toYear(Number(typed.current)));
        typed.current = "";
      }
      return;
    }
    typed.current = "";
    const by = stepAtKey(event.key, yearColumns, 5 * yearColumns);
    if (by) step(event, toYear(year + by));
  }
  function monthKey(event: KeyboardEvent) {
    const by = stepAtKey(event.key, monthColumns);
    if (by) step(event, addMonths(at, Math.max(1, Math.min(12, month + by)) - month));
  }
  function lift({ clientX, clientY, pointerType }: PointerEvent) {
    const from = swipe.current;
    swipe.current = null;
    if (!from || pointerType === "mouse" || Math.abs(clientX - from.x) < 56 || Math.abs(clientX - from.x) < 2 * Math.abs(clientY - from.y)) return;
    move(addMonths(at, clientX < from.x ? 1 : -1));
  }

  const chosen = value && view === "days" ? value : null;
  const offered = quick.map((away) => ({ away, day: addDays(today, away) })).filter(({ day }) => allowed(day, limits));
  return (
    <div className="picker" ref={frame}>
      <p className="picker-head" aria-hidden="true">
        <span>{view === "years" ? text.chooseYear : view === "months" ? fill(text.chooseMonth, { year }) : chosen ? weekNames(locale)[weekdayOf(chosen)] : text.chooseDate}</span>
        <strong>{chosen ? fullDay(chosen, locale) : view === "years" ? `${years[0]} – ${years[years.length - 1]}` : view === "months" ? year : monthTitle(at, locale)}</strong>
      </p>
      {view === "days" && (
        <>
          <div className="picker-top">
            <button type="button" className="secondary" aria-label={text.earlier} disabled={!allowed(`${at.slice(0, 7)}-01`, { min: min && addDays(min, 1) })} onClick={() => move(addMonths(at, -1))}><Icon name="back" /></button>
            <button type="button" className="secondary picker-title" aria-label={fill(text.change, { month: monthTitle(at, locale) })} onClick={() => show("years")}>
              <span aria-live="polite">{monthTitle(at, locale)}</span><Icon name="down" /></button>
            <button type="button" className="secondary" aria-label={text.later} disabled={Boolean(max) && at.slice(0, 7) >= (max ?? "").slice(0, 7)} onClick={() => move(addMonths(at, 1))}><Icon name="arrow" /></button>
          </div>
          <div className="picker-days" key={at.slice(0, 7)} data-turn={turn}
            onPointerDown={({ clientX, clientY }) => { swipe.current = { x: clientX, y: clientY }; }} onPointerUp={lift} onPointerCancel={() => { swipe.current = null; }}>
            <PickerCells label={monthTitle(at, locale)} columns={7} heads={weekLetters(locale).map((letter, index) => ({ text: letter, label: weekNames(locale)[index] }))}
              rows={monthWeeks(at).map((week) => week.map((day) => day === null ? null : {
                key: day, text: Number(day.slice(8)), label: `${weekNames(locale)[weekdayOf(day)]}, ${fullDay(day, locale)}`,
                chosen: day === value, today: day === today, off: !allowed(day, limits), start: day === at,
              }))}
              onKey={(event) => step(event, dayAtKey(at, event.key, event.shiftKey))} onPick={(day) => onPick(String(day))} />
          </div>
        </>
      )}
      {view === "years" && (
        <div className="picker-years" data-turn="in">
          <PickerCells label={text.chooseYear} columns={yearColumns} rows={rowsOf(years.map((item) => ({ key: item, text: item, chosen: Boolean(value) && item === yearOf(value), start: item === year })), yearColumns)}
            onKey={yearKey} onPick={(next) => { move(toYear(Number(next))); show("months"); }} />
        </div>
      )}
      {view === "months" && (
        <div className="picker-months" data-turn="in">
          <button type="button" className="secondary picker-title" onClick={() => show("years")}><Icon name="back" />{text.chooseYear}</button>
          <PickerCells label={fill(text.chooseMonth, { year })} columns={monthColumns} rows={rowsOf(names.map((name, index) => {
            const start = `${at.slice(0, 4)}-${String(index + 1).padStart(2, "0")}`;
            return { key: index + 1, text: name, chosen: value.startsWith(start), start: index + 1 === month, off: Boolean((min && start < min.slice(0, 7)) || (max && start > max.slice(0, 7))) };
          }), monthColumns)} onKey={monthKey} onPick={(next) => { move(addMonths(at, Number(next) - month)); show("days"); }} />
        </div>
      )}
      {view === "days" && (offered.length > 0 || onClear) && (
        <div className="picker-foot">
          {offered.map(({ away, day }) => <button type="button" className="secondary" key={away} aria-pressed={day === value} onClick={() => onPick(day)}><b>{daysAway(away, locale)}</b><small>{shortDay(day, locale)}</small></button>)}
          {onClear && <button type="button" className="secondary" onClick={onClear}>{text.clear}</button>}
        </div>
      )}
    </div>
  );
}
