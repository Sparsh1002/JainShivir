"use client";

import type { AccountMessages } from "../_i18n/account-messages";
import type { LearningMessages } from "../_i18n/learning-messages";
import type { Locale } from "../_i18n/messages";
import { quizPlayMessages } from "../_i18n/quiz-play-messages";
import { Icon } from "./icon";
import { joinProblem, useLiveJoin } from "./live-join";
import { Unsaved } from "./trouble";
import { titleIn } from "./quiz-language";
import type { Quiz } from "./quiz-list";
import { momentText } from "./dates";
import { fill } from "./resource";

// Home shows a quiz only while it can be played. A live one comes first, because it will not wait.
// The server gives the code of an open quiz to everyone who may play it, so Join is one tap.
export function UpNext({ copy, learning, locale, quizzes, onOpen, onRoom }: {
  copy: AccountMessages; learning: LearningMessages; locale: Locale; quizzes: Quiz[] | null; onOpen: () => void; onRoom: (id: string) => void;
}) {
  const { working, error, join } = useLiveJoin(onRoom, onOpen);
  const open = quizzes?.filter((quiz) => {
    const now = Date.parse(quiz.serverNow);
    return quiz.mode === "live" ? quiz.joinCode
      : quiz.attempt !== "finished" && now >= Date.parse(quiz.opensAt) && (!quiz.closesAt || now < Date.parse(quiz.closesAt));
  }) ?? [];
  const quiz = open.find(({ mode }) => mode === "live") ?? open[0];
  if (!quiz) return null;
  const live = quiz.mode === "live";
  const code = quiz.joinCode;

  const about = (
    <>
      <span className="glass-icon"><Icon name="quiz" /></span>
      <span className="up-next-text">
        <small data-live={live || undefined}>{live ? copy.upNext.live : copy.upNext.open}</small>
        <strong>{titleIn(quiz, locale).title}</strong>
        {quiz.closesAt && <span>{fill(learning.quiz.closes, { time: momentText(quiz.closesAt, locale) })}</span>}
      </span>
    </>
  );

  return (
    <>
      <button type="button" className="up-next" data-tone={live ? "family" : "quizzes"} aria-busy={working || undefined} disabled={working} onClick={() => { if (code) void join(code); else onOpen(); }}>
        {about}
        <span className="up-next-go">{live ? copy.upNext.join : quiz.attempt === "started" ? copy.upNext.resume : copy.upNext.play}<Icon name="arrow" /></span>
      </button>
      {error && <p role="alert"><Unsaved only={learning.unavailable}>{joinProblem(error, learning, quizPlayMessages[locale])}</Unsaved></p>}
    </>
  );
}
