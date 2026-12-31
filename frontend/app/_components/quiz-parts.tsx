"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { LearningMessages } from "../_i18n/learning-messages";
import { languages, type Locale } from "../_i18n/messages";
import { countdown } from "./quiz-rules";
import { stopMusic } from "./ambience";
import { Icon } from "./icon";
import { fill } from "./resource";
import { Ring } from "./ring";
import { readAloud, stopSpeaking } from "./speech";

export const optionLetters = ["A", "B", "C", "D"];
export const optionTones = ["family", "library", "home", "shivir"];

// The server's clock decides. The phone only measures how far its own clock is from it.
export function useSecondsLeft(endsAt: string | null, serverNow: string) {
  const [clock, setClock] = useState<{ key: string; left: number } | null>(null);
  const key = `${endsAt}|${serverNow}`;
  useEffect(() => {
    if (!endsAt) return;
    const finish = performance.now() + Date.parse(endsAt) - Date.parse(serverNow);
    const tick = () => setClock({ key, left: Math.max(0, (finish - performance.now()) / 1_000) });
    const timer = window.setInterval(tick, 200);
    return () => window.clearInterval(timer);
  }, [endsAt, serverNow, key]);
  if (!endsAt) return 0;
  return clock?.key === key ? clock.left : Math.max(0, (Date.parse(endsAt) - Date.parse(serverNow)) / 1_000);
}

export type Clock = { left: number; total: number };

// The clock sits in the middle of the card's top border, where every player can see it without losing the question.
// Reads the question and its options, only when somebody presses it. Another question, a chosen answer, or leaving the page stops it.
function QuestionSpeaker({ text, language, copy }: { text: string; language: Locale; copy: LearningMessages["quiz"] }) {
  const [reading, setReading] = useState(false);
  const [preparing, setPreparing] = useState(false);
  useEffect(() => () => { if (reading) stopSpeaking(); }, [reading]);
  function press() {
    if (reading) return stopSpeaking();
    stopMusic();
    stopSpeaking();
    setReading(true);
    setPreparing(true);
    readAloud(text, language, () => {
      setReading(false);
      setPreparing(false);
    }, () => setPreparing(false), setPreparing);
  }
  return (
    <button type="button" className="round-button"
      aria-label={reading ? copy.stopReading : copy.listen}
      aria-pressed={reading}
      data-preparing={preparing || undefined}
      aria-busy={preparing || undefined}
      onClick={press}><Icon name={reading ? "stop" : "sound"} /></button>
  );
}

export function QuestionCard({ position, total, prompt, options, language, clock, badge, tools, copy, children }: {
  position: number; total: number; prompt: string; options: string[]; language: Locale; clock?: Clock; badge?: ReactNode; tools?: ReactNode; copy: LearningMessages["quiz"]; children: ReactNode;
}) {
  const spoken = [prompt, ...options.map((option, index) => `${optionLetters[index]}. ${option}`)].join("\n");
  const level = !clock ? undefined : clock.left <= 5 ? "last" : clock.left <= clock.total / 2 ? "half" : "full";
  return (
    <div className="question-card" data-level={level}>
      {(clock || badge) && (
        <div className="question-clock" data-long={(clock && clock.total > 120) || undefined}>
          {clock ? <Ring value={clock.left} total={clock.total} text={clock.total > 120 ? countdown(clock.left) : Math.ceil(clock.left)} label={`${Math.ceil(clock.left)} ${copy.seconds}`} urgent={level === "last" && clock.left > 0} /> : badge}
        </div>
      )}
      <QuestionProgress position={position} total={total} />
      <div className="question-top"><p className="question-count">{fill(copy.question, { number: position + 1, total })}</p><div className="question-tools"><QuestionSpeaker key={`${language}-${spoken}`} text={spoken} language={language} copy={copy} />{tools}</div></div>
      <h3 className="question-prompt">{prompt}</h3>
      {children}
    </div>
  );
}

export function LanguageSwitch({ available, value, label, onChange }: { available: Locale[]; value: Locale; label: string; onChange: (locale: Locale) => void }) {
  if (available.length < 2) return null;
  return (
    <div className="language-switch" role="group" aria-label={label}>
      {available.map((locale) => (
        <button type="button" key={locale} lang={languages[locale].tag} aria-pressed={locale === value} onClick={() => onChange(locale)}>{languages[locale].label}</button>
      ))}
    </div>
  );
}

export function QuestionProgress({ position, total }: { position: number; total: number }) {
  return (
    <div className="quiz-progress" aria-hidden="true">
      {Array.from({ length: total }, (_, index) => <i key={index} data-done={index < position ? "yes" : index === position ? "now" : undefined} />)}
    </div>
  );
}

export function AnswerGrid({ options, picked, correct, disabled, copy, onPick }: {
  options: string[]; picked: number | null; correct?: number; disabled: boolean;
  copy: LearningMessages["quiz"]; onPick?: (option: number) => void;
}) {
  return (
    <ul className="answer-grid">
      {options.map((option, index) => {
        const state = correct === undefined ? picked === index ? "picked" : undefined
          : correct === index ? "correct" : picked === index ? "wrong" : "other";
        return (
          <li key={index}>
            <button type="button" className="answer" data-tone={optionTones[index]} data-state={state} aria-pressed={picked === index}
              disabled={disabled}
              onClick={() => onPick?.(index)}>
              <span className="answer-letter" aria-hidden={correct === index || undefined}>{correct === index ? "✓" : optionLetters[index]}</span>
              <span className="answer-text">{option}</span>
              {state === "correct" && <span className="answer-note">{copy.correctAnswer}</span>}
              {state === "wrong" && <span className="answer-note">{copy.yourAnswer}</span>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
