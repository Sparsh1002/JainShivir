"use client";

import { useEffect, useRef, useState } from "react";
import type { ExperienceMessages } from "../_i18n/experience-messages";
import type { ShellMessages } from "../_i18n/shell-messages";
import { stopMusic } from "./ambience";
import { useDevicePreferences } from "./device-preferences";
import { timeText } from "./dates";
import { buzz, play } from "./feedback";
import { fill } from "./resource";
import { Ring } from "./ring";
import { Sadhak, type Look } from "./sadhak";
import { followClock, readClocks, restoreSamayik, samayikBeads, samayikKey, samayikProgress, savedSamayik, startSamayik } from "./samayik";
import { Sheet } from "./sheet";
import { track } from "./track";

function readSaved(key: string) {
  try {
    return restoreSamayik(localStorage.getItem(key), Date.now());
  } catch {
    return null;
  }
}

function save(key: string, endsAt: number | null) {
  try {
    if (endsAt === null) localStorage.removeItem(key);
    else localStorage.setItem(key, savedSamayik(endsAt, Date.now()));
  } catch {
    // The timer still runs on this page when storage is disabled.
  }
}

// Does not bring back a Samayik that was ended in another tab.
function keepSeen(key: string, endsAt: number) {
  try {
    if (localStorage.getItem(key) !== null) save(key, endsAt);
  } catch {
    // As above.
  }
}

// Browsers let go of the screen when the page is hidden, so it is asked for again on return.
export function useScreenOn(wanted: boolean) {
  useEffect(() => {
    if (!wanted || !("wakeLock" in navigator)) return;
    let current = true;
    let lock: WakeLockSentinel | null = null;
    async function ask() {
      if (document.visibilityState !== "visible") return;
      try {
        lock = await navigator.wakeLock.request("screen");
        if (!current) void lock.release();
      } catch {
        // The phone can refuse, for example when the battery is low.
      }
    }
    void ask();
    document.addEventListener("visibilitychange", ask);
    return () => {
      current = false;
      document.removeEventListener("visibilitychange", ask);
      void lock?.release();
    };
  }, [wanted]);
}

export function SamayikTimer({ copy, text, close, look, accountId }: { copy: ExperienceMessages["samayik"]; text: ShellMessages["samayik"]; close: string; look: Look; accountId: string }) {
  const key = samayikKey + accountId;
  const [endsAt, setEndsAt] = useState(() => readSaved(key));
  const [now, setNow] = useState(() => Date.now());
  const { complete, lit, clock } = samayikProgress(endsAt, now);
  const running = endsAt !== null && !complete;
  const wasRunning = useRef(false);
  const [focused, setFocused] = useState(false);
  const [ending, setEnding] = useState(false);
  const { awake } = useDevicePreferences();
  useScreenOn(running && awake);

  useEffect(() => {
    if (complete && wasRunning.current) {
      save(key, null);
      track("samayik_finished");
      play("complete");
      buzz([80, 120, 80, 120, 160]);
    }
    wasRunning.current = running;
  }, [complete, running, key]);

  useEffect(() => {
    if (!running) return;
    let before = readClocks();
    let seen = before.wall;
    let awake = document.visibilityState === "visible";
    keepSeen(key, endsAt);
    const look = () => {
      const clocks = readClocks();
      const end = followClock(endsAt, before, clocks, awake);
      before = clocks;
      awake = document.visibilityState === "visible";
      if (end !== endsAt || !awake || Math.abs(clocks.wall - seen) >= 10_000) {
        seen = clocks.wall;
        keepSeen(key, end);
      }
      setEndsAt(end);
      setNow(clocks.wall);
    };
    const timer = window.setInterval(look, 1_000);
    document.addEventListener("visibilitychange", look);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", look);
    };
  }, [running, endsAt, key]);

  function change(next: number | null) {
    setNow(Date.now());
    setEndsAt(next);
    setEnding(false);
    save(key, next);
  }

  const asking = running && ending;
  const line = complete ? copy.complete : asking ? text.sure : running ? fill(text.ends, { time: timeText(endsAt) }) : copy.intro;
  // The card and the full screen show the same things, and nothing moves when the Samayik begins or ends.
  // The question has "keep going" where "end early" was, so a double tap never ends it.
  const parts = (full: boolean) => (
    <>
      <Ring value={lit} total={samayikBeads} text={clock} label={`${copy.remaining}: ${clock}`} />
      <div className="calm-copy">
        {!full && <h2 id="samayik-heading">{copy.heading}</h2>}
        <p role="status">{line}</p>
      </div>
      <Sadhak look={look} pose="samayik" />
      <div className="calm-buttons">
        {running
          ? <button type="button" className="gold" onClick={() => setEnding(!asking)}>{asking ? text.stay : copy.end}</button>
          : <button type="button" className="gold" aria-label={complete ? undefined : copy.start} onClick={() => { stopMusic(); play("bead"); change(startSamayik(Date.now())); track("samayik_started"); }}>{complete ? copy.again : text.begin}</button>}
        <button type="button" className="glass-chip" onClick={(event) => { if (asking) change(null); else if (full) event.currentTarget.closest("dialog")?.close(); else setFocused(true); }}>{asking ? text.stop : full ? text.back : text.focus}</button>
      </div>
    </>
  );
  return (
    <section className="samayik calm-card" data-running={running} aria-labelledby="samayik-heading">
      {parts(false)}
      {focused && (
        <Sheet title={copy.heading} close={close} full onClose={() => setFocused(false)}>
          <div className="calm-focus">{parts(true)}</div>
        </Sheet>
      )}
    </section>
  );
}
