"use client";

import { useState, type FormEvent } from "react";
import type { DailyMessages } from "../_i18n/daily-messages";
import type { Locale } from "../_i18n/messages";
import { fullDay } from "./dates";
import { Icon } from "./icon";
import { MonthView } from "./month-view";
import { fill } from "./resource";
import { addOwn, doneOn, isKnown, monthDays, ownLength, ownLimit, ownText, sadhanaItems, type SadhanaDays } from "./sadhana";
import { Sheet } from "./sheet";

// The month at a glance, and which items are on the person's own list.
export function SadhanaSheet({ days, list, today, locale, copy, onList, onClose }: {
  days: SadhanaDays; list: string[]; today: string; locale: Locale; copy: DailyMessages["sadhana"]; onList: (list: string[]) => void; onClose: () => void;
}) {
  const [back, setBack] = useState(0);
  const [text, setText] = useState("");
  const { days: month } = monthDays(today, back);
  const full = month.filter((day) => doneOn(days, day, list) === list.length).length;
  const some = month.filter((day) => doneOn(days, day, list) > 0).length;
  const own = list.filter((item) => !isKnown(item));

  function add(event: FormEvent) {
    event.preventDefault();
    onList(addOwn(list, text));
    setText("");
  }
  function keep(item: string, on: boolean) {
    const next = on ? [...list, item] : list.filter((value) => value !== item);
    if (next.length) onList([...sadhanaItems.filter((value) => next.includes(value)), ...next.filter((value) => !isKnown(value))]);
  }

  return (
    <Sheet title={copy.month} close={copy.close} onClose={onClose}>
      <div className="sadhana-sheet" data-tone="shivir">
        <MonthView today={today} back={back} locale={locale} copy={copy} onBack={setBack} look={(day) => {
          const done = doneOn(days, day, list);
          return { "data-level": done === 0 ? 0 : done === list.length ? 3 : done * 2 >= list.length ? 2 : 1 };
        }}>
          {(day) => <><span aria-hidden="true">{Number(day.slice(8))}</span><span className="sr-only">{fullDay(day, locale)}: {doneOn(days, day, list)}/{list.length}</span></>}
        </MonthView>
        <p className="month-sum">{fill(copy.monthSum, { some, full })}</p>
        <fieldset className="choice-chips">
          <legend>{copy.choose}</legend>
          {sadhanaItems.map((item) => <label key={item}><input type="checkbox" checked={list.includes(item)} onChange={(event) => keep(item, event.target.checked)} /><span>{copy.items[item]}</span></label>)}
        </fieldset>
        {own.length > 0 && (
          <ul className="own-niyams">{own.map((item) => (
            <li key={item}><bdi>{ownText(item)}</bdi><button type="button" className="secondary" aria-label={fill(copy.remove, { name: ownText(item) })} disabled={list.length === 1} onClick={() => keep(item, false)}><Icon name="close" /></button></li>
          ))}</ul>
        )}
        {own.length < ownLimit && (
          <form className="own-form" onSubmit={add}>
            <label htmlFor="own-niyam">{copy.own}</label>
            <div><input id="own-niyam" enterKeyHint="done" autoComplete="off" value={text} maxLength={ownLength} placeholder={copy.ownExample} onChange={(event) => setText(event.target.value)} />
              <button type="submit" disabled={!text.trim()}><Icon name="plus" />{copy.add}</button></div>
          </form>
        )}
        <p className="role-hint">{copy.stays}</p>
      </div>
    </Sheet>
  );
}