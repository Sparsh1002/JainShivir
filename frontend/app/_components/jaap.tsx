"use client";

import { useEffect, useState } from "react";
import type { ExtraMessages } from "../_i18n/extra-messages";
import { readPractice, saveJaapCount, subscribePractice } from "./account-sync";
import { stopMusic, useMusic } from "./ambience";
import { shivirToday } from "./attendance-state";
import { buzz, play } from "./feedback";
import { Icon } from "./icon";
import { useDevicePreferences } from "./device-preferences";
import { NavkarFollow } from "./navkar-follow";
import { fill } from "./resource";
import { Sadhak, type Look } from "./sadhak";
import { useScreenOn } from "./samayik-timer";
import { Sheet } from "./sheet";
import { track } from "./track";

const beadsInMala = 108;

// Counts today's beads for this account. Progress follows the person across devices.
export function Jaap({ copy, close, back, look, accountId, active }: { copy: ExtraMessages["jaap"]; close: string; back: string; look: Look; accountId: string; active: boolean }) {
  const [focused, setFocused] = useState(false);
  const [listening, setListening] = useState(false);
  // Leaving Home ends the recitation.
  if (listening && !active) setListening(false);
  const { awake } = useDevicePreferences();
  useScreenOn(focused && awake);
  const [jaapDays, setJaapDays] = useState(() => readPractice(accountId).jaapDays);
  useEffect(() => subscribePractice(accountId, () => setJaapDays(readPractice(accountId).jaapDays)), [accountId]);
  const day = shivirToday();
  const count = jaapDays[day] ?? 0;
  const reciting = useMusic() === "navkar";
  const malas = Math.floor(count / beadsInMala);
  const bead = count % beadsInMala;
  const justDone = count > 0 && bead === 0;
  // The count before "start again", so a mistaken tap can be undone.
  const [cleared, setCleared] = useState(0);
  const undoTo = count > 0 ? count - 1 : cleared;

  function save(next: number) {
    setCleared(0);
    setJaapDays((prev) => {
      const days = { ...prev };
      if (next > 0) days[day] = next;
      else delete days[day];
      return days;
    });
    saveJaapCount(accountId, day, next);
  }

  function add() {
    const next = count + 1;
    save(next);
    const complete = next % beadsInMala === 0;
    play(complete ? "complete" : "bead");
    buzz(complete ? [60, 80, 60] : 12);
    if (complete) track("jaap_mala");
  }

  const shown = justDone ? beadsInMala : bead;
  const line = (first: string) => justDone ? copy.done : malas === 1 ? copy.one : malas > 0 ? fill(copy.malas, { count: malas }) : first;
  const beads = (
    <>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="54" />
        <circle className="jaap-on" cx="60" cy="60" r="54" pathLength={beadsInMala} strokeDasharray={`${shown} ${beadsInMala}`} />
      </svg>
      <span key={count}>{shown}</span>
    </>
  );

  // The same parts in the same places as the Samayik card, with the same "calm" styles.
  return (
    <section className="jaap calm-card" data-tone="shivir" aria-labelledby="jaap-heading">
      <button type="button" className="jaap-bead" aria-label={`${copy.count}: ${shown}`} onClick={add}>{beads}</button>
      <div className="calm-copy">
        <h2 id="jaap-heading">{copy.heading}</h2>
        <p role="status">{line(copy.intro)}</p>
      </div>
      <Sadhak look={look} pose="mala" />
      {(count > 0 || cleared > 0) && (
        <div className="calm-tools">
          <button type="button" className="glass-chip" aria-label={copy.undo} title={copy.undo} onClick={() => save(undoTo)}><Icon name="undo" /></button>
          {count > 0 && <button type="button" className="glass-chip" aria-label={copy.reset} title={copy.reset} onClick={() => { save(0); setCleared(count); }}><Icon name="repeat" /></button>}
        </div>
      )}
      <div className="calm-buttons">
        <button type="button" className="gold" onClick={() => setFocused(true)}>{copy.focus}</button>
        <button type="button" className="glass-chip" onClick={() => reciting ? stopMusic() : setListening(true)}><Icon name={reciting ? "stop" : "sound"} />{reciting ? copy.stop : copy.listen}</button>
      </div>
      {listening && <NavkarFollow copy={copy} close={close} onClose={() => setListening(false)} />}
      {focused && (
        <Sheet title={copy.heading} close={close} full onClose={() => setFocused(false)}>
          <div className="calm-focus">
            <button type="button" className="jaap-anywhere" aria-label={`${copy.count}: ${shown}`} onClick={add} />
            <div className="jaap-bead" aria-hidden="true">{beads}</div>
            <div className="calm-copy"><p role="status">{line(copy.anywhere)}</p></div>
            <Sadhak look={look} pose="mala" />
            <div className="calm-buttons">
              <button type="button" className="glass-chip" disabled={count === 0 && cleared === 0} onClick={() => save(undoTo)}><Icon name="undo" />{copy.undo}</button>
              <button type="button" className="glass-chip" onClick={(event) => event.currentTarget.closest("dialog")?.close()}>{back}</button>
            </div>
          </div>
        </Sheet>
      )}
    </section>
  );
}
