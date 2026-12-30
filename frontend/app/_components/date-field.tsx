"use client";

import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import type { Locale } from "../_i18n/messages";
import { pickerMessages } from "../_i18n/picker-messages";
import { DatePicker } from "./date-picker";
import { clockText, fullDay, shortDay } from "./dates";
import { Icon } from "./icon";
import { allowed, type Limits } from "./picker-days";
import { PickerShell } from "./picker-shell";
import { fill } from "./resource";
import { TimePicker } from "./time-picker";

// Every date and time in the app is chosen here, never with the browser's own box. The values are the ones those boxes had:
// "2026-12-27", "18:30", and "2026-12-27T18:30", or nothing. With "name" they are part of the form. Without "value" the field keeps its own.
type FieldProps = {
  id: string; label: string; locale: Locale; name?: string; value?: string; defaultValue?: string; onChange?: (value: string) => void;
  required?: boolean; disabled?: boolean; locked?: boolean; hint?: string; describedBy?: string;
};

function useValue({ value, defaultValue = "", onChange }: Pick<FieldProps, "value" | "defaultValue" | "onChange">) {
  const [own, setOwn] = useState(defaultValue);
  const [wrong, setWrong] = useState<string | null>(null);
  return {
    value: value ?? own, wrong, setWrong,
    change: (next: string) => { setOwn(next); setWrong(null); onChange?.(next); },
  };
}

// The value for the form. It cannot be seen or reached, so a missing date is explained at the button and not by the browser.
function FormValue({ name, value, required, disabled, problem, missing, field, onWrong }: {
  name?: string; value: string; required?: boolean; disabled?: boolean; problem?: string; missing: string; field: RefObject<HTMLButtonElement | null>; onWrong: (text: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.setCustomValidity(problem ?? ""), [problem]);
  return (
    <input ref={input} className="picker-value" type="text" tabIndex={-1} aria-hidden="true" autoComplete="off" name={name} value={value} required={required} disabled={disabled} onChange={() => {}}
      onInvalid={(event) => {
        event.preventDefault();
        onWrong(problem ?? missing);
        const first = event.currentTarget.form?.querySelector("input:invalid, select:invalid, textarea:invalid") === event.currentTarget;
        if (first) window.setTimeout(() => field.current?.focus(), 0);
      }} />
  );
}

function PickerButton({ id, kind, labelledBy, shown, empty, title, close, describedBy, wrong, disabled, locked, field, children }: {
  id: string; kind: "date" | "time"; labelledBy: string; shown: string; empty: string; title: string; close: string; describedBy?: string; wrong?: boolean; disabled?: boolean; locked?: boolean;
  field: RefObject<HTMLButtonElement | null>; children: (close: () => void) => ReactNode;
}) {
  const [opened, setOpened] = useState<HTMLElement | null>(null);
  const shut = () => setOpened(null);
  return (
    <>
      <button type="button" className="picker-button" id={id} ref={field} data-kind={kind} data-wrong={wrong || undefined} data-empty={!shown || undefined} aria-haspopup="dialog" aria-expanded={Boolean(opened)}
        aria-labelledby={`${labelledBy} ${id}-value`} aria-describedby={describedBy} aria-disabled={locked || undefined} disabled={disabled} onClick={(event) => { if (!locked) setOpened(event.currentTarget); }}>
        <Icon name={kind === "date" ? "calendar" : "clock"} /><span id={`${id}-value`}>{shown || empty}</span>
      </button>
      {opened && <PickerShell field={opened} title={title} close={close} onClose={shut}>{children(shut)}</PickerShell>}
    </>
  );
}

const wordsOf = (...ids: (string | false | null | undefined)[]) => ids.filter(Boolean).join(" ") || undefined;

function Frame({ id, label, forId, hint, wrong, group, children }: { id: string; label: string; forId?: string; hint?: string; wrong: string | null; group?: boolean; children: ReactNode }) {
  return (
    <div className="form-field picker-field" role={group ? "group" : undefined} aria-labelledby={group ? `${id}-label` : undefined}>
      {group ? <span className="picker-label" id={`${id}-label`}>{label}</span> : <label htmlFor={forId} id={`${id}-label`}>{label}</label>}
      {children}
      {wrong && <p className="picker-wrong" id={`${id}-wrong`} role="alert">{wrong}</p>}
      {hint && <p className="auth-hint" id={`${id}-hint`}>{hint}</p>}
    </div>
  );
}

// "birth" is for dates of birth, and says whose: written in full, and the picker starts with the year. "quick" offers days counted from today.
export function DateField({ id, label, locale, name, required, disabled, locked, hint, describedBy, min, max, birth, quick, ...rest }: FieldProps & Limits & { birth?: "adult" | "child"; quick?: number[] }) {
  const text = pickerMessages[locale];
  const { value, wrong, setWrong, change } = useValue(rest);
  const field = useRef<HTMLButtonElement>(null);
  const problem = value && !allowed(value, { min, max }) ? min && max ? fill(text.range, { from: fullDay(min, locale), to: fullDay(max, locale) }) : text.needDate : undefined;
  return (
    <Frame id={id} forId={id} label={label} hint={hint} wrong={wrong}>
      <PickerButton id={id} kind="date" labelledBy={`${id}-label`} shown={value && (birth ? fullDay : shortDay)(value, locale)} empty={text.chooseDate} title={label} close={text.close}
        describedBy={wordsOf(wrong && `${id}-wrong`, hint && `${id}-hint`, describedBy)} wrong={Boolean(wrong)} disabled={disabled} locked={locked} field={field}>
        {(close) => <DatePicker value={value} min={min} max={max} birth={birth} quick={quick} locale={locale} onPick={(day) => { change(day); close(); }}
          onClear={required || !value ? undefined : () => { change(""); close(); }} />}
      </PickerButton>
      <FormValue name={name} value={value} required={required} disabled={disabled} problem={problem} missing={text.needDate} field={field} onWrong={setWrong} />
    </Frame>
  );
}

export function TimeField({ id, label, locale, name, required, disabled, locked, hint, describedBy, ...rest }: FieldProps) {
  const text = pickerMessages[locale];
  const { value, wrong, setWrong, change } = useValue(rest);
  const field = useRef<HTMLButtonElement>(null);
  return (
    <Frame id={id} forId={id} label={label} hint={hint} wrong={wrong}>
      <PickerButton id={id} kind="time" labelledBy={`${id}-label`} shown={value && clockText(value)} empty={text.chooseTime} title={label} close={text.close}
        describedBy={wordsOf(wrong && `${id}-wrong`, hint && `${id}-hint`, describedBy)} wrong={Boolean(wrong)} disabled={disabled} locked={locked} field={field}>
        {(close) => <TimePicker value={value} locale={locale} onPick={(time) => { change(time); close(); }} onClear={required || !value ? undefined : () => { change(""); close(); }} />}
      </PickerButton>
      <FormValue name={name} value={value} required={required} disabled={disabled} missing={text.needTime} field={field} onWrong={setWrong} />
    </Frame>
  );
}

// A date and a time side by side. The value stays empty until both are chosen.
export function MomentField({ id, label, locale, name, required, disabled, locked, hint, describedBy, quick, ...rest }: FieldProps & { quick?: number[] }) {
  const text = pickerMessages[locale];
  const { value, wrong, setWrong, change } = useValue(rest);
  const [half, setHalf] = useState({ day: "", time: "" });
  const dayField = useRef<HTMLButtonElement>(null);
  const timeField = useRef<HTMLButtonElement>(null);
  const kinds = useId();
  const now = value ? { day: value.slice(0, 10), time: value.slice(11, 16) } : half;
  function put(part: Partial<typeof half>) {
    const next = { ...now, ...part };
    setHalf(next);
    change(next.day && next.time ? `${next.day}T${next.time}` : "");
  }
  const shared = { close: text.close, describedBy: wordsOf(wrong && `${id}-wrong`, hint && `${id}-hint`, describedBy), disabled, locked };
  return (
    <Frame id={id} label={label} hint={hint} wrong={wrong} group>
      <div className="picker-pair">
        <span className="sr-only" id={`${kinds}-date`}>{text.date}</span><span className="sr-only" id={`${kinds}-time`}>{text.time}</span>
        <PickerButton {...shared} id={id} kind="date" labelledBy={`${id}-label ${kinds}-date`} shown={now.day && shortDay(now.day, locale)} empty={text.chooseDate} title={`${label}: ${text.date}`} wrong={Boolean(wrong) && !now.day} field={dayField}>
          {(close) => <DatePicker value={now.day} quick={quick} locale={locale} onPick={(day) => { put({ day }); close(); }} onClear={required || !now.day ? undefined : () => { put({ day: "" }); close(); }} />}
        </PickerButton>
        <PickerButton {...shared} id={`${id}-time`} kind="time" labelledBy={`${id}-label ${kinds}-time`} shown={now.time && clockText(now.time)} empty={text.chooseTime} title={`${label}: ${text.time}`} wrong={Boolean(wrong) && !now.time} field={timeField}>
          {(close) => <TimePicker value={now.time} locale={locale} onPick={(time) => { put({ time }); close(); }} onClear={required || !now.time ? undefined : () => { put({ time: "" }); close(); }} />}
        </PickerButton>
      </div>
      <FormValue name={name} value={value} required={required} disabled={disabled} missing={now.day ? text.needTime : text.needDate} field={now.day ? timeField : dayField} onWrong={setWrong} />
    </Frame>
  );
}
