"use client";

import { useState, type FormEvent } from "react";
import type { Locale } from "../_i18n/messages";
import type { PlaceMessages } from "../_i18n/place-messages";
import { profileMessages } from "../_i18n/profile-messages";
import { CouldNotLoad } from "./trouble";
import { useLocations, type State } from "./use-locations";

// For phones that cannot share a location, and for people who would rather not.
export function PlacePicker({ text, locale, state: first, city: firstCity, unavailable, onChoose }: {
  text: PlaceMessages["place"]; locale: Locale; state: string; city: string; unavailable: string; onChoose: (state: string, city: string) => void;
}) {
  const [state, setState] = useState(first);
  const [city, setCity] = useState(firstCity);
  const labels = profileMessages[locale];
  const states = useLocations<State[]>("", "states");
  const cities = useLocations<string[]>(state ? `?state=${encodeURIComponent(state)}` : "", "cities");
  const names = Array.isArray(cities.data) ? cities.data : [];
  const failed = states.data === "error" || cities.data === "error";

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (names.includes(city)) onChoose(state, city);
  }

  return (
    <form className="sheet-form" onSubmit={submit}>
      <p>{text.pickHint}</p>
      <div className="form-field">
        <label htmlFor="place-state">{labels.state}</label>
        <select id="place-state" required value={state} disabled={!Array.isArray(states.data)} onChange={(event) => { setState(event.target.value); setCity(""); }}>
          <option value="">{labels.chooseState}</option>
          {Array.isArray(states.data) && states.data.map(({ code, name, nameHi }) => <option key={code} value={code}>{locale === "hi" ? nameHi : name}</option>)}
        </select>
      </div>
      <div className="form-field">
        <label htmlFor="place-city">{labels.city}</label>
        <select id="place-city" required value={names.includes(city) ? city : ""} disabled={!names.length} onChange={(event) => setCity(event.target.value)}>
          <option value="">{labels.chooseCity}</option>
          {names.map((name) => <option key={name}>{name}</option>)}
        </select>
      </div>
      {failed && <CouldNotLoad small onRetry={() => { if (states.data === "error") states.retry(); if (cities.data === "error") cities.retry(); }}>{unavailable}</CouldNotLoad>}
      <button type="submit" className="gold" disabled={!names.includes(city)}>{text.use}</button>
    </form>
  );
}
