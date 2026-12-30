"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { Locale } from "../_i18n/messages";
import { pickerMessages } from "../_i18n/picker-messages";
import { clockText } from "./dates";
import { Icon } from "./icon";
import { PickerCells, rowsOf } from "./picker-cells";
import { digitsOf, hourOf, isAfternoon, minuteOfDay, stepAtKey, timeAt, typeHour, typeMinute, withHour, withMinute } from "./picker-days";

type Part = "hour" | "minute";
const columns = 6;
const hours = Array.from({ length: 12 }, (_, index) => index + 1);
const minutes = Array.from({ length: 12 }, (_, index) => index * 5);
const usual = "09:00";
const two = (value: number) => String(value).padStart(2, "0");

// Hour, minute, and am or pm, by tapping or by typing. Nothing changes until "Done".
export function TimePicker({ value, locale, onPick, onClear }: { value: string; locale: Locale; onPick: (time: string) => void; onClear?: () => void }) {
  const text = pickerMessages[locale];
  const [time, setTime] = useState(value || usual);
  // While a box is in use it shows only what is typed. The old number waits behind it, so it never has to be marked and replaced.
  const [typing, setTyping] = useState<{ part: Part; digits: string } | null>(null);
  const [byHand] = useState(() => window.matchMedia("(pointer: fine)").matches);
  const frame = useRef<HTMLDivElement>(null);
  const follow = useRef<Part | null>(null);
  const minute = Number(time.slice(3, 5));
  const nearest = minute - minute % 5;

  useEffect(() => {
    if (!follow.current) return;
    frame.current?.querySelector<HTMLElement>(`[data-part="${follow.current}"] .picker-cell[tabindex="0"]`)?.focus({ preventScroll: true });
    follow.current = null;
  }, [time]);

  function type(part: Part, words: string) {
    const digits = digitsOf(words);
    const next = part === "hour" ? typeHour(time, digits) : typeMinute(time, digits);
    if (digits && !next) return;
    setTyping({ part, digits });
    if (next) setTime(next);
    // No hour goes on after 3 to 9, so the minutes are next.
    if (part === "hour" && (digits.length === 2 || Number(digits) > 2)) frame.current?.querySelector<HTMLInputElement>("[data-box='minute']")?.focus();
  }
  function boxKey(event: KeyboardEvent, part: Part) {
    const half = { a: false, p: true }[event.key.toLowerCase()];
    const by = event.key === "ArrowUp" ? 1 : event.key === "ArrowDown" ? -1 : 0;
    if (event.key === "Enter") onPick(time);
    else if (half !== undefined) setTime(withHour(time, hourOf(time), half));
    else if (by) {
      setTyping({ part, digits: "" });
      setTime(timeAt(minuteOfDay(time) + by * (part === "hour" ? 60 : 1)));
    } else return;
    event.preventDefault();
  }
  function cellKey(event: KeyboardEvent, part: Part) {
    const by = stepAtKey(event.key, columns);
    if (!by) return;
    event.preventDefault();
    const place = Math.max(0, Math.min(11, (part === "hour" ? hourOf(time) - 1 : nearest / 5) + by));
    const next = part === "hour" ? withHour(time, hours[place]) : withMinute(time, minutes[place]);
    if (next === time) return;
    follow.current = part;
    setTime(next);
  }
  const box = (part: Part) => {
    const shown = part === "hour" ? String(hourOf(time)) : two(minute);
    const own = typing?.part === part ? typing.digits : null;
    return (
      <input type="text" inputMode="numeric" autoComplete="off" enterKeyHint={part === "hour" ? "next" : "done"} data-box={part} data-start={(part === "hour" && byHand) || undefined}
        aria-label={`${text[part]}: ${shown}`} placeholder={shown} value={own ?? shown} onChange={(event) => type(part, event.target.value)}
        onFocus={() => setTyping({ part, digits: "" })} onBlur={() => setTyping((now) => now?.part === part ? null : now)} onKeyDown={(event) => boxKey(event, part)} />
    );
  };

  return (
    <div className="picker picker-time" ref={frame}>
      <div className="picker-head">
        <div className="picker-clock" dir="ltr">{box("hour")}<b aria-hidden="true">:</b>{box("minute")}</div>
        <div className="picker-half" role="group" aria-label={text.time}>
          {[false, true].map((afternoon) => <button type="button" key={String(afternoon)} aria-pressed={isAfternoon(time) === afternoon} onClick={() => setTime(withHour(time, hourOf(time), afternoon))}>{afternoon ? "pm" : "am"}</button>)}
        </div>
      </div>
      <p className="sr-only" role="status">{clockText(time)}</p>
      <div data-part="hour">
        <h3>{text.hour}</h3>
        <PickerCells label={text.hour} columns={columns} rows={rowsOf(hours.map((item) => ({ key: item, text: item, chosen: item === hourOf(time), start: item === hourOf(time) })), columns)}
          onKey={(event) => cellKey(event, "hour")} onPick={(item) => setTime(withHour(time, Number(item)))} />
      </div>
      <div data-part="minute">
        <div className="picker-minutes">
          <h3>{text.minute}</h3>
          <button type="button" className="secondary" aria-label={text.less} onClick={() => setTime(withMinute(time, (minute + 59) % 60))}><Icon name="minus" /></button>
          <button type="button" className="secondary" aria-label={text.more} onClick={() => setTime(withMinute(time, (minute + 1) % 60))}><Icon name="plus" /></button>
        </div>
        <PickerCells label={text.minute} columns={columns} rows={rowsOf(minutes.map((item) => ({ key: item, text: two(item), chosen: item === minute, start: item === nearest })), columns)}
          onKey={(event) => cellKey(event, "minute")} onPick={(item) => setTime(withMinute(time, Number(item)))} />
      </div>
      <div className="picker-foot">
        {onClear && <button type="button" className="secondary" onClick={onClear}>{text.clear}</button>}
        <button type="button" onClick={() => onPick(time)}><Icon name="check" />{text.done}</button>
      </div>
    </div>
  );
}
