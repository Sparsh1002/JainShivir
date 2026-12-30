"use client";

import { useEffect, useState } from "react";
import type { ExtraMessages } from "../_i18n/extra-messages";
import type { Locale } from "../_i18n/messages";
import { placeMessages } from "../_i18n/place-messages";
import { shivirToday } from "./attendance-state";
import { findPlace, type PlaceProblem } from "./device-access";
import { timeText } from "./dates";
import { Icon } from "./icon";
import { PlacePicker } from "./place-picker";
import { Loading } from "./placeholders";
import { fill } from "./resource";
import { Sheet } from "./sheet";
import { pachkhanTimes, sunTimes } from "./sun";

// One place for each account, because families share phones.
const storageKey = (accountId: string) => `shivir-place-${accountId}`;
type Position = { latitude: number; longitude: number };
type Place = Position & { city?: string };

function readPlace(accountId: string): Place | null {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey(accountId)) ?? "null") as Place | null;
    return Number.isFinite(value?.latitude) && Number.isFinite(value?.longitude) ? value : null;
  } catch {
    return null;
  }
}

// About 10 km apart is close enough for sunrise. A town that is missing from the list uses the middle of its state.
async function cityPlace(state: string, city: string): Promise<Place | null> {
  const places = (await import("../_i18n/city-places.json")).default as unknown as Record<string, Record<string, [number, number] | null>>;
  const found = places[state]?.[city] ?? places[state]?.[""];
  return found ? { latitude: found[0], longitude: found[1], city } : null;
}

// Today's pachkhan times. The place is rounded to about 10 km, stays on this device, and is never sent anywhere.
export function SunCard({ accountId, copy, locale, home, waiting, unavailable, close, onReminders }: {
  accountId: string; copy: ExtraMessages["sun"]; locale: Locale; home: { state: string | null; city: string | null } | null; waiting: boolean; unavailable: string; close: string; onReminders: () => void;
}) {
  const [chosen, setChosen] = useState(() => readPlace(accountId));
  const [profilePlace, setProfilePlace] = useState<Place | null | undefined>(undefined);
  const [status, setStatus] = useState<"idle" | "finding" | PlaceProblem>("idle");
  const [picking, setPicking] = useState(false);
  const [now, setNow] = useState(() => new Date());
  // A phone keeps the list folded. A wider screen has the room, so the card is not left empty.
  const [roomy] = useState(() => typeof window !== "undefined" && window.matchMedia("(min-width: 48rem)").matches);
  const text = placeMessages[locale].place;
  const place = chosen ?? profilePlace;
  const homeState = home?.state;
  const homeCity = home?.city;
  // The profile, or the place of its city, is still on its way.
  const loading = !chosen && (waiting || Boolean(homeState && homeCity && profilePlace === undefined));

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  // The city in the profile works straight away, without any permission.
  useEffect(() => {
    if (chosen || !homeState || !homeCity) return;
    let current = true;
    void cityPlace(homeState, homeCity).then((found) => { if (current) setProfilePlace(found); }, () => { if (current) setProfilePlace(null); });
    return () => { current = false; };
  }, [chosen, homeState, homeCity]);

  function keep(found: Place) {
    setChosen(found);
    setStatus("idle");
    try {
      localStorage.setItem(storageKey(accountId), JSON.stringify(found));
    } catch {
      // The times still show on this page when storage is disabled.
    }
  }
  async function find() {
    setStatus("finding");
    const found = await findPlace();
    if (typeof found === "string") setStatus(found);
    else keep({ latitude: Math.round(found.latitude * 10) / 10, longitude: Math.round(found.longitude * 10) / 10 });
  }
  async function choose(state: string, city: string) {
    const found = await cityPlace(state, city).catch(() => null);
    setPicking(false);
    if (found) keep(found);
    else setStatus("unavailable");
  }

  // The city list is Indian, so a chosen city keeps India's day and clock wherever the family is. A device position uses its own.
  const timeZone = place?.city ? "Asia/Kolkata" : undefined;
  const [year, month, date] = (place?.city ? shivirToday(now).split("-").map(Number) : [now.getFullYear(), now.getMonth() + 1, now.getDate()]);
  const sun = place && sunTimes(year, month, date, place.latitude, place.longitude);
  const times = sun ? pachkhanTimes(sun.sunrise, sun.sunset) : [];
  const upcoming = times.find(({ at }) => at > now.getTime());
  const next = upcoming?.name;
  const wait = upcoming ? Math.ceil((upcoming.at - now.getTime()) / 60_000) : 0;
  const actions = (
    <div className="form-actions">
      <button type="button" className={place ? "auth-link" : undefined} disabled={status === "finding"} onClick={() => void find()}><Icon name="pin" />{status === "finding" ? copy.finding : copy.find}</button>
      <button type="button" className={place ? "auth-link" : "secondary"} onClick={() => setPicking(true)}>{text.pick}</button>
      {place && <button type="button" className="secondary" onClick={onReminders}><Icon name="bell" />{copy.reminder}</button>}
    </div>
  );
  return (
    <section className="sun-card" data-tone="home" aria-labelledby="sun-heading" aria-busy={loading}>
      <header><span className="feature-icon"><Icon name="theme" /></span><div><h2 id="sun-heading">{copy.heading}</h2><p>{loading ? <i className="bone bone-line" style={{ width: "12rem" }} aria-hidden="true" /> : place ? fill(text.timesFor, { place: place.city ?? text.here }) : copy.intro}</p></div></header>
      {place && !sun && <p>{copy.polar}</p>}
      {upcoming && (
        <p className="sun-left"><Icon name="clock" /><span>{copy.names[upcoming.name]}</span>
          <strong>{wait >= 60 ? fill(copy.left, { hours: Math.floor(wait / 60), minutes: wait % 60 }) : fill(copy.minutesLeft, { minutes: wait })}</strong></p>
      )}
      {loading ? <Loading shape={roomy ? "sunOpen" : "sun"} rows={now.getHours() < 19 ? 1 : 0} /> : !place && actions}
      {times.length > 0 && (
        <details className="sun-all" open={roomy}>
        <summary>{copy.all}</summary>
        <ol className="sun-times">
          {times.map(({ name, at }) => (
            <li key={name} data-next={name === next || undefined}>
              <span>{copy.names[name]}{name === next && <small>{copy.next}</small>}</span><strong>{timeText(at, timeZone)}</strong>
            </li>
          ))}
        </ol>
        {actions}
        <p className="group-note"><Icon name="info" />{copy.note}</p>
        </details>
      )}
      {place && !sun && actions}
      {status !== "idle" && status !== "finding" && <p role="alert">{text.problems[status]}</p>}
      {picking && (
        <Sheet title={text.pick} close={close} onClose={() => setPicking(false)}>
          <PlacePicker text={text} locale={locale} state={home?.state ?? ""} city={home?.city ?? ""} unavailable={unavailable} onChoose={(state, city) => void choose(state, city)} />
        </Sheet>
      )}
    </section>
  );
}
