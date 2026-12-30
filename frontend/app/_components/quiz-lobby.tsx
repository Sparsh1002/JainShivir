"use client";

import { useEffect, useRef, useState } from "react";
import type { LearningMessages } from "../_i18n/learning-messages";
import type { Locale } from "../_i18n/messages";
import { quizPlayMessages, type QuizPlayMessages } from "../_i18n/quiz-play-messages";
import { Avatar } from "./avatar";
import { momentText } from "./dates";
import { useDevicePreferences } from "./device-preferences";
import { signal } from "./feedback";
import { Icon, type IconName } from "./icon";
import { useLiveJoin } from "./live-join";
import { Loading } from "./placeholders";
import { titleIn, type Translations } from "./quiz-language";
import type { Quiz } from "./quiz-list";
import { AnswerGrid, useSecondsLeft } from "./quiz-parts";
import { countdown, type Rules } from "./quiz-rules";
import { fill, useResource } from "./resource";
import { useScreenOn } from "./samayik-timer";
import { CouldNotLoad } from "./trouble";

type RuleFacts = Pick<Rules, "mode" | "secondsPerQuestion" | "elimination" | "roundQuestions" | "pointsMode" | "wrongPoints" | "finalDouble"> & {
  questionCount: number; totalSeconds?: number | null; mixedSeconds?: boolean; together?: boolean;
};

// The rules at a glance: one small icon and a few words for each.
export function RuleList({ facts, text }: { facts: RuleFacts; text: QuizPlayMessages["rules"] }) {
  const rules: [IconName, string][] = [
    ["quiz", fill(text.questions, { count: facts.questionCount })],
    ["clock", facts.totalSeconds ? fill(text.whole, { minutes: Math.round(facts.totalSeconds / 60) }) : fill(facts.mixedSeconds ? text.upTo : text.seconds, { seconds: facts.secondsPerQuestion })],
    ["bolt", facts.pointsMode === "speed" ? text.speed : text.equal],
    ...(facts.mode === "live" ? [["people", facts.elimination === "off" ? text.stay : fill(text[facts.elimination], { count: facts.roundQuestions })] as [IconName, string]] : []),
    ...(facts.wrongPoints > 0 ? [["minus", fill(text.minus, { points: facts.wrongPoints })] as [IconName, string]] : []),
    ...(facts.finalDouble ? [["trophy", text.double] as [IconName, string]] : []),
    ...(facts.together ? [["sadhana", text.together] as [IconName, string]] : []),
  ];
  return <ul className="rule-chips" aria-label={text.label}>{rules.map(([icon, label]) => <li key={label}><Icon name={icon} />{label}</li>)}</ul>;
}

// The strip at the top: the exact time left by the server's clock, and who is here. It takes little space on a phone.
export function LobbyTop({ startsAt, serverNow, count, faces, live, text }: {
  startsAt: string | null; serverNow: string; count: number; faces: string[]; live: boolean; text: QuizPlayMessages["lobby"];
}) {
  const left = useSecondsLeft(startsAt, serverNow);
  return (
    <div className="lobby-top">
      <p className="lobby-clock"><small>{left > 0 ? text.starts : text.now}</small>
        <strong role="timer" aria-live="off">{countdown(left)}</strong></p>
      <p className="lobby-people">
        {faces.length > 0 && <span aria-hidden="true">{faces.map((avatar, index) => <Avatar key={index} name="?" face={{ photo: null, avatar }} />)}</span>}
        <b>{count ? fill(live ? text.count : text.signed, { count }) : text.nobody}</b>
      </p>
    </div>
  );
}

type WarmUpQuestion = { prompt: Record<Locale, string>; options: Record<Locale, string[]>; correctOption: number; explanation: Record<Locale, string> };

// Something small to do while waiting. The answers stay on the phone and earn nothing.
export function WarmUp({ quizId, locale, copy }: { quizId: string; locale: Locale; copy: LearningMessages }) {
  const { data } = useResource<{ questions: WarmUpQuestion[] }>(`/quizzes/${quizId}/warm-up`);
  const text = quizPlayMessages[locale].warmUp;
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  if (!data?.questions.length) return null;
  const question = data.questions[at];
  if (!question) return <p className="warm-up warm-done" role="status"><Icon name="spark" />{text.done}</p>;
  return (
    <section className="warm-up" aria-labelledby="warm-up-heading">
      <h3 id="warm-up-heading"><Icon name="spark" />{text.heading}</h3>
      <p>{question.prompt[locale]}</p>
      <AnswerGrid key={at} options={question.options[locale]} picked={picked} correct={picked === null ? undefined : question.correctOption} disabled={picked !== null} copy={copy.quiz}
        onPick={(option) => { setPicked(option); signal(option === question.correctOption); }} />
      {picked === null ? <small>{text.note}</small> : (
        <div role="status"><p>{question.explanation[locale]}</p>
          <button type="button" className="secondary" onClick={() => { setAt(at + 1); setPicked(null); }}>{text.next}</button></div>
      )}
    </section>
  );
}

type Waiting = {
  id: string; mode: "scheduled" | "live"; title: string; language: Locale; translations: Translations<{ title: string; description: string }>;
  opensAt: string; closesAt: string | null; serverNow: string; count: number; joinCode: string | null; registered: boolean; faces: string[];
};

// Waiting for a quiz that has not started. A timed quiz begins here by itself. A live quiz moves into its room as soon as that opens.
export function WaitingLobby({ quizId, quiz, copy, locale, onStart, onRoom, onLeave }: {
  quizId: string; quiz: Quiz | undefined; copy: LearningMessages; locale: Locale; onStart: (quiz: Quiz, waited: boolean) => void; onRoom: (id: string) => void; onLeave: () => void;
}) {
  const { data, failed, trouble, reload } = useResource<Waiting>(`/quizzes/${quizId}/lobby`);
  const text = quizPlayMessages[locale];
  const live = data?.mode === "live";
  const { working, error, join } = useLiveJoin(onRoom, () => {});
  const { awake } = useDevicePreferences();
  useScreenOn(awake && Boolean(data));
  // Others keep arriving, and the host can move the start.
  const latest = useRef(reload);
  useEffect(() => { latest.current = reload; });
  useEffect(() => {
    const timer = window.setInterval(() => latest.current(), 10_000);
    return () => window.clearInterval(timer);
  }, []);

  const code = live ? data.joinCode : null;
  const entered = useRef<string | null>(null);
  useEffect(() => {
    if (!code || entered.current === code) return;
    entered.current = code;
    void join(code);
    // Tried once for each code. After that, the button is there.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  const left = useSecondsLeft(data?.opensAt ?? null, data?.serverNow ?? "");
  const open = Boolean(data) && left <= 0;
  const begun = useRef(false);
  const waited = useRef(false);
  useEffect(() => {
    if (data && !open) waited.current = true;
    // Only for someone who is looking. A phone in a pocket would lose its time.
    if (!open || live || !quiz || begun.current || (waited.current && document.hidden)) return;
    begun.current = true;
    onStart(quiz, waited.current);
  }, [data, open, live, quiz, onStart]);

  if (!data) {
    return (
      <section className="staff-registration live-room">
        {failed ? <CouldNotLoad trouble={trouble} onRetry={reload}>{copy.failed}</CouldNotLoad> : <Loading label={copy.loading} shape="lobby" />}
        <button type="button" className="secondary" onClick={onLeave}>{text.join.leave}</button>
      </section>
    );
  }
  return (
    <section className="staff-registration live-room" aria-labelledby="lobby-heading">
      <header className="live-top"><h2 id="lobby-heading">{titleIn(data, locale).title}</h2></header>
      <LobbyTop startsAt={data.opensAt} serverNow={data.serverNow} count={data.count} faces={data.faces} live={false} text={text.lobby} />
      <p className="lobby-note">{momentText(data.opensAt, locale)}. {open && live ? text.lobby.waiting : text.lobby.itself}</p>
      {quiz && <RuleList facts={{ ...quiz, secondsPerQuestion: quiz.longestSeconds }} text={text.rules} />}
      <WarmUp quizId={quizId} locale={locale} copy={copy} />
      {error && error !== "unavailable" && <p role="alert">{text.join.problems[error]}</p>}
      <div className="form-actions">
        {open && !live && quiz && <button type="button" className="gold" onClick={() => onStart(quiz, true)}>{text.lobby.start}<Icon name="arrow" /></button>}
        {code && <button type="button" className="gold" aria-busy={working} disabled={working} onClick={() => void join(code)}>{text.join.enter}<Icon name="arrow" /></button>}
        <button type="button" className="secondary" onClick={onLeave}>{text.join.leave}</button>
      </div>
    </section>
  );
}
