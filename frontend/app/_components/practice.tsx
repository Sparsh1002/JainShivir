"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { CompanionMessages } from "../_i18n/companion-messages";
import type { LearningMessages } from "../_i18n/learning-messages";
import { sessionFetch } from "../api-url";
import { CountUp, useConfetti } from "./celebrate";
import type { CompanionOverview } from "./companion-store";
import { buzz, play } from "./feedback";
import { Icon } from "./icon";
import { Kamal } from "./kamal";
import { Loading } from "./placeholders";
import { useBack, whyFailed, type Trouble } from "./net";
import { holdResult, saveWaiting, waitingResults } from "./practice-results";
import { AnswerGrid, QuestionProgress } from "./quiz-parts";
import { fill, send } from "./resource";
import { Sheet } from "./sheet";
import { CouldNotLoad } from "./trouble";

export type PracticeQuestion = { prompt: string; options: string[]; correctOption: number; explanation: string; noteId: string | null };
type PracticeSet = { mode: "ai" | "notes"; questions: PracticeQuestion[]; picks: number[]; position: number };
export type Topic = { id: string; title: string; source: { title: string; url: string }; welcome?: boolean };

function PracticeSheet({ topics, mode, copy, onStart, onClose }: {
  topics: Topic[]; mode: PracticeSet["mode"]; copy: CompanionMessages; onStart: (topic: string, count: number) => void; onClose: () => void;
}) {
  const [topic, setTopic] = useState("");
  const [own, setOwn] = useState("");
  const [count, setCount] = useState(5);
  const text = copy.practice;

  function start(event: FormEvent) {
    event.preventDefault();
    const typed = own.trim();
    onClose();
    onStart(typed || topic, count);
  }

  return (
    <Sheet title={text.heading} close={copy.close} onClose={onClose}>
      <form className="sheet-form" onSubmit={start}>
        <p>{text.intro}</p>
        <fieldset className="choice-chips">
          <legend>{text.topic}</legend>
          {[{ id: "", title: text.mixed }, ...topics].map(({ id, title }) => (
            <label key={id}><input type="radio" name="practice-topic" checked={!own.trim() && topic === id} onChange={() => { setTopic(id); setOwn(""); }} /><span>{title}</span></label>
          ))}
        </fieldset>
        <div className="form-field">
          <label htmlFor="practice-own">{text.own}</label>
          <input id="practice-own" enterKeyHint="go" autoComplete="off" maxLength={120} placeholder={text.ownHint} value={own} onChange={(event) => setOwn(event.target.value)} />
        </div>
        {mode === "notes" && (topic || own.trim()) && <p className="reply-note">{text.few}</p>}
        <fieldset className="choice-chips">
          <legend>{text.count}</legend>
          {[3, 5, 10].map((value) => (
            <label key={value}><input type="radio" name="practice-count" checked={count === value} onChange={() => setCount(value)} /><span>{value}</span></label>
          ))}
        </fieldset>
        <div className="sheet-actions"><button type="submit">{text.start}</button></div>
      </form>
    </Sheet>
  );
}

// Untimed, and only for the person taking it.
function PracticeCard({ practice, copy, quizCopy, saved, onChange, onExplain, onAgain, onScore }: {
  practice: PracticeSet; copy: CompanionMessages; quizCopy: LearningMessages["quiz"]; saved: ReactNode;
  onChange: (next: PracticeSet) => void; onExplain: (question: string) => void; onAgain: () => void; onScore: (answered: number, correct: number) => void;
}) {
  const { questions, picks, position } = practice;
  const [celebrate, setCelebrate] = useState(false);
  const text = copy.practice;
  const total = questions.length;
  const correct = picks.filter((pick, index) => pick === questions[index].correctOption).length;
  useConfetti(celebrate, correct === total);

  if (position >= total) {
    const share = correct / total;
    return (
      <section className="practice" data-tone="quizzes" aria-label={text.heading}>
        <div className="practice-end">
          <Kamal mood={share >= 0.5 ? "happy" : "calm"} />
          <p className="practice-score"><CountUp value={Math.round(share * 100)} />%</p>
          <p><strong>{fill(text.score, { correct, total })}</strong></p>
          <p>{share >= 0.8 ? text.great : share >= 0.5 ? text.good : text.keep}</p>
          {saved}
          <button type="button" onClick={onAgain}>{text.again}</button>
        </div>
      </section>
    );
  }

  const question = questions[position];
  const pick = picks[position] ?? null;
  function choose(option: number) {
    if (pick !== null) return;
    const right = option === question.correctOption;
    play(right ? "right" : "wrong");
    buzz(right ? 25 : [40, 60, 40]);
    onChange({ ...practice, picks: [...picks, option] });
  }
  function next() {
    const finished = position + 1 === total;
    onChange({ ...practice, position: position + 1 });
    if (!finished) return;
    if (correct / total >= 0.5) {
      setCelebrate(true);
      play("complete");
    }
    onScore(total, correct);
  }

  return (
    <section className="practice" data-tone="quizzes" aria-label={text.heading}>
      <QuestionProgress position={position} total={total} />
      <p className="question-count">{fill(quizCopy.question, { number: position + 1, total })}</p>
      <h3>{question.prompt}</h3>
      <AnswerGrid key={position} options={question.options} picked={pick} correct={pick === null ? undefined : question.correctOption} disabled={pick !== null}
        copy={quizCopy} onPick={choose} />
      {pick !== null && (
        <div className="practice-result" role="status">
          <p><strong>{pick === question.correctOption ? text.right : text.wrong}</strong> {question.explanation}</p>
          <div className="form-actions">
            <button type="button" onClick={next}>{position + 1 === total ? text.finish : text.next}</button>
            <button type="button" className="secondary" onClick={() => onExplain(question.prompt)}>{text.explain}</button>
          </div>
        </div>
      )}
      <p className="reply-note">{practice.mode === "ai" ? text.aiMade : text.noteMade}</p>
    </section>
  );
}

export type PracticeProps = {
  accountId: string; copy: CompanionMessages; quizCopy: LearningMessages["quiz"]; locale: string; data: CompanionOverview | null; onAsk: (question: string) => void; onFinished: () => void;
};

// The card in Quizzes, and the practice itself once a topic is chosen. "onOpen" hides the rest of the page meanwhile.
export function Practice({ accountId, copy, quizCopy, locale, data, open, onOpen, onAsk, onFinished }: PracticeProps & { open: boolean; onOpen: (open: boolean) => void }) {
  const [choosing, setChoosing] = useState(false);
  const [practice, setPractice] = useState<PracticeSet | null>(null);
  const [failed, setFailed] = useState<Trouble | null>(null);
  const last = useRef<[topic: string, count: number]>(["", 0]);
  const running = useRef<AbortController | null>(null);
  const text = copy.practice;
  const { keep } = quizCopy;
  const [waiting, setWaiting] = useState(() => waitingResults(accountId).length);
  const [saving, setSaving] = useState(false);
  const finished = useRef(onFinished);
  useEffect(() => { finished.current = onFinished; }, [onFinished]);
  useEffect(() => () => running.current?.abort(), []);

  const saveResults = useCallback(async () => {
    const before = waitingResults(accountId).length;
    if (!before) return;
    setSaving(true);
    const left = await saveWaiting(accountId, (result) => send("/companion/practice", result));
    setSaving(false);
    setWaiting(left);
    if (left < before) finished.current();
  }, [accountId]);
  // One that could not be saved earlier is sent when the page opens, and again when the internet is back.
  useEffect(() => {
    const timer = window.setTimeout(() => void saveResults());
    return () => window.clearTimeout(timer);
  }, [saveResults]);
  useBack(() => void saveResults());

  function score(answered: number, correct: number) {
    holdResult(accountId, { id: crypto.randomUUID(), answered, correct });
    setWaiting(waitingResults(accountId).length);
    void saveResults();
  }
  const unsaved = waiting > 0 && !saving && (
    <div className="inline-notice unsaved-result" role="alert"><p>{keep.unsaved}</p>
      <button type="button" className="secondary" onClick={() => void saveResults()}>{keep.again}</button></div>
  );

  async function start(topic: string, count: number) {
    const controller = new AbortController();
    running.current?.abort();
    running.current = controller;
    setPractice(null);
    setFailed(null);
    last.current = [topic, count];
    onOpen(true);
    let made: Pick<PracticeSet, "mode" | "questions"> | null = null;
    let trouble: Trouble = "broken";
    try {
      const response = await sessionFetch("/companion/quiz", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ locale, topic, count }), signal: controller.signal,
      }, 60_000);
      if (response.ok) made = await response.json();
      else trouble = await whyFailed(response.status);
    } catch (error) {
      if (!controller.signal.aborted) trouble = await whyFailed(error);
    }
    if (controller.signal.aborted) return;
    if (made?.questions.length) setPractice({ ...made, picks: [], position: 0 });
    else setFailed(trouble);
    onFinished();
  }

  function leave() {
    running.current?.abort();
    onOpen(false);
  }

  return (
    <>
      {!open && (
        <section className="practice-door" data-tone="shivir" aria-labelledby="practice-heading">
          <span className="feature-icon"><Icon name="leaf" /></span>
          <div><h3 id="practice-heading">{text.heading}</h3><p>{text.intro}</p></div>
          <button type="button" onClick={() => setChoosing(true)}>{text.start}<Icon name="arrow" /></button>
          {unsaved}
        </section>
      )}
      {open && (
        <section className="staff-registration section-plain practice-room">
          <button type="button" className="auth-link" onClick={leave}><Icon name="back" />{text.back}</button>
          {!practice && !failed && <Loading label={text.making} shape="practice" />}
          {failed && <CouldNotLoad trouble={failed} onRetry={() => void start(...last.current)}>{text.failed}</CouldNotLoad>}
          {practice && <PracticeCard practice={practice} copy={copy} quizCopy={quizCopy} onChange={setPractice} onScore={score}
            saved={unsaved || <p className="reply-note" role="status">{saving ? keep.saving : keep.saved}</p>}
            onExplain={(question) => onAsk(fill(text.explainPrompt, { question }))} onAgain={() => setChoosing(true)} />}
        </section>
      )}
      {choosing && <PracticeSheet topics={data?.topics ?? []} mode={data?.ai && data.remaining ? "ai" : "notes"} copy={copy}
        onStart={(topic, count) => void start(topic, count)} onClose={() => setChoosing(false)} />}
    </>
  );
}
