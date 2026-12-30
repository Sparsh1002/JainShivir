"use client";

import { useState } from "react";
import { gathas } from "../_i18n/gathas";
import type { TeacherMessages } from "../_i18n/teacher-messages";
import type { Locale } from "../_i18n/messages";
import { Icon } from "./icon";
import { LearningLotus } from "./learning-lotus";
import { closingVerse, type Presence } from "./presence";
import type { Topic } from "./practice";
import { Sheet } from "./sheet";

// The small line under his name. The dot is never the only sign: the word beside it says the same.
export function PresenceLine({ presence, copy }: { presence: Presence; copy: TeacherMessages["presence"] }) {
  return <p className="presence" data-presence={presence}><i aria-hidden="true" />{copy[presence]}</p>;
}

// A question that did not get through. It is sent only after the person says so.
export function HeldQuestion({ text, lang, connected, busy, copy, onSend, onRemove }: {
  text: string; lang: string; connected: boolean; busy: boolean; copy: TeacherMessages["held"]; onSend: () => void; onRemove: () => void;
}) {
  return (
    <div className="turn turn-user held-question">
      <div className="bubble bubble-user" lang={lang}>{text}</div>
      <p role="status"><Icon name="clock" />{connected ? copy.ready : copy.waiting}</p>
      <div className="held-actions">
        <button type="button" className="secondary" onClick={onRemove}>{copy.remove}</button>
        {connected && <button type="button" disabled={busy} onClick={onSend}><Icon name="send" />{copy.send}</button>}
      </div>
    </div>
  );
}

type WayName = "simple" | "deeper" | "story";
const wayIcons = { simple: "leaf", deeper: "search", story: "book" } as const;

// One answer that can open in three directions.
export function AnswerWays({ copy, lang, onChoose }: { copy: TeacherMessages["ways"]; lang: string; onChoose: (question: string) => void }) {
  return (
    <ul className="answer-ways" aria-label={copy.label} lang={lang}>
      {(["simple", "deeper", "story"] as const).map((way: WayName) => (
        <li key={way}><button type="button" className="secondary" data-way={way} onClick={() => onChoose(copy[way].ask)}><Icon name={wayIcons[way]} />{copy[way].label}</button></li>
      ))}
    </ul>
  );
}

// The end of a visit: one real verse that fits what was talked about, and the petals of today.
export function VisitEnd({ topics, today, locale, copy, close, onDone, onClose }: {
  topics: Topic[]; today: string[]; locale: Locale; copy: TeacherMessages["end"]; close: string; onDone: () => void; onClose: () => void;
}) {
  const [day] = useState(() => Math.floor(Date.now() / 86_400_000));
  const verse = gathas.find(({ id }) => id === closingVerse(today, gathas.map(({ id }) => id), day)) ?? gathas[0];
  const talked = topics.filter(({ id }) => today.includes(id));
  return (
    <Sheet title={copy.title} close={close} onClose={onClose}>
      <div className="visit-end">
        <LearningLotus topics={topics.map(({ id }) => id)} open={today} />
        <blockquote lang="pra-Deva">{verse.lines.map((line) => <span key={line}>{line}</span>)}</blockquote>
        <p>{verse.meaning[locale]}</p>
        <small>{verse.source[locale === "hi" ? "hi" : "en"]}</small>
        {talked.length > 0 && <p className="visit-topics">{copy.today}: {talked.map(({ title }) => title).join(", ")}</p>}
      </div>
      <div className="sheet-actions">
        <button type="button" className="secondary" onClick={onClose}>{copy.stay}</button>
        <button type="button" onClick={onDone}>{copy.done}</button>
      </div>
    </Sheet>
  );
}
