"use client";

import type { LearningMessages } from "../_i18n/learning-messages";
import type { LiveMessages } from "../_i18n/live-messages";
import type { Locale } from "../_i18n/messages";
import type { QuizPlayMessages } from "../_i18n/quiz-play-messages";
import { Icon } from "./icon";
import { EndFacts, factsOf, HardestQuestion } from "./quiz-end";
import { askedIn, availableLanguages, chosenLanguage, type Asked, type Translations } from "./quiz-language";
import { AnswerGrid } from "./quiz-parts";
import { hardest as hardestOf } from "./quiz-rules";
import { Loading } from "./placeholders";
import { CouldNotLoad } from "./trouble";
import { fill, useResource } from "./resource";

export type RecapQuestion = Asked & {
  correctOption: number; explanation: string; right: number; answered: number; myOption: number | null; myMs: number | null; out: number;
  translations: Translations<Asked & { explanation: string }>;
};

// Every question again after the quiz: the right answer, the person's own answer, and how the group did.
export function LiveRecap({ sessionId, me, wanted, written, copy, text, words, onPractise }: {
  sessionId: string; me: { outAt: number | null } | null; wanted: Locale; written: Locale; copy: LearningMessages; text: LiveMessages["recap"]; words: QuizPlayMessages;
  onPractise: (missed: RecapQuestion[], language: Locale) => void;
}) {
  const { data, failed, trouble, reload } = useResource<{ questions: RecapQuestion[] }>(`/live/${sessionId}/recap`);
  if (!data) {
    return failed
      ? <CouldNotLoad trouble={trouble} onRetry={reload} small>{copy.failed}</CouldNotLoad>
      : <Loading label={copy.loading} shape="recap" />;
  }
  const hardest = hardestOf(data.questions);
  const playing = me !== null;
  const languageOf = (question: RecapQuestion) => chosenLanguage(wanted, written, availableLanguages(written, question.translations));
  const missed = data.questions.filter(({ myOption, correctOption }) => myOption !== correctOption);
  return (
    <section className="live-recap" aria-labelledby="recap-heading">
      {me && <EndFacts facts={factsOf(data.questions, me.outAt)} text={words.end} />}
      {me && (missed.length
        ? <button type="button" className="gold" onClick={() => onPractise(missed, languageOf(missed[0]))}><Icon name="turn" />{fill(words.end.practise, { count: missed.length })}</button>
        : <p className="success-message">{words.end.allRight}</p>)}
      {hardest !== null && <HardestQuestion question={data.questions[hardest]} language={languageOf(data.questions[hardest])} copy={copy} text={words.end} />}
      <h3 id="recap-heading">{text.heading}</h3>
      <ol className="recap-list">
        {data.questions.map((question, index) => {
          const language = languageOf(question);
          const { prompt, options } = askedIn(question, language);
          const explanation = question.translations[language]?.explanation || question.explanation;
          const right = question.myOption === question.correctOption;
          return (
            <li key={index}>
              <details>
                <summary>
                  {playing && <span className="recap-mark" data-right={right || undefined}><Icon name={right ? "check" : "close"} />
                    <span className="sr-only">{right ? copy.room.right : question.myOption === null ? copy.quiz.noAnswer : copy.room.wrong}</span></span>}
                  <span className="recap-text"><strong>{index + 1}. {prompt}</strong>
                    <small>{question.answered ? fill(text.right, { right: question.right, answered: question.answered }) : text.nobody}{question.out > 0 && `. ${fill(words.play.outNow, { count: question.out })}`}</small>
                    {index === hardest && <small className="rank-note" data-kind="down">{text.hardest}</small>}</span>
                </summary>
                <AnswerGrid options={options} picked={question.myOption} correct={question.correctOption} disabled copy={copy.quiz} />
                {explanation && <p className="explanation">{explanation}</p>}
              </details>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
