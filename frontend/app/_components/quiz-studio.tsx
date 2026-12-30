"use client";

import { useState } from "react";
import type { LearningMessages } from "../_i18n/learning-messages";
import type { Locale } from "../_i18n/messages";
import type { QuizMessages } from "../_i18n/quiz-messages";
import { quizPlayMessages } from "../_i18n/quiz-play-messages";
import { Icon } from "./icon";
import { Loading } from "./placeholders";
import { QuizBuilder, type Draft } from "./quiz-builder";
import { blankQuestion, unpackQuestion } from "./quiz-draft";
import { PeriodExport, QuizReport } from "./quiz-report";
import { fitting, presetRules, rulesOf, type Mode } from "./quiz-rules";
import { momentText } from "./dates";
import { fill, send, useResource } from "./resource";
import { CouldNotLoad, Unsaved } from "./trouble";

type Status = "draft" | "published" | "cancelled";
type Row = {
  id: string; mode: Mode; title: string; status: Status; opensAt: string; closesAt: string | null; questionCount: number;
  sessionId: string | null; registeredCount: number; liveFinished: boolean; hosting: boolean | null; started: boolean; closed: boolean; joinCode: string | null; mayEdit: boolean;
};
type Manageable = { modes: Mode[]; quizzes: Row[] };
type Problem = "notReady" | "unavailable";

// Starts on the next full hour and stays open for a day.
function nextTimes() {
  const start = Math.ceil(Date.now() / 3_600_000) * 3_600_000;
  return { opensAt: new Date(start).toISOString(), closesAt: new Date(start + 86_400_000).toISOString() };
}

export function QuizStudio({ copy, extra, locale, active, onRoom, onChanged }: {
  copy: LearningMessages; extra: QuizMessages; locale: Locale; active: boolean; onRoom: (id: string) => void; onChanged: () => void;
}) {
  const { data, failed, trouble, reload } = useResource<Manageable>("/quiz-admin", active);
  const [editing, setEditing] = useState<{ draft: Draft; key: number } | null>(null);
  const [results, setResults] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const text = copy.studio;
  const make = quizPlayMessages[locale].make;
  const [copied, setCopied] = useState<string | null>(null);
  const show = (draft: Draft) => setEditing((current) => ({ draft, key: (current?.key ?? 0) + 1 }));

  async function run(action: () => Promise<{ ok: boolean; status: number }>) {
    setWorking(true);
    setProblem(null);
    const { ok, status } = await action();
    if (!ok) setProblem(status === 409 ? "notReady" : "unavailable");
    setWorking(false);
    reload();
    onChanged();
  }

  const open = (id: string, asCopy = false) => run(async () => {
    const result = await send<Draft>(`/quiz-admin/${id}`, undefined, "GET");
    if (result.data && result.ok) {
      const { title, description, language, translations, audience, opensAt, closesAt, revision, questions } = result.data;
      const draft: Draft = {
        title, description, language, translations, audience: audience === "everyone" ? "everyone" : "code", opensAt, closesAt, ...fitting(rulesOf(result.data)), questions: questions.map(unpackQuestion),
      };
      show(asCopy ? { ...draft, ...nextTimes(), title: fill(extra.results.copyTitle, { title }).slice(0, 120) } : { ...draft, id, revision });
    }
    return result;
  });
  const host = (id: string, takeOver: boolean) => run(async () => {
    const result = await send<{ id: string }>("/live", { quizId: id, takeOver });
    if (result.ok && result.data) onRoom(result.data.id);
    return result;
  });
  const setStatus = (id: string, action: string) => run(() => send(`/quiz-admin/${id}/status`, { action }));

  return (
    <section className="staff-registration" aria-labelledby="studio-heading">
      <div className="staff-header">
        <div className="staff-title"><h2 id="studio-heading">{text.heading}</h2><p>{text.intro}</p></div>
        {data && data.modes.length > 0 && !editing && !results && (
          <button type="button" onClick={() => show({
            title: "", description: "", language: locale, translations: {}, audience: "code", ...nextTimes(), ...presetRules("race", data.modes[0]), questions: [blankQuestion()],
          })}><Icon name="plus" />{text.create}</button>
        )}
      </div>
      {!data && !failed && <Loading label={copy.loading} shape="studio" />}
      {failed && !data && <CouldNotLoad trouble={trouble} onRetry={reload}>{copy.failed}</CouldNotLoad>}
      {problem && <p role="alert">{problem === "unavailable" ? <Unsaved>{copy.unavailable}</Unsaved> : text[problem]}</p>}
      {data && (editing ? <QuizBuilder key={editing.key} initial={editing.draft} known={data.quizzes.map(({ id }) => id)} modes={data.modes} copy={copy} extra={extra} locale={locale} onClose={() => { setEditing(null); reload(); onChanged(); }} />
        : results ? <QuizReport id={results} copy={copy} extra={extra} locale={locale} onClose={() => setResults(null)} />
          : data.quizzes.length === 0 ? <p>{text.none}</p> : (
            <><ul className="staff-list">
              {data.quizzes.map((quiz) => (
                <li key={quiz.id}>
                  <span className="feature-icon" data-tone={quiz.mode === "live" ? "family" : "quizzes"}><Icon name={quiz.mode === "live" ? "live" : "calendar"} /></span>
                  <div>
                    <p>{quiz.title} <span className="card-badge" data-good={quiz.status === "published" || undefined}>{text.status[quiz.status]}</span></p>
                    <small>{copy.quiz[quiz.mode]}. {momentText(quiz.opensAt, locale)}{quiz.registeredCount > 0 && `. ${fill(extra.count, { count: quiz.registeredCount })}`}</small>
                    {quiz.joinCode && quiz.status === "published" && !quiz.closed && !quiz.liveFinished && (
                      <button type="button" className="code-chip" aria-label={`${make.copyCode}: ${quiz.joinCode}`} onClick={() => void navigator.clipboard.writeText(quiz.joinCode as string).then(() => setCopied(quiz.id), () => setCopied(null))}>
                        <Icon name={copied === quiz.id ? "check" : "copy"} /><bdi>{quiz.joinCode}</bdi>{copied === quiz.id && <small role="status">{make.copied}</small>}</button>)}
                  </div>
                  <div className="form-actions">
                    {quiz.mayEdit && quiz.status === "draft" && <button type="button" disabled={working} onClick={() => void open(quiz.id)}>{text.edit}</button>}
                    {quiz.status === "published" && quiz.mode === "live" && !quiz.liveFinished && (
                      <button type="button" disabled={working} onClick={() => {
                        const takeOver = Boolean(quiz.sessionId) && !quiz.hosting;
                        if (!takeOver || window.confirm(extra.takeOverConfirm)) void host(quiz.id, takeOver);
                      }}>{!quiz.sessionId ? text.host : quiz.hosting ? text.rejoin : extra.takeOver}</button>)}
                    {(quiz.liveFinished || (quiz.status === "published" && quiz.mode === "scheduled")) && <button type="button" disabled={working} onClick={() => setResults(quiz.id)}>{text.results}</button>}
                    {quiz.mayEdit && <button type="button" className="secondary" disabled={working} onClick={() => void open(quiz.id, true)}>{extra.results.copy}</button>}
                    {quiz.mayEdit && quiz.status === "published" && !quiz.started && <button type="button" className="secondary" disabled={working} onClick={() => void setStatus(quiz.id, "unpublish")}>{text.unpublish}</button>}
                    {quiz.mayEdit && quiz.status !== "cancelled" && !quiz.sessionId && !quiz.liveFinished && !(quiz.status === "published" && quiz.closed) && <button type="button" className="secondary" disabled={working}
                      onClick={() => { if (window.confirm(text.cancelConfirm)) void setStatus(quiz.id, "cancel"); }}>{text.cancel}</button>}
                  </div>
                </li>
              ))}
            </ul>
            <PeriodExport locale={locale} /></>
          ))}
    </section>
  );
}
