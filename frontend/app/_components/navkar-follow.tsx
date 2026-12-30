"use client";

import { sessionEndedEvent } from "../api-url";
import { useEffect, useRef, useState } from "react";
import type { ExtraMessages } from "../_i18n/extra-messages";
import times from "../_i18n/navkar-times.json";
import { navkar } from "../_i18n/navkar";
import { playTanpura, stopMusic } from "./ambience";
import { useDevicePreferences } from "./device-preferences";
import { endOf, lineAt, startOf } from "./follow-along";
import { Icon } from "./icon";
import { useScreenOn } from "./samayik-timer";
import { Sheet } from "./sheet";
import { borrowPlayer, recordingOf, speakerNow } from "./speech";

const slower = 0.84;
// A breath before the Navkar begins again.
const breath = 700;

// Recites the Navkar from its one unbroken recording and lights each line as it is heard.
export function NavkarFollow({ copy, close, onClose }: { copy: ExtraMessages["jaap"]; close: string; onClose: () => void }) {
  const { awake, calm, speed } = useDevicePreferences();
  // Chosen once, so a new voice in the settings waits for the next opening.
  const [speaker] = useState(speakerNow);
  const [playing, setPlaying] = useState(false);
  const [line, setLine] = useState(-1);
  const [repeat, setRepeat] = useState(false);
  const [slow, setSlow] = useState(speed === "slow");
  const [failed, setFailed] = useState(false);
  const wish = useRef({ repeat, slow });
  const sound = useRef<string | null>(null);
  const place = useRef(0);
  const pause = useRef(() => {});
  const list = useRef<HTMLDivElement>(null);
  const lines = times[speaker];
  useScreenOn(playing && awake);

  function start(from: number, only: number | null = null) {
    stopMusic();
    pause.current();
    let frame = 0;
    let timer = 0;
    let endDrone = () => {};
    const { audio, held, release } = borrowPlayer(() => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      endDrone();
      audio.onended = audio.onerror = null;
      setPlaying(false);
    });
    pause.current = () => { if (held()) release(); };
    place.current = from;
    setFailed(false);
    setPlaying(true);
    setLine(only ?? lineAt(lines, from));

    const fail = () => {
      if (!held()) return;
      setFailed(true);
      release();
    };
    const go = (at: number) => {
      if (!held()) return;
      audio.currentTime = at;
      audio.playbackRate = wish.current.slow ? slower : 1;
      audio.play().catch(fail);
    };
    // Repeats, or stops with the next press of Play going on from here.
    const finish = (again: number, next: number) => {
      place.current = next;
      if (!wish.current.repeat) return release();
      audio.pause();
      timer = window.setTimeout(() => { go(again); follow(); }, breath);
    };
    const follow = () => {
      frame = requestAnimationFrame(() => {
        if (!held()) return;
        const now = audio.currentTime;
        audio.playbackRate = wish.current.slow ? slower : 1;
        if (!audio.paused) place.current = now;
        if (only === null) setLine(lineAt(lines, now));
        else if (now >= endOf(lines, only)) return finish(startOf(lines, only), only + 1 < lines.length ? startOf(lines, only + 1) : 0);
        follow();
      });
    };
    const begin = (url: string) => {
      if (!held()) return;
      audio.onerror = fail;
      audio.onended = () => {
        cancelAnimationFrame(frame);
        finish(only === null ? 0 : startOf(lines, only), 0);
      };
      const ready = () => {
        if (!held()) return;
        endDrone = playTanpura();
        go(from);
        follow();
      };
      if (audio.src === url) return ready();
      audio.addEventListener("loadedmetadata", ready, { once: true });
      audio.src = url;
    };
    if (sound.current) return begin(sound.current);
    // Loaded whole, so a tap can jump to any line at once.
    fetch(recordingOf(navkar, speaker)).then(async (response) => {
      if (!response.ok) throw new Error("No recording");
      const blob = await response.blob();
      if (held()) begin(sound.current ??= URL.createObjectURL(blob));
    }).catch(fail);
  }

  // Opening the sheet is the request to listen, so it begins at once.
  const first = useRef(start);
  useEffect(() => {
    first.current(0);
    const hide = () => { if (document.visibilityState === "hidden") pause.current(); };
    const ended = () => pause.current();
    document.addEventListener("visibilitychange", hide);
    window.addEventListener(sessionEndedEvent, ended);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener(sessionEndedEvent, ended);
      pause.current();
      if (sound.current) URL.revokeObjectURL(sound.current);
      sound.current = null;
    };
  }, []);

  useEffect(() => {
    if (!playing) return;
    const still = calm || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    list.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest", behavior: still ? "instant" : "smooth" });
  }, [line, playing, calm]);

  function toggle(key: "repeat" | "slow") {
    const next = !wish.current[key];
    wish.current[key] = next;
    (key === "repeat" ? setRepeat : setSlow)(next);
  }

  const verse = (from: number, to?: number) => (
    <ol start={from + 1}>
      {navkar.slice(from, to).map((text, at) => (
        <li key={text}><button type="button" className="follow-line" lang="pra" aria-current={line === from + at || undefined} onClick={() => start(startOf(lines, from + at), from + at)}>{text}</button></li>
      ))}
    </ol>
  );

  return (
    <Sheet title={copy.listen} close={close} full onClose={onClose}>
      <div className="follow" data-playing={playing || undefined}>
        <div className="follow-lines" ref={list}>{verse(0, 5)}{verse(5)}</div>
        <p role={failed ? "alert" : undefined}>{failed ? copy.silent : copy.tapLine}</p>
        <div className="follow-controls">
          <button type="button" className="follow-choice" aria-pressed={repeat} onClick={() => toggle("repeat")}><Icon name="repeat" />{copy.repeat}</button>
          <button type="button" className="follow-play" aria-label={playing ? copy.pause : copy.play} onClick={() => playing ? pause.current() : start(place.current)}><Icon name={playing ? "pause" : "play"} /></button>
          <button type="button" className="follow-choice" aria-pressed={slow} onClick={() => toggle("slow")}><Icon name="slow" />{copy.slower}</button>
        </div>
      </div>
    </Sheet>
  );
}
