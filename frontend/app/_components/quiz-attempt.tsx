"use client";

import { useEffect, useRef, useState } from "react";
import type { LearningMessages } from "../_i18n/learning-messages";
import { connectionMessages } from "../_i18n/connection-messages";
import type { Locale } from "../_i18n/messages";
import type { QuizMessages } from "../_i18n/quiz-messages";
import { quizPlayMessages } from "../_i18n/quiz-play-messages";
import type { StandingMessages } from "../_i18n/standing-messages";
import { CountUp, useConfetti } from "./celebrate";
import { momentText } from "./dates";
import { useDevicePreferences } from "./device-preferences";
import { signal } from "./feedback";
import { Icon } from "./icon";
import { Kamal } from "./kamal";
import { netNow, useBack } from "./net";
import { askedIn, availableLanguages, chosenLanguage, titleIn, type Asked, type Translations } from "./quiz-language";
import { EndFacts, HardestQuestion } from "./quiz-end";
import { RuleList } from "./quiz-lobby";
import { AnswerGrid, LanguageSwitch, QuestionCard, useSecondsLeft } from "./quiz-parts";
import { hardest } from "./quiz-rules";
import type { Quiz } from "./quiz-list";
import { Loading } from "./placeholders";
import { fill, send, useResource } from "./resource";
import { useScreenOn } from "./samayik-timer";
import { track } from "./track";
import { CouldNotLoad } from "./trouble";

type Result = { score: number; correct: number; wrong: number; streak: number; seconds: number; best: number; passPercent: number | null };
type Feedback = { option: number | null; correctOption: number; explanation: string; explanations: Translations<string> };
type AttemptState = { total: number; position: number; serverNow: string; language: Locale } & (
  { finished: true; attemptsLeft: number; answersReady: boolean; result: Result | null } | {
    finished: false; endsAt: string; secondsPerQuestion: number; wholeQuiz: boolean;
    question: Asked & { id: string; translations: Translations<Asked> }; feedback: Feedback | null;
  });
type Review = {
  title: string; score: number; rank: number | null; players: number | null; language: Locale; passPercent: number | null;
  correct: number; wrong: number; seconds: number; streak: number;
  questions: (Practised & { myOption: number | null; right: number; answered: number })[];
};
type Practised = Asked & { correctOption: number; explanation: string; translations: Translations<Asked & { explanation: string }> };
type Copies = { copy: LearningMessages; extra: QuizMessages; standing: StandingMessages; locale: Locale };
export type Titled = Pick<Quiz, "id" | "title" | "translations">;

function PassBadge({ correct, total, passPercent, text }: { correct: number; total: number; passPercent: number | null; text: StandingMessages["mine"] }) {
  if (passPercent === null || !total) return null;
  const passed = correct * 100 >= passPercent * total;
  return <span className="card-badge" data-good={passed || undefined}>{passed && <Icon name="check" />}{passed ? text.passBadge : text.failBadge}</span>;
}

type PlayProps = Copies & { quiz: Quiz; straight?: boolean; onExit: () => void; onMine: () => void; onReview: (practise: boolean) => void };

// The clock starts only after the person has read the rules and pressed start. "straight" is for someone who waited in the lobby and read them there.
export function Attempt({ quiz, copy, extra, standing, locale, straight, onExit, onMine, onReview }: PlayProps) {
  const [playing, setPlaying] = useState(straight || quiz.attempt === "started");
  const text = standing.ready;
  const player = extra.player;
  if (playing) return <Play quiz={quiz} copy={copy} extra={extra} standing={standing} locale={locale} onExit={onExit} onMine={onMine} onReview={onReview} />;
  return (
    <section className="staff-registration live-room" aria-labelledby="ready-heading">
      <header className="live-top"><h2 id="ready-heading">{titleIn(quiz, locale).title}</h2></header>
      <div className="live-lobby ready-card"><Kamal mood="happy" /><h3>{text.heading}</h3>
        <RuleList facts={{ ...quiz, secondsPerQuestion: quiz.longestSeconds }} text={quizPlayMessages[locale].rules} />
        <ul className="card-facts">
          {quiz.passPercent !== null && <li><Icon name="check" />{fill(text.pass, { percent: quiz.passPercent })}</li>}
          {quiz.revealAnswers !== "closed" && <li><Icon name="info" />{quiz.revealAnswers === "each" ? player.eachAnswer : player.afterLast}</li>}
          <li><Icon name="clock" />{quiz.maxAttempts > 1 ? fill(player.attempts, { count: quiz.maxAttempts }) : text.once}</li>
        </ul>
        <button type="button" className="gold" onClick={() => { setPlaying(true); window.scrollTo(0, 0); }}>{text.start}<Icon name="arrow" /></button>
      </div>
      <div className="form-actions"><button type="button" className="secondary" onClick={onExit}>{copy.back}</button></div>
    </section>
  );
}

function Play({ quiz, copy, extra, standing, locale, onExit, onMine, onReview }: PlayProps) {
  const [state, setState] = useState<AttemptState | null>(null);
  const [problem, setProblem] = useState<"closed" | "early" | "late" | "unavailable" | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  // An answer the server has not confirmed. It is sent again, and the server keeps only the first one it gets.
  const unsent = useRef<{ question: string; option: number } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [working, setWorking] = useState(false);
  const sending = useRef(false);
  const [wanted, setWanted] = useState(locale);
  // Another attempt is asked for only once. Every later load just returns to it.
  const again = useRef(quiz.attempt === "finished");
  const playing = useRef(false);
  const { awake } = useDevicePreferences();
  const player = extra.player;
  const words = quizPlayMessages[locale];
  const running = state && !state.finished ? state : null;
  const result = state?.finished ? state.result : null;
  const feedback = running?.feedback ?? null;
  const left = useSecondsLeft(feedback ? null : running?.endsAt ?? null, state?.serverNow ?? "");
  useScreenOn(awake && running !== null);

  function receive({ ok, status, data }: { ok: boolean; status: number; data: AttemptState | { error: string } | null }) {
    if (ok && data && "position" in data) {
      setPicked(null);
      unsent.current = null;
      again.current = false;
      if (data.finished ? playing.current : !playing.current && data.position === 0) track(data.finished ? "quiz_finished" : "quiz_started");
      playing.current = !data.finished;
      setState(data);
      setProblem(null);
      if (!data.finished && data.feedback) signal(data.feedback.option === data.feedback.correctOption);
    } else setProblem(status !== 409 ? "unavailable" : data && "error" in data && (data.error === "early" || data.error === "late") ? data.error : "closed");
  }
  // The choice stays marked until the server has it. If the time ran out meanwhile, the server's clock decides, as for everyone.
  async function sendAnswer({ question, option }: { question: string; option: number }) {
    if (sending.current) return;
    sending.current = true;
    const answer = await send<AttemptState>(`/quizzes/${quiz.id}/answer`, { questionId: question, option });
    sending.current = false;
    receive(answer);
  }
  function tryAgain() {
    if (unsent.current && running && !running.feedback && running.question.id === unsent.current.question) void sendAnswer(unsent.current);
    else setAttempt((value) => value + 1);
  }
  useBack(tryAgain, problem === "unavailable");
  // A connection that is only slow never "returns", and the clock is running, so it is tried again soon.
  const latest = useRef(tryAgain);
  useEffect(() => { latest.current = tryAgain; });
  useEffect(() => {
    if (problem !== "unavailable") return;
    const timer = window.setInterval(() => { if (netNow() === "online") latest.current(); }, 4_000);
    return () => window.clearInterval(timer);
  }, [problem]);

  useEffect(() => {
    let current = true;
    void send<AttemptState>(`/quizzes/${quiz.id}/start${again.current ? "?again=true" : ""}`).then((answer) => { if (current) receive(answer); });
    return () => { current = false; };
  }, [quiz.id, attempt]);

  // The server allows a short grace period, then moves on by itself.
  useEffect(() => {
    if (!running || running.feedback) return;
    const delay = Math.max(0, Date.parse(running.endsAt) - Date.parse(running.serverNow)) + 1_800;
    const timer = window.setTimeout(() => setAttempt((value) => value + 1), delay);
    return () => window.clearTimeout(timer);
  }, [running]);

  useConfetti(Boolean(state?.finished), true);

  function playAgain() {
    again.current = true;
    setState(null);
    setAttempt((value) => value + 1);
  }

  async function goOn() {
    if (!running || working) return;
    setWorking(true);
    receive(await send<AttemptState>(`/quizzes/${quiz.id}/next`, { questionId: running.question.id }));
    setWorking(false);
  }

  async function answer(option: number) {
    if (!running || running.feedback || picked !== null) return;
    setPicked(option);
    unsent.current = { question: running.question.id, option };
    await sendAnswer(unsent.current);
  }

  const available = running ? availableLanguages(running.language, running.question.translations) : [];
  const language = running ? chosenLanguage(wanted, running.language, available) : wanted;
  const asked = running && askedIn(running.question, language);
  const explanation = feedback && (feedback.explanations[language] || feedback.explanation);
  return (
    <section className="staff-registration live-room" aria-labelledby="attempt-heading">
      <header className="live-top"><h2 id="attempt-heading">{titleIn(quiz, wanted).title}</h2></header>
      {problem && problem !== "unavailable" && <p role="alert">{words.join[problem]}</p>}
      {problem === "unavailable" && <div className="attempt-lost"><CouldNotLoad small sent onRetry={tryAgain}>{copy.unavailable}</CouldNotLoad>{running && <p>{connectionMessages[locale].exam}</p>}</div>}
      {!state && !problem && <Loading label={copy.loading} shape="question" />}
      {running && asked && (!problem || problem === "unavailable") && (
        <div className="live-stage">
          <QuestionCard position={running.position} total={running.total} prompt={asked.prompt} options={asked.options} language={language} copy={copy.quiz}
            clock={feedback ? undefined : { left, total: running.secondsPerQuestion }} badge={<Kamal mood={feedback?.option === feedback?.correctOption ? "happy" : "calm"} />}
            tools={<>{quiz.finalDouble && running.position + 1 === running.total && <span className="double-badge"><Icon name="trophy" />{words.play.double}</span>}
              <LanguageSwitch available={available} value={language} label={extra.language} onChange={setWanted} /></>}>
            <AnswerGrid key={running.question.id} options={asked.options} picked={feedback ? feedback.option : picked} correct={feedback?.correctOption}
              disabled={feedback !== null || picked !== null || left <= 0}
              copy={copy.quiz} onPick={(option) => void answer(option)} />
            {!feedback && left <= 0 && <p role="status">{copy.quiz.timeUp}</p>}
            {feedback && (
              <div className="answer-feedback" role="status">
                <p className="live-verdict" data-right={feedback.option === feedback.correctOption || undefined}>{feedback.option === null ? copy.room.missed : feedback.option === feedback.correctOption ? copy.room.right : copy.room.wrong}</p>
                {explanation && <p className="explanation">{explanation}</p>}
              </div>
            )}
          </QuestionCard>
          {!feedback && running.wholeQuiz && picked === null && left > 0 && <div className="form-actions"><button type="button" className="secondary" disabled={working} onClick={() => void goOn()}>{words.play.skip}<Icon name="arrow" /></button></div>}
          {feedback && <div className="form-actions"><button type="button" disabled={working} onClick={() => void goOn()}>{running.position + 1 < running.total ? copy.room.next : copy.room.finish}<Icon name="arrow" /></button></div>}
        </div>
      )}
      {state?.finished && (
        <div className="live-lobby"><Kamal mood="happy" /><h3>{copy.quiz.done}</h3>
          {result && (
            <>
              <p className="live-code"><CountUp value={result.score} /></p><p>{standing.mine.yourScore}</p>
              <p className="result-line"><strong>{fill(standing.mine.correct, { correct: result.correct, total: state.total })}</strong>
                <PassBadge correct={result.correct} total={state.total} passPercent={result.passPercent} text={standing.mine} /></p>
              <EndFacts facts={{ ...result, right: result.correct, missed: state.total - result.correct - result.wrong }} text={words.end} />
            </>
          )}
          {result && result.best > result.score && <p><strong>{fill(player.best, { score: result.best })}</strong></p>}
          {state.attemptsLeft > 0 && <p>{fill(player.left, { count: state.attemptsLeft })}</p>}
          {!state.answersReady && <p role="status">{quiz.revealAnswers === "finished" && state.attemptsLeft > 0 ? player.afterLast : quiz.closesAt ? fill(words.end.opens, { time: momentText(quiz.closesAt, locale) }) : words.end.opensSoon}</p>}
          {state.answersReady && quiz.leaderboard !== "off" && <p role="status">{player.rankLater}</p>}
        </div>
      )}
      <div className="form-actions">
        {state?.finished && state.attemptsLeft > 0 && <button type="button" className="gold" onClick={playAgain}><Icon name="turn" />{player.again}</button>}
        {state?.finished && state.answersReady && result && result.correct < state.total && <button type="button" className={state.attemptsLeft > 0 ? "secondary" : "gold"} onClick={() => onReview(true)}><Icon name="turn" />{fill(words.end.practise, { count: state.total - result.correct })}</button>}
        {state?.finished && state.answersReady && <button type="button" className="secondary" onClick={() => onReview(false)}>{standing.mine.answers}<Icon name="arrow" /></button>}
        {state?.finished && !state.answersReady && <button type="button" className={state.attemptsLeft > 0 ? "secondary" : undefined} onClick={onMine}>{standing.tabs.mine}<Icon name="arrow" /></button>}
        <button type="button" className="secondary" onClick={onExit}>{copy.back}</button>
      </div>
    </section>
  );
}

// The same questions again without a clock. Nothing is sent or saved.
export function Replay({ title, questions, language, copy, extra, onBack }: {
  title: string; questions: Practised[]; language: Locale; copy: LearningMessages; extra: QuizMessages; onBack: () => void;
}) {
  const [position, setPosition] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [right, setRight] = useState(0);
  const question = questions[position];
  const asked = question && askedIn(question, language);
  const explanation = question && (question.translations[language]?.explanation || question.explanation);
  function choose(option: number) {
    const correct = option === question.correctOption;
    setPicked(option);
    signal(correct);
    if (correct) setRight(right + 1);
  }
  return (
    <section className="staff-registration live-room" aria-labelledby="replay-heading">
      <header className="live-top"><h2 id="replay-heading">{title}</h2><p>{extra.player.practiseNote}</p></header>
      {asked ? (
        <div className="live-stage">
          <QuestionCard position={position} total={questions.length} prompt={asked.prompt} options={asked.options} language={language} copy={copy.quiz} badge={<Kamal mood={picked === question.correctOption ? "happy" : "calm"} />}>
            <AnswerGrid key={position} options={asked.options} picked={picked} correct={picked === null ? undefined : question.correctOption} disabled={picked !== null} copy={copy.quiz} onPick={choose} />
            {picked !== null && explanation && <p className="explanation" role="status">{explanation}</p>}
          </QuestionCard>
        </div>
      ) : (
        <div className="live-lobby"><Kamal mood="happy" /><h3>{copy.quiz.done}</h3><p role="status">{fill(extra.player.practised, { correct: right, total: questions.length })}</p></div>
      )}
      <div className="form-actions">
        {asked && picked !== null && <button type="button" onClick={() => { setPosition(position + 1); setPicked(null); }}>{position + 1 < questions.length ? copy.room.next : copy.room.finish}<Icon name="arrow" /></button>}
        <button type="button" className="secondary" onClick={onBack}>{copy.back}</button>
      </div>
    </section>
  );
}

export function ReviewScreen({ quiz, copy, extra, standing, locale, practise = false, onExit }: Copies & { quiz: Titled; practise?: boolean; onExit: () => void }) {
  const { data, failed, trouble, reload } = useResource<Review>(`/quizzes/${quiz.id}/review`);
  const [wanted, setWanted] = useState(locale);
  const available = data ? (["en", "hi", "hinglish"] as const).filter((value) => value === data.language || data.questions.some(({ translations }) => translations[value])) : [];
  const language = data ? chosenLanguage(wanted, data.language, available) : wanted;
  const correct = data?.questions.filter(({ myOption, correctOption }) => myOption === correctOption).length ?? 0;
  const [practising, setPractising] = useState(practise);
  const missed = data?.questions.filter(({ myOption, correctOption }) => myOption !== correctOption) ?? [];
  const words = quizPlayMessages[locale];
  const hard = data ? hardest(data.questions) : null;
  if (data && practising) return <Replay title={titleIn(quiz, wanted).title} questions={missed.length ? missed : data.questions} language={language} copy={copy} extra={extra} onBack={() => setPractising(false)} />;
  return (
    <section className="staff-registration live-room" aria-labelledby="review-heading">
      <header className="live-top"><h2 id="review-heading">{titleIn(quiz, wanted).title}</h2>
        <LanguageSwitch available={available} value={language} label={extra.language} onChange={setWanted} /></header>
      {!data && (failed ? <CouldNotLoad trouble={trouble} onRetry={reload}>{copy.failed}</CouldNotLoad> : <Loading label={copy.loading} shape="review" />)}
      {data && (
        <>
          <div className="live-lobby">
            <Kamal mood="happy" />
            <p className="live-code"><CountUp value={data.score} /></p>
            <p>{copy.quiz.score}{data.rank !== null ? `. ${fill(copy.quiz.rank, { rank: data.rank, players: data.players ?? 0 })}` : data.players === null && `. ${extra.player.rankLater}`}</p>
            <p className="result-line"><strong>{fill(standing.mine.correct, { correct, total: data.questions.length })}</strong>
              <PassBadge correct={correct} total={data.questions.length} passPercent={data.passPercent} text={standing.mine} /></p>
            <EndFacts facts={{ ...data, right: data.correct, missed: data.questions.length - data.correct - data.wrong }} text={words.end} />
            <button type="button" className={missed.length ? "gold" : "secondary"} onClick={() => { setPractising(true); window.scrollTo(0, 0); }}><Icon name="turn" />{missed.length ? fill(words.end.practise, { count: missed.length }) : extra.player.practise}</button>
          </div>
          {hard !== null && data.players !== null && <HardestQuestion question={data.questions[hard]} language={language} copy={copy} text={words.end} />}
          <ol className="review-list">
            {data.questions.map((question, index) => {
              const { prompt, options } = askedIn(question, language);
              const explanation = question.translations[language]?.explanation || question.explanation;
              return (
                <li key={index}>
                  <h3>{index + 1}. {prompt}</h3>
                  <AnswerGrid options={options} picked={question.myOption} correct={question.correctOption} disabled copy={copy.quiz} />
                  {question.myOption === null && <p>{copy.quiz.noAnswer}</p>}
                  {explanation && <p className="explanation">{explanation}</p>}
                </li>
              );
            })}
          </ol>
        </>
      )}
      <div className="form-actions">
        <button type="button" className="secondary" onClick={onExit}>{copy.back}</button>
      </div>
    </section>
  );
}
