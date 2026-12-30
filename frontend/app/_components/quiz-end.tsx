"use client";

import type { CSSProperties } from "react";
import type { LearningMessages } from "../_i18n/learning-messages";
import type { Locale } from "../_i18n/messages";
import type { QuizPlayMessages } from "../_i18n/quiz-play-messages";
import { Icon } from "./icon";
import { Kamal } from "./kamal";
import { askedIn, type Asked, type Translations } from "./quiz-language";
import { AnswerGrid } from "./quiz-parts";
import { countdown } from "./quiz-rules";
import { fill } from "./resource";

type Facts = { right: number; wrong: number; missed: number; seconds: number; streak: number };

// The person's own numbers from the answers of a live quiz. Only questions they were still in for count as missed.
export function factsOf(questions: { correctOption: number; myOption: number | null; myMs: number | null }[], outAt: number | null): Facts {
  const mine = outAt === null ? questions : questions.slice(0, outAt + 1);
  let run = 0, streak = 0;
  for (const { myOption, correctOption } of mine) streak = Math.max(streak, run = myOption === correctOption ? run + 1 : 0);
  const right = mine.filter(({ myOption, correctOption }) => myOption === correctOption).length;
  const missed = mine.filter(({ myOption }) => myOption === null).length;
  return { right, missed, wrong: mine.length - right - missed, streak, seconds: Math.round(mine.reduce((sum, { myMs }) => sum + (myMs ?? 0), 0) / 1_000) };
}

export function EndFacts({ facts: { right, wrong, missed, seconds, streak }, text }: { facts: Facts; text: QuizPlayMessages["end"] }) {
  return (
    <dl className="end-facts">
      <div data-kind="right"><dt><Icon name="check" />{text.right}</dt><dd>{right}</dd></div>
      <div data-kind="wrong"><dt><Icon name="close" />{text.wrong}</dt><dd>{wrong}</dd></div>
      {missed > 0 && <div><dt><Icon name="minus" />{text.missed}</dt><dd>{missed}</dd></div>}
      <div><dt><Icon name="clock" />{text.time}</dt><dd>{countdown(seconds)}</dd></div>
      <div data-kind="streak"><dt><Icon name="flame" />{text.streak}</dt><dd>{streak}</dd></div>
    </dl>
  );
}

type Asking = Asked & { correctOption: number; explanation: string; right: number; answered: number; myOption: number | null; translations: Translations<Asked & { explanation: string }> };

// One question gets a second look: the one most people missed, with the reason for its answer.
export function HardestQuestion({ question, language, copy, text }: { question: Asking; language: Locale; copy: LearningMessages; text: QuizPlayMessages["end"] }) {
  const { prompt, options } = askedIn(question, language);
  const explanation = question.translations[language]?.explanation || question.explanation;
  return (
    <section className="hardest" aria-labelledby="hardest-heading">
      <h3 id="hardest-heading"><Icon name="rise" />{text.hardest}</h3>
      <p><strong>{prompt}</strong></p>
      <small>{fill(text.hardestNote, { right: question.right, answered: question.answered })}</small>
      <AnswerGrid options={options} picked={question.myOption} correct={question.correctOption} disabled copy={copy.quiz} />
      {explanation && <p className="explanation">{explanation}</p>}
    </section>
  );
}

// Everybody's right answers open one flower. It never closes again, whatever happens next.
export function SharedLotus({ right, goal, done, text }: { right: number; goal: number; done: boolean; text: QuizPlayMessages["play"] }) {
  const share = Math.min(1, right / goal);
  const percent = Math.floor(share * 100);
  return (
    <div className="shared-lotus" style={{ "--bloom": 0.12 + share * 0.86 } as CSSProperties}>
      <Kamal mood="calm" />
      <p role="status"><strong>{done ? share === 1 ? text.lotusDone : fill(text.lotusAlmost, { percent }) : text.lotus}</strong>{!done && <small>{fill(text.lotusShare, { percent })}</small>}</p>
    </div>
  );
}
