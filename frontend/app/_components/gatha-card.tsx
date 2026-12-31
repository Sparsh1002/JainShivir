"use client";

import { useEffect, useRef, useState } from "react";
import type { CompanionMessages } from "../_i18n/companion-messages";
import { dailyMessages } from "../_i18n/daily-messages";
import { gathas } from "../_i18n/gathas";
import { messages, type Locale } from "../_i18n/messages";
import { playTanpura, stopMusic } from "./ambience";
import type { CompanionOverview } from "./companion-store";
import { shivirToday } from "./attendance-state";
import { Icon } from "./icon";
import { Kamal } from "./kamal";
import { fill } from "./resource";
import type { Look } from "./sadhak";
import { readAloud, setClientTts, stopSpeaking, unlockSpeech } from "./speech";
import { VersePicture } from "./verse-picture";

// One verse from the Agams each day, the same for everyone, with its meaning, a voice, and a way to send it to family.
export function GathaCard({ locale, look, streakCopy, data, waiting, active, onAsk }: {
  locale: Locale; look: Look; streakCopy: CompanionMessages; data: CompanionOverview | null; waiting: boolean; active: boolean; onAsk: (question: string) => void;
}) {
  const [index, setIndex] = useState(() => Math.floor(Date.parse(shivirToday()) / 86_400_000) % gathas.length);
  const [reading, setReading] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [picture, setPicture] = useState<Parameters<typeof VersePicture>[0]["verse"] | null>(null);
  // True only while this card owns the voice, so it never stops the Navkar or another reader.
  const mine = useRef(false);
  const copy = dailyMessages[locale].gatha;
  const { id, lines, source, meaning, ask } = gathas[index];
  const from = source[locale === "hi" ? "hi" : "en"];

  // Leaving Home, or hiding this card, stops the voice.
  useEffect(() => {
    if (!active) return;
    return () => { if (mine.current) stopSpeaking(); };
  }, [active]);

  // Warm on-device TTS in the background so Listen can start in a fraction of a second.
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    void import("../_voice/warm-voice").then(({ warmVoiceModels }) => {
      if (!cancelled) return warmVoiceModels();
    }).then((ok) => {
      if (!ok || cancelled) return;
      setClientTts(true);
      unlockSpeech();
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [active]);

  function listen() {
    if (reading) return stopSpeaking();
    stopMusic();
    setReading(true);
    setPreparing(true);
    mine.current = true;
    stopSpeaking();
    const hush = playTanpura();
    readAloud([...lines, meaning[locale]].join("\n"), locale, () => {
      hush();
      mine.current = false;
      setReading(false);
      setPreparing(false);
    }, () => setPreparing(false), setPreparing);
  }
  async function share() {
    const text = `${lines.join("\n")}\n\n${meaning[locale]}\n${from}\n\n${messages[locale].name}`;
    try {
      if ("share" in navigator) return await navigator.share({ text });
      await (navigator as Navigator).clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2_500);
    } catch {
      // The person closed the share sheet.
    }
  }

  return (
    <section className="thought-card" data-tone="staff" aria-labelledby="gatha-heading">
      <Kamal mood="happy" />
      <div className="thought-text" key={id}>
        <div className="gatha-top"><h2 id="gatha-heading">{copy.heading}</h2>
          <button type="button" className="glass-chip" aria-label={copy.next} onClick={() => { if (reading) stopSpeaking(); setIndex((index + 1) % gathas.length); }}><Icon name="arrow" /></button></div>
        <blockquote lang="pra">{lines.map((line) => <span key={line}>{line}</span>)}</blockquote>
      </div>
      <div className="gatha-meaning" key={`${id}-meaning`}><p>{meaning[locale]}</p><small>{from}</small></div>
      <div className="form-actions">
        <button type="button" className="gold" aria-pressed={reading} data-preparing={preparing || undefined} aria-busy={preparing || undefined} onClick={listen}><Icon name={reading ? "stop" : "sound"} />{reading ? copy.stop : copy.listen}</button>
        <button type="button" className="glass-chip" onClick={() => void share()}><Icon name={copied ? "check" : "share"} />{copied ? copy.copied : copy.share}</button>
        <button type="button" className="glass-chip" onClick={() => setPicture({ lines, meaning: meaning[locale], source: from, appName: messages[locale].name })}><Icon name="image" />{copy.picture}</button>
        <button type="button" className="glass-chip" onClick={() => onAsk(ask[locale])}><Icon name="spark" />{copy.ask}</button>
      </div>
      {waiting && <div className="week" aria-hidden="true"><p><b className="bone bone-line" style={{ width: "7rem" }} /></p><span>{Array.from({ length: 7 }, (_, day) => <i key={day} />)}</span></div>}
      {data && (
        <div className="week">
          <p><Icon name="flame" />{data.streak > 0 ? fill(streakCopy.streak, { count: data.streak }) : streakCopy.startStreak}</p>
          <span role="img" aria-label={`${streakCopy.week}: ${data.week.filter(Boolean).length}/7`}>{data.week.map((done, day) => <i key={day} data-done={done || undefined} />)}</span>
        </div>
      )}
      {picture && <VersePicture verse={picture} look={look} copy={dailyMessages[locale].picture} onClose={() => setPicture(null)} />}
    </section>
  );
}
