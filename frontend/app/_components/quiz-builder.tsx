"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { companionMessages } from "../_i18n/companion-messages";
import type { LearningMessages } from "../_i18n/learning-messages";
import { languageOrder, languages, type Locale } from "../_i18n/messages";
import type { QuizMessages } from "../_i18n/quiz-messages";
import { quizPlayMessages } from "../_i18n/quiz-play-messages";
import { standingMessages } from "../_i18n/standing-messages";
import { MomentField } from "./date-field";
import { momentField } from "./dates";
import { toHinglish } from "./hinglish";
import { Icon } from "./icon";
import {
  blankQuestion, blankWording, findIssues, isBlank, isTranslated, packQuestion, textsOf, withTexts, type Issue, type Question, type Wording,
} from "./quiz-draft";
import { askedIn, availableLanguages, chosenLanguage, type Translations } from "./quiz-language";
import { RuleList } from "./quiz-lobby";
import { AnswerGrid, LanguageSwitch, QuestionCard, optionLetters } from "./quiz-parts";
import { changedRules, fitting, joinFits, offered, presetOf, presetRules, presetsFor, type Mode, type Rules } from "./quiz-rules";
import { fill, send } from "./resource";
import { Unsaved } from "./trouble";

const reveals = ["closed", "finished", "each"] as const;
const pointsModes = ["speed", "equal"] as const;
type Title = { title: string; description: string };
export type Draft = Title & Rules & {
  id?: string; revision?: number; language: Locale; translations: Translations<Title>; audience: "code" | "everyone"; opensAt: string; closesAt: string | null; questions: Question[];
};
type Problem = "invalid" | "changed" | "notReady" | "typing" | "unavailable";
type Help = "noAi" | "limit" | "failed";

const steps = ["details", "timing", "questions", "review"] as const;
type Step = typeof steps[number];
const maxQuestions = 100;
const secondChoices = [10, 15, 20, 30, 45, 60, 90, 120];
const passChoices = [40, 50, 60, 75, 90];
const autoChoices = [5, 10, 15, 20, 30];
const minuteChoices = [5, 10, 15, 20, 30, 45, 60, 90];
const joinChoices = [5, 10, 15, 30, 60];
const remindChoices = [5, 10, 30, 60, 1_440];
// The usual choices, and a different one that is already saved.
const withSaved = (choices: number[], saved: number | null) => [...new Set(saved === null ? choices : [...choices, saved])].sort((a, b) => a - b);

// The fields use the device's own time zone.
const fromField = (value: string) => value ? new Date(value).toISOString() : "";

// One question with a few answers to tap. Used for every setting that has more than two choices.
function Choices<T extends string | number | null>({ name, legend, values, value, label, onChange }: { name: string; legend: string; values: readonly T[]; value: T; label: (value: T) => ReactNode; onChange: (value: T) => void }) {
  return (
    <fieldset className="choice-chips"><legend>{legend}</legend>
      {values.map((choice) => (
        <label key={String(choice)}><input type="radio" name={name} checked={value === choice} onChange={() => onChange(choice)} /><span>{label(choice)}</span></label>
      ))}
    </fieldset>
  );
}
function Check({ checked, children, onChange }: { checked: boolean; children: ReactNode; onChange: (checked: boolean) => void }) {
  return <label className="check-field"><input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />{children}</label>;
}

export function QuizBuilder({ initial, known, modes: allowed, copy, extra, locale, onClose }: {
  initial: Draft; known: string[]; modes: Mode[]; copy: LearningMessages; extra: QuizMessages; locale: Locale; onClose: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [step, setStep] = useState<Step>("details");
  const [open, setOpen] = useState<number | null>(0);
  const [tab, setTab] = useState<Locale>(initial.language);
  const [problem, setProblem] = useState<Problem | null>(null);
  const lost = useRef<string | null>(null);
  const [help, setHelp] = useState<Help | null>(null);
  const [working, setWorking] = useState(false);
  const [saved, setSaved] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [reviewedAt, setReviewedAt] = useState(() => Date.now());
  const edits = useRef(0);
  const text = copy.studio;
  const words = extra.builder;
  const options = standingMessages[locale].options;
  const more = extra.options;
  const make = quizPlayMessages[locale].make;
  const extras = make.more;
  const may = offered(draft);
  const changed = changedRules(draft);
  const preset = presetOf(draft);
  const at = steps.indexOf(step);
  const writing = tab === draft.language;
  const modes = draft.id ? [draft.mode] : allowed;
  const real = draft.questions.filter((question) => !isBlank(question));
  const others = languageOrder.filter((value) => value !== draft.language);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function goTo(next: Step) {
    if (next === "review") setReviewedAt(Date.now());
    setStep(next);
  }

  function edit(update: (current: Draft) => Draft) {
    edits.current++;
    setDraft(update);
    setDirty(true);
    setSaved(false);
    setProblem(null);
    setHelp(null);
  }
  // A setting that no longer fits the others goes back to its plain value.
  const change = (changes: Partial<Draft>) => edit((current) => fitting({ ...current, ...changes }));
  // A preset stays chosen when the other kind has it too.
  const changeMode = (mode: Mode) => edit((current) => ({ ...current, ...presetRules(presetsFor(mode).find((name) => name === presetOf(current)) ?? "race", mode) }));
  const changeQuestion = (index: number, update: (question: Question) => Question) =>
    edit((current) => ({ ...current, questions: current.questions.map((question, place) => place === index ? update(question) : question) }));
  // Typing in another language's tab changes only that translation.
  const reword = (index: number, changes: Partial<Wording>) => changeQuestion(index, (question) => writing ? { ...question, ...changes }
    : { ...question, translations: { ...question.translations, [tab]: { ...blankWording(), ...question.translations[tab], ...changes } } });
  const retitle = (changes: Partial<Title>) => edit((current) => writing ? { ...current, ...changes }
    : { ...current, translations: { ...current.translations, [tab]: { title: "", description: "", ...current.translations[tab], ...changes } } });

  // Text already typed in the new original language takes its place, and the old original becomes its translation.
  function writeIn(language: Locale) {
    edit((current) => {
      const swap = <T extends object>(main: T, all: Translations<T>): [T, Translations<T>] => {
        const { [language]: moved, ...rest } = all;
        return moved ? [moved as T, { ...rest, [current.language]: main } as Translations<T>] : [main, rest as Translations<T>];
      };
      const [title, translations] = swap<Title>({ title: current.title, description: current.description }, current.translations);
      return {
        ...current, ...title, language, translations,
        questions: current.questions.map((question) => {
          const [wording, rest] = swap<Wording>({ prompt: question.prompt, options: question.options, explanation: question.explanation }, question.translations);
          return { ...question, ...wording, translations: rest };
        }),
      };
    });
    setTab(language);
  }

  function move(index: number, by: number) {
    edit((current) => {
      const questions = [...current.questions];
      [questions[index], questions[index + by]] = [questions[index + by], questions[index]];
      return { ...current, questions };
    });
    setOpen((current) => current === index ? index + by : current === index + by ? index : current);
  }
  function insert(index: number, question: Question) {
    edit((current) => ({ ...current, questions: [...current.questions.slice(0, index), question, ...current.questions.slice(index)] }));
    setOpen(index);
  }

  // Up to ten questions fit in one request. Only the text is sent, and it comes back in the same order.
  // Each result is matched to its question by the text it was made from, because questions can move or change while waiting.
  async function translate(indexes: number[], to: Locale) {
    const from = draft.language;
    setWorking(true);
    setHelp(null);
    for (let start = 0; start < indexes.length; start += 10) {
      const part = indexes.slice(start, start + 10).map((index) => textsOf(draft.questions[index])).filter((own) => own.length);
      const texts = part.flat();
      if (!texts.length) continue;
      const { ok, data } = await send<{ texts?: string[]; error?: string }>("/quiz-admin/translate", { from, to, texts }, "POST", 60_000);
      if (!ok || data?.texts?.length !== texts.length) {
        setHelp(data?.error === "ai_unavailable" ? "noAi" : data?.error === "limit_reached" ? "limit" : "failed");
        break;
      }
      const translated = [...data.texts];
      const ready = new Map(part.map((own) => [JSON.stringify(own), translated.splice(0, own.length)]));
      edit((current) => ({
        ...current, questions: current.questions.map((question) => {
          const own = current.language === from && ready.get(JSON.stringify(textsOf(question)));
          return own ? { ...question, translations: { ...question.translations, [to]: withTexts(question, own) } } : question;
        }),
      }));
    }
    setWorking(false);
  }
  const toLetters = (index: number) => changeQuestion(index, (question) => ({
    ...question, translations: { ...question.translations, hinglish: withTexts(question, textsOf(question).map(toHinglish)) },
  }));

  // Untouched blank questions make way, and edits made while waiting are kept.
  function addSuggested(added: Question[]) {
    edit((current) => ({
      ...current, questions: [...current.questions.filter((question) => !isBlank(question)), ...added].slice(0, maxQuestions),
    }));
    setOpen(null);
  }

  async function save(publish: boolean) {
    if (working) return;
    const live = draft.mode === "live";
    const found = findIssues({ ...draft, questions: publish ? draft.questions : real }, publish ? Date.now() : 0).filter(({ kind }) => publish || kind !== "noQuestions");
    if (found.length) return goTo("review");
    const before = edits.current;
    setWorking(true);
    setProblem(null);
    const { id, revision, ...fields } = draft;
    const body = {
      ...fields, joinMinutes: draft.joinMinutes !== null && joinFits(draft.opensAt, draft.closesAt, draft.joinMinutes) ? draft.joinMinutes : null, closesAt: live ? null : draft.closesAt, questions: real.map(packQuestion),
      translations: Object.fromEntries(Object.entries(draft.translations).filter(([, value]) => value.title.trim() || value.description.trim())),
    };
    // A first save whose answer got lost may be there all the same. Then that draft is changed instead of making a second one.
    let mine = id ? { id, revision } : null;
    if (!mine && lost.current) {
      const list = await send<{ quizzes: { id: string; title: string; status: string }[] }>("/quiz-admin", undefined, "GET");
      const found = list.data?.quizzes.find((quiz) => !known.includes(quiz.id) && quiz.status === "draft" && quiz.title === lost.current);
      const there = found && (await send<{ revision: number }>(`/quiz-admin/${found.id}`, undefined, "GET")).data;
      if (!list.data || (found && !there)) {
        setProblem("unavailable");
        setWorking(false);
        return;
      }
      if (found && there) mine = { id: found.id, revision: there.revision };
    }
    const result = await send<{ id?: string; revision: number }>(mine ? `/quiz-admin/${mine.id}` : "/quiz-admin",
      mine ? { ...body, revision: mine.revision } : body, mine ? "PATCH" : "POST");
    if (!mine) lost.current = result.status === 0 || result.status >= 502 ? body.title.trim() : null;
    if (!result.ok || !result.data) {
      setProblem(result.status === 400 ? "invalid" : result.status === 409 ? "changed" : "unavailable");
      setWorking(false);
      return;
    }
    const savedId = mine?.id ?? result.data.id;
    setDraft((current) => ({ ...current, id: savedId, revision: result.data?.revision }));
    // Anything typed while the request was on its way is not saved yet.
    const current = edits.current === before;
    if (current) setDirty(false);
    if (publish && current) {
      const published = await send(`/quiz-admin/${savedId}/status`, { action: "publish" });
      if (published.ok) return onClose();
      setProblem(published.status === 409 ? "notReady" : "unavailable");
    } else if (publish) setProblem("typing");
    else setSaved(current);
    setWorking(false);
  }

  const languageTabs = (
    <div className="language-switch" role="group" aria-label={words.translations}>
      {[draft.language, ...others].map((value) => (
        <button type="button" key={value} lang={languages[value].tag} aria-pressed={tab === value} onClick={() => setTab(value)}>
          {languages[value].label}{value === draft.language && <small> ({words.original})</small>}</button>
      ))}
    </div>
  );
  const title = writing ? draft : draft.translations[tab] ?? { title: "", description: "" };
  const listed = step === "review" ? findIssues(draft, reviewedAt) : [];

  function issueText(issue: Issue) {
    if (issue.kind === "roundShort") return fill(make.roundShort, { count: draft.roundQuestions });
    return "index" in issue ? fill(words[issue.kind], { number: issue.index + 1 }) : words[issue.kind];
  }
  function fix(issue: Issue) {
    setStep(issue.kind === "noTitle" ? "details" : issue.kind === "badTime" ? "timing" : "questions");
    if (issue.kind === "noTitle" || issue.kind === "badQuestion") setTab(draft.language);
    if (issue.kind === "tooLong") setTab(issue.locale);
    if ("index" in issue) setOpen(issue.index);
  }

  return (
    <form className="staff-form builder" onSubmit={(event) => { event.preventDefault(); if (at < 3) goTo(steps[at + 1]); }}>
      <ol className="builder-steps">
        {steps.map((value, index) => (
          <li key={value}>
            <button type="button" className="step-button" aria-current={value === step ? "step" : undefined} data-done={index < at || undefined} onClick={() => goTo(value)}>
              <span aria-hidden="true">{index < at ? "✓" : index + 1}</span>{words.steps[value]}</button>
          </li>
        ))}
      </ol>

      {step === "details" && (
        <>
          <fieldset className="type-cards"><legend className="sr-only">{standingMessages[locale].types.label}</legend>
            {modes.map((mode) => (
              <label key={mode} data-tone={mode === "live" ? "family" : "quizzes"}>
                <input type="radio" name="quiz-mode" checked={draft.mode === mode} onChange={() => changeMode(mode)} />
                <span className="feature-icon"><Icon name={mode === "live" ? "live" : "calendar"} /></span>
                <span className="row-text">{make.kinds[mode]}<small>{make.kindHints[mode]}</small></span>
              </label>
            ))}
          </fieldset>
          <Choices name="quiz-preset" legend={make.preset} values={presetsFor(draft.mode)} value={preset} label={(value) => value && make.presets[value]} onChange={(value) => value && change(presetRules(value, draft.mode))} />
          {preset && <p className="role-hint">{make.presetHints[preset]}</p>}
          <div className="field-row">
            <div className="form-field"><label htmlFor="quiz-language">{words.writtenIn}</label>
              <select id="quiz-language" value={draft.language} onChange={(event) => writeIn(event.target.value as Locale)}>
                {languageOrder.map((value) => <option key={value} value={value}>{languages[value].label}</option>)}
              </select></div>
            <div className="form-field"><label htmlFor="quiz-audience">{make.who}</label>
              <select id="quiz-audience" value={draft.audience} onChange={(event) => change({ audience: event.target.value as Draft["audience"] })}>
                {(["code", "everyone"] as const).map((value) => <option key={value} value={value}>{make.audiences[value]}</option>)}
              </select></div>
          </div>
          {languageTabs}
          <div className="form-field"><label htmlFor="quiz-title">{text.title}</label>
            <input id="quiz-title" enterKeyHint="next" autoComplete="off" lang={languages[tab].tag} maxLength={120} placeholder={writing ? undefined : draft.title} value={title.title} onChange={(event) => retitle({ title: event.target.value })} /></div>
          <div className="form-field"><label htmlFor="quiz-description">{text.description}</label>
            <textarea id="quiz-description" lang={languages[tab].tag} rows={2} maxLength={600} placeholder={writing ? undefined : draft.description} value={title.description}
              onChange={(event) => retitle({ description: event.target.value })} /></div>
        </>
      )}

      {step === "timing" && (
        <>
          <div className="field-row">
            <MomentField id="quiz-opens" label={text.opens} locale={locale} describedBy="quiz-zone" quick={[0, 1]} value={draft.opensAt && momentField(draft.opensAt)}
              onChange={(value) => change({ opensAt: fromField(value) })} />
            {draft.mode === "scheduled" && <MomentField id="quiz-closes" label={text.closes} locale={locale} describedBy="quiz-zone" quick={[0, 1]} value={draft.closesAt ? momentField(draft.closesAt) : ""}
              onChange={(value) => change({ closesAt: fromField(value) })} />}
          </div>
          <p id="quiz-zone">{fill(text.zone, { zone: Intl.DateTimeFormat().resolvedOptions().timeZone.replace("Asia/Calcutta", "Asia/Kolkata") })}</p>
          {may.totalTime && <Choices name="quiz-clock" legend={make.time} values={["each", "whole"] as const} value={draft.totalSeconds === null ? "each" : "whole"} label={(value) => value === "each" ? make.perQuestion : make.whole}
            onChange={(value) => change({ totalSeconds: value === "each" ? null : 1_200 })} />}
          {draft.totalSeconds !== null
            ? <Choices name="quiz-minutes" legend={make.whole} values={withSaved(minuteChoices, draft.totalSeconds / 60)} value={draft.totalSeconds / 60} label={(value) => fill(make.minutes, { count: value })} onChange={(value) => change({ totalSeconds: value * 60 })} />
            : <Choices name="quiz-seconds" legend={may.totalTime ? make.perQuestion : `${make.time}: ${make.perQuestion}`} values={withSaved(secondChoices, draft.secondsPerQuestion)} value={draft.secondsPerQuestion} label={(value) => fill(more.seconds, { count: value })} onChange={(value) => change({ secondsPerQuestion: value })} />}
          {may.elimination && (
            <>
              <Choices name="quiz-elimination" legend={make.elimination} values={["off", "wrong", "lowest"] as const} value={draft.elimination} label={(value) => make.eliminations[value]} onChange={(value) => change({ elimination: value })} />
              <p className="role-hint">{make.eliminationHints[draft.elimination]}</p>
              {draft.elimination === "lowest" && (
                <>
                  <Choices name="quiz-round" legend={make.round} values={withSaved([2, 3, 4, 5], draft.roundQuestions)} value={draft.roundQuestions} label={(value) => value} onChange={(value) => change({ roundQuestions: value })} />
                  <Choices name="quiz-out" legend={make.share} values={withSaved([10, 20, 30, 50], draft.outPercent)} value={draft.outPercent} label={(value) => fill(make.percent, { count: value })} onChange={(value) => change({ outPercent: value })} />
                </>
              )}
            </>
          )}
          <Choices name="quiz-board" legend={make.board} values={["all", "top", "off"] as const} value={draft.leaderboard} label={(value) => make.boards[value]} onChange={(value) => change({ leaderboard: value })} />
          {draft.leaderboard !== "all" && <p className="role-hint">{make.boardHint}</p>}
          <details className="more-options">
            <summary>{more.more}{changed > 0 && <span className="bell-count">{changed}</span>}</summary>
            <div>
              {may.speed && <Choices name="quiz-points" legend={more.points} values={pointsModes} value={draft.pointsMode} label={(value) => more.pointsModes[value]} onChange={(value) => change({ pointsMode: value })} />}
              <Choices name="quiz-wrong" legend={extras.wrong} values={withSaved([0, 10, 25, 50], draft.wrongPoints)} value={draft.wrongPoints} label={(value) => value === 0 ? options.none : `−${value}`} onChange={(value) => change({ wrongPoints: value })} />
              <Check checked={draft.finalDouble} onChange={(finalDouble) => change({ finalDouble })}>{extras.double}</Check>
              {may.together && <><Check checked={draft.together} onChange={(together) => change({ together })}>{extras.together}</Check>{draft.together && <p className="role-hint">{extras.togetherHint}</p>}</>}
              <Choices name="quiz-pass" legend={options.pass} values={[null, ...withSaved(passChoices, draft.passPercent)]} value={draft.passPercent} label={(value) => value === null ? options.none : `${value}%`} onChange={(value) => change({ passPercent: value })} />
              {may.shuffleQuestions && <Check checked={draft.shuffleQuestions} onChange={(shuffleQuestions) => change({ shuffleQuestions })}>{options.shuffleQuestions}</Check>}
              <Check checked={draft.shuffleOptions} onChange={(shuffleOptions) => change({ shuffleOptions })}>{extras.shuffleOptions}</Check>
              {draft.shuffleOptions && <p className="role-hint">{words.shuffle}</p>}
              {may.showScore && <Check checked={draft.showScore} onChange={(showScore) => change({ showScore })}>{options.showScore}</Check>}
              {may.reveal && (
                <>
                  <Choices name="quiz-reveal" legend={more.reveal} values={reveals} value={draft.revealAnswers} label={(value) => more.reveals[value]} onChange={(value) => change({ revealAnswers: value })} />
                  {draft.revealAnswers !== "closed" && <p className="role-hint">{more.early} {draft.revealAnswers === "each" && more.once}</p>}
                </>
              )}
              {may.attempts && (
                <>
                  <Choices name="quiz-attempts" legend={more.attempts} values={[1, 2, 3]} value={draft.maxAttempts} label={(value) => value} onChange={(value) => change({ maxAttempts: value })} />
                  {draft.maxAttempts > 1 && <p className="role-hint">{more.best}</p>}
                </>
              )}
              {may.joinMinutes && <Choices name="quiz-join" legend={extras.joinUntil} values={[null, ...withSaved(joinChoices, draft.joinMinutes).filter((value) => joinFits(draft.opensAt, draft.closesAt, value))]} value={draft.joinMinutes}
                label={(value) => value === null ? extras.any : fill(extras.after, { count: value })} onChange={(value) => change({ joinMinutes: value })} />}
              {may.autoNext && (
                <>
                  <Choices name="quiz-auto" legend={more.autoNext} values={[null, ...withSaved(autoChoices, draft.autoNextSeconds)]} value={draft.autoNextSeconds} label={(value) => value === null ? more.off : fill(more.seconds, { count: value })} onChange={(value) => change({ autoNextSeconds: value })} />
                  {draft.autoNextSeconds !== null && <p className="role-hint">{more.autoHint}</p>}
                </>
              )}
              {may.lateJoin && <><Check checked={draft.lateJoin} onChange={(lateJoin) => change({ lateJoin })}>{more.lateJoin}</Check>{draft.lateJoin && <p className="role-hint">{draft.elimination === "off" ? more.lateAny : more.lateFirst}</p>}</>}
              <Choices name="quiz-remind" legend={extras.remind} values={[null, ...withSaved(remindChoices, draft.remindMinutes)]} value={draft.remindMinutes}
                label={(value) => value === null ? more.off : value === 60 ? extras.hour : value === 1_440 ? extras.day : fill(make.minutes, { count: value })} onChange={(value) => change({ remindMinutes: value })} />
            </div>
          </details>
        </>
      )}

      {step === "questions" && (
        <>
          {languageTabs}
          {!writing && (
            <div className="translate-bar" data-tone="guide">
              <p><strong>{languages[tab].label}: {fill(words.coverage, { done: real.filter((question) => isTranslated(question, tab)).length, total: real.length })}</strong> {words.fallback} {words.check}</p>
              <button type="button" disabled={working || !real.length} onClick={() => void translate(draft.questions.flatMap((question, index) => isBlank(question) || isTranslated(question, tab) ? [] : [index]), tab)}>
                <Icon name="spark" />{fill(words.translateAll, { language: languages[tab].label })}</button>
            </div>
          )}
          {help && <p role="alert">{words[help]}</p>}
          <ol className="question-list">
            {draft.questions.map((question, index) => {
              const number = index + 1;
              const expanded = open === index;
              const ready = writing ? Boolean(packQuestion(question)) : isTranslated(question, tab);
              const wording = writing ? question : question.translations[tab] ?? blankWording();
              return (
                <li className="question-editor" key={index} data-open={expanded || undefined}>
                  <button type="button" className="question-toggle" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : index)}>
                    <span className="question-number" aria-hidden="true">{number}</span>
                    <span className="question-preview"><span className="sr-only">{fill(text.question, { number })}: </span>{question.prompt.trim() || words.blank}</span>
                    <span className="card-badge" data-good={ready || undefined}>{ready ? words.ready : words.todo}</span>
                  </button>
                  {expanded && (
                    <div className="question-fields" lang={languages[tab].tag}>
                      <div className="form-field"><label htmlFor={`prompt-${index}`} lang={languages[locale].tag}>{text.prompt}</label>
                        {!writing && <small>{question.prompt}</small>}
                        <textarea id={`prompt-${index}`} rows={2} maxLength={400} value={wording.prompt} onChange={(event) => reword(index, { prompt: event.target.value })} /></div>
                      {writing && <p lang={languages[locale].tag}>{text.optionsHelp}</p>}
                      {question.options.map((option, place) => (writing || option.trim()) && (
                        <div className="option-row" key={place}>
                          <label><input type="radio" name={`correct-${index}`} checked={question.correctOption === place} disabled={!writing}
                            aria-label={`${text.correct}: ${fill(text.option, { letter: optionLetters[place] })}`} onChange={() => changeQuestion(index, (current) => ({ ...current, correctOption: place }))} />
                          <span aria-hidden="true">{optionLetters[place]}</span></label>
                          <input enterKeyHint="next" autoComplete="off" aria-label={fill(text.option, { letter: optionLetters[place] })} maxLength={160} placeholder={writing ? undefined : option} value={wording.options[place] ?? ""}
                            onChange={(event) => reword(index, { options: Array.from({ length: 4 }, (_, slot) => slot === place ? event.target.value : wording.options[slot] ?? "") })} />
                        </div>
                      ))}
                      {(writing || question.explanation.trim()) && (
                        <div className="form-field"><label htmlFor={`explanation-${index}`} lang={languages[locale].tag}>{text.explanation}</label>
                          {!writing && <small>{question.explanation}</small>}
                          <textarea id={`explanation-${index}`} rows={2} maxLength={600} value={wording.explanation} onChange={(event) => reword(index, { explanation: event.target.value })} /></div>
                      )}
                      {writing && draft.totalSeconds === null && (
                        <div className="form-field" lang={languages[locale].tag}><label htmlFor={`seconds-${index}`}>{more.ownTime}</label>
                          <select id={`seconds-${index}`} value={question.seconds ?? ""} onChange={(event) => changeQuestion(index, (current) => ({ ...current, seconds: event.target.value ? Number(event.target.value) : null }))}>
                            <option value="">{fill(more.usual, { seconds: draft.secondsPerQuestion })}</option>
                            {withSaved(secondChoices, question.seconds).map((value) => <option key={value} value={value}>{fill(more.seconds, { count: value })}</option>)}
                          </select></div>
                      )}
                      <div className="form-actions question-tools" lang={languages[locale].tag}>
                        {writing ? (
                          <>
                            <button type="button" className="round-button" aria-label={fill(words.up, { number })} disabled={index === 0} onClick={() => move(index, -1)}><Icon name="up" /></button>
                            <button type="button" className="round-button" aria-label={fill(words.down, { number })} disabled={index === draft.questions.length - 1} onClick={() => move(index, 1)}><Icon name="down" /></button>
                            <button type="button" className="auth-link" disabled={draft.questions.length >= maxQuestions} onClick={() => insert(index + 1, structuredClone(question))}><Icon name="copy" />{words.duplicate}</button>
                            <button type="button" className="auth-link" onClick={() => {
                              edit((current) => ({ ...current, questions: current.questions.filter((_, place) => place !== index) }));
                              setOpen(null);
                            }}><Icon name="trash" />{text.remove}</button>
                          </>
                        ) : (
                          <>
                            <button type="button" className="secondary" disabled={working || isBlank(question)} onClick={() => void translate([index], tab)}><Icon name="spark" />{words.translate}</button>
                            {draft.language === "hi" && tab === "hinglish" && <button type="button" className="secondary" disabled={isBlank(question)} onClick={() => toLetters(index)}>{words.letters}</button>}
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
          {writing && draft.questions.length < maxQuestions && (
            <>
              <button type="button" className="secondary" onClick={() => insert(draft.questions.length, blankQuestion())}><Icon name="plus" />{text.add}</button>
              <SuggestQuestions copy={companionMessages[locale].suggest} language={draft.language} disabled={working} onAdd={addSuggested} />
            </>
          )}
        </>
      )}

      {step === "review" && (
        <>
          <h3>{words.heading}</h3>
          {listed.length ? (
            <div className="issue-list" role="alert">
              <p><strong>{words.fix}</strong></p>
              <ul>{listed.map((issue, index) => <li key={index}><button type="button" className="auth-link" onClick={() => fix(issue)}>{issueText(issue)}<Icon name="arrow" /></button></li>)}</ul>
            </div>
          ) : <p className="success-message">{words.clear}</p>}
          <ul className="card-facts">
            {others.map((value) => <li key={value}><Icon name="globe" />{languages[value].label}: {fill(words.coverage, { done: real.filter((question) => isTranslated(question, value)).length, total: real.length })}</li>)}
          </ul>
          <RuleList text={quizPlayMessages[locale].rules} facts={{ ...draft, questionCount: real.length }} />
          <Preview questions={real} draft={draft} copy={copy} extra={extra} make={make} />
        </>
      )}

      {problem && <p role="alert">{problem === "unavailable" ? <Unsaved>{copy.unavailable}</Unsaved> : problem === "typing" ? words.typing : text[problem]}</p>}
      {saved && <p role="status" className="success-message">{copy.saved}</p>}
      <div className="form-actions builder-actions">
        {at > 0 && <button type="button" className="secondary" onClick={() => setStep(steps[at - 1])}>{words.previous}</button>}
        {step === "review" ? <button type="button" disabled={working} onClick={() => void save(true)}>{text.publish}</button>
          : <button type="submit">{words.next}<Icon name="arrow" /></button>}
        <button type="button" className="secondary" aria-busy={working} disabled={working} onClick={() => void save(false)}>{working ? copy.saving : text.save}</button>
        <button type="button" className="auth-link" disabled={working} onClick={() => { if (!dirty || window.confirm(words.leave)) onClose(); }}>{words.close}</button>
      </div>
    </form>
  );
}

// The maker can play it: an answer turns green or red as it will for the players.
function Preview({ questions, draft, copy, extra, make }: { questions: Question[]; draft: Draft; copy: LearningMessages; extra: QuizMessages; make: (typeof quizPlayMessages)["en"]["make"] }) {
  const [picked, setPicked] = useState<{ at: number; option: number } | null>(null);
  const [wanted, setWanted] = useState(draft.language);
  const [chosen, setPosition] = useState(0);
  const packed = questions.map(packQuestion).filter((question) => question !== null);
  const position = Math.min(chosen, packed.length - 1);
  const question = packed[position];
  if (!question) return null;
  const complete = Object.fromEntries(Object.entries(question.translations).filter(([value]) => isTranslated(question, value as Locale)));
  const available = availableLanguages(draft.language, complete);
  const language = chosenLanguage(wanted, draft.language, available);
  const asked = askedIn(question, language);
  const seconds = draft.totalSeconds ?? question.seconds ?? draft.secondsPerQuestion;
  const tapped = picked?.at === position ? picked.option : null;
  return (
    <section className="builder-preview" aria-labelledby="builder-preview-heading">
      <h3 id="builder-preview-heading">{extra.builder.preview}</h3>
      <QuestionCard position={position} total={packed.length} prompt={asked.prompt} options={asked.options} language={language} copy={copy.quiz} clock={{ left: seconds, total: seconds }}
        tools={<LanguageSwitch available={available} value={language} label={extra.language} onChange={setWanted} />}>
        <AnswerGrid key={position} options={asked.options} picked={tapped} correct={tapped === null ? undefined : question.correctOption} disabled={tapped !== null} copy={copy.quiz} onPick={(option) => setPicked({ at: position, option })} />
        {tapped === null ? <p className="role-hint">{make.tryIt}</p> : <button type="button" className="auth-link" onClick={() => setPicked(null)}><Icon name="turn" />{make.tryAgain}</button>}
      </QuestionCard>
      <div className="form-actions">
        <button type="button" className="secondary" disabled={position === 0} onClick={() => setPosition(position - 1)}>{extra.builder.previous}</button>
        <button type="button" className="secondary" disabled={position === packed.length - 1} onClick={() => setPosition(position + 1)}>{extra.builder.next}</button>
      </div>
    </section>
  );
}

// Fills a staff draft. Nothing is published without the person who runs the quiz.
function SuggestQuestions({ copy, language, disabled, onAdd }: {
  copy: (typeof companionMessages)["en"]["suggest"]; language: Locale; disabled: boolean; onAdd: (questions: Question[]) => void;
}) {
  const [topic, setTopic] = useState("");
  const [working, setWorking] = useState(false);
  const [failed, setFailed] = useState(false);
  async function add() {
    if (working || disabled) return;
    setWorking(true);
    setFailed(false);
    const { ok, data } = await send<{ questions: Question[] }>("/quiz-admin/suggest", { locale: language, topic: topic.trim(), count: 5 }, "POST", 60_000);
    setWorking(false);
    if (!ok || !data) return setFailed(true);
    const four = (wording: Wording): Wording => ({ prompt: wording.prompt, options: [...wording.options, "", "", "", ""].slice(0, 4), explanation: wording.explanation });
    onAdd(data.questions.map((question) => ({
      ...four(question), correctOption: question.correctOption, seconds: null,
      translations: Object.fromEntries(Object.entries(question.translations ?? {}).map(([value, wording]) => [value, four(wording)])),
    })));
  }
  return (
    <div className="suggest" data-tone="guide">
      <h4><Icon name="spark" />{copy.heading}</h4>
      <p id="suggest-help">{copy.intro}</p>
      <div className="suggest-row">
        <input enterKeyHint="done" autoComplete="off" aria-label={copy.topic} aria-describedby="suggest-help" placeholder={copy.topic} maxLength={120} value={topic} onChange={(event) => setTopic(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void add(); } }} />
        <button type="button" disabled={working || disabled} onClick={() => void add()}>{copy.add}</button>
      </div>
      {failed && <p role="alert"><Unsaved>{copy.failed}</Unsaved></p>}
    </div>
  );
}
