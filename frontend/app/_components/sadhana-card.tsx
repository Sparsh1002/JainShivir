"use client";

import { useEffect, useState } from "react";
import { dailyMessages } from "../_i18n/daily-messages";
import type { Locale } from "../_i18n/messages";
import { saveSadhanaLocal, subscribePractice, readPractice } from "./account-sync";
import { shivirToday } from "./attendance-state";
import { useConfetti } from "./celebrate";
import { weekdayOf, weekLetters } from "./dates";
import { buzz, play } from "./feedback";
import { Icon, type IconName } from "./icon";
import { fill } from "./resource";
import { doneOn, isKnown, lastDays, markWhole, ownText, restoreList, toggleSadhana, toggleTap, type SadhanaItem } from "./sadhana";
import { SadhanaSheet } from "./sadhana-sheet";
import { TapRecord } from "./tap-record";
import { track } from "./track";

const looks: Record<SadhanaItem, [IconName, string]> = {
  navkarsi: ["sunrise", "home"], navkar: ["mala", "library"], samayik: ["samayik", "staff"], swadhyay: ["book", "quizzes"], chauvihar: ["sunset", "family"], pratikraman: ["leaf", "shivir"],
};

const ownLook: [IconName, string] = ["bookmark", "family"];

// A private list for the day. Only this account sees it; it follows the person across devices.
export function SadhanaCard({ locale, accountId }: { locale: Locale; accountId: string }) {
  const copy = dailyMessages[locale].sadhana;
  const [days, setDays] = useState(() => readPractice(accountId).sadhanaDays);
  const [list, setList] = useState(() => readPractice(accountId).sadhanaList ?? restoreList(null));
  const [open, setOpen] = useState(false);
  const [finished, setFinished] = useState(false);
  const today = shivirToday();
  const done = days[today] ?? [];
  const count = doneOn(days, today, list);
  const complete = count === list.length;
  useConfetti(finished);

  useEffect(() => subscribePractice(accountId, () => {
    const next = readPractice(accountId);
    setDays(next.sadhanaDays);
    setList(next.sadhanaList ?? restoreList(null));
  }), [accountId]);

  function toggle(item: string) {
    const next = markWhole(toggleSadhana(days, today, item), today, list);
    const all = doneOn(next, today, list) === list.length;
    setDays(next);
    setFinished(all);
    if (next[today].includes(item)) {
      play(all ? "complete" : "bead");
      track(all ? "sadhana_finished" : "sadhana_marked");
    }
    buzz(all ? [60, 80, 60] : 12);
    saveSadhanaLocal(accountId, next);
  }

  return (
    <section className="sadhana" data-tone="shivir" aria-labelledby="sadhana-heading">
      <header>
        <div><h2 id="sadhana-heading">{copy.heading}</h2><p>{complete ? copy.complete : copy.intro}</p></div>
        <strong>{fill(copy.progress, { done: count, total: list.length })}</strong>
      </header>
      <div className="progress-bar" aria-hidden="true"><i style={{ width: `${count / list.length * 100}%` }} /></div>
      <ul className="sadhana-items">
        {list.map((item) => {
          const [icon, tone] = isKnown(item) ? looks[item] : ownLook;
          const on = done.includes(item);
          return (
            <li key={item} data-tone={tone}>
              <button type="button" className="sadhana-item" aria-pressed={on} onClick={() => toggle(item)}>
                <span className="feature-icon"><Icon name={on ? "check" : icon} /></span>{isKnown(item) ? copy.items[item] : <bdi>{ownText(item)}</bdi>}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="sadhana-week" role="img" aria-label={`${copy.week}: ${lastDays(today, 7).map((day) => `${doneOn(days, day, list)}/${list.length}`).join(", ")}`}>
        {lastDays(today, 7).map((day) => (
          <span key={day} data-today={day === today || undefined}>
            <i><b style={{ height: `${doneOn(days, day, list) / list.length * 100}%` }} /></i>{weekLetters(locale)[weekdayOf(day)]}
          </span>
        ))}
      </div>
      <button type="button" className="auth-link" onClick={() => setOpen(true)}><Icon name="calendar" />{copy.more}</button>
      <TapRecord days={days} today={today} locale={locale} onToggle={(day, kind, whole) => {
        const next = toggleTap(days, day, kind, list, whole);
        setDays(next);
        setFinished(false);
        track("tap_noted");
        saveSadhanaLocal(accountId, next);
      }} />
      {open && <SadhanaSheet days={days} list={list} today={today} locale={locale} copy={copy} onClose={() => setOpen(false)}
        onList={(next) => {
          const marked = markWhole(days, today, next);
          setList(next);
          setDays(marked);
          setFinished(false);
          saveSadhanaLocal(accountId, marked, next);
        }} />}
    </section>
  );
}
