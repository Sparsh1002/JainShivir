"use client";

import { useState, type FormEvent } from "react";
import type { LearningMessages } from "../_i18n/learning-messages";
import type { Locale } from "../_i18n/messages";
import type { QuizMessages } from "../_i18n/quiz-messages";
import { quizPlayMessages } from "../_i18n/quiz-play-messages";
import { standingMessages } from "../_i18n/standing-messages";
import { sessionFetch } from "../api-url";
import { Columns, Rows } from "./charts";
import { DateField } from "./date-field";
import { indiaDay } from "./dates";
import { Icon } from "./icon";
import { Loading } from "./placeholders";
import { dayAfter } from "./programme";
import { HardestQuestion } from "./quiz-end";
import { countdown, hardest, type Mode } from "./quiz-rules";
import { fill, useResource } from "./resource";
import { CouldNotLoad } from "./trouble";

type Results = {
  title: string; mode: Mode; registered: number; questions: number; passPercent: number | null; closed: boolean; average: number | null; spread: number[]; missing: string[];
  players: { name: string; alias: string | null; finished: boolean; attempts: number; score: number; correct: number; wrong: number; seconds: number | null; tooFast: number; rank: number; outAt: number | null }[];
  asked: { prompt: string; options: string[]; correctOption: number; explanation: string; answered: number; right: number }[];
};
type FileKind = "xlsx" | "csv";
type Problem = "range" | "none" | "much" | "often" | "failed";
const problems: Record<number, Problem> = { 400: "range", 409: "none", 413: "much", 429: "often" };
export const mostDays = 92;

// Fetched rather than linked, so a problem is explained on the page and an error is never saved as a file.
async function save(path: string, name: string): Promise<Problem | "saved"> {
  try {
    const response = await sessionFetch(path, undefined, 30_000);
    if (!response.ok) return problems[response.status] ?? "failed";
    const url = URL.createObjectURL(await response.blob());
    Object.assign(document.createElement("a"), { href: url, download: name.replace(/[\\/:*?"<>|]/g, " ").trim() }).click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return "saved";
  } catch {
    return "failed";
  }
}

function useDownload() {
  const [working, setWorking] = useState<FileKind | null>(null);
  const [result, setResult] = useState<Problem | "saved" | null>(null);
  async function get(path: string, name: string, format: FileKind) {
    if (working) return;
    setWorking(format);
    setResult(null);
    setResult(await save(path, `${name}.${format}`));
    setWorking(null);
  }
  return { working, result, get, setResult };
}

function Outcome({ result, locale }: { result: Problem | "saved" | null; locale: Locale }) {
  const text = quizPlayMessages[locale].report;
  if (!result) return null;
  if (result === "failed") return <CouldNotLoad small>{text.problems.failed}</CouldNotLoad>;
  return <p role={result === "saved" ? "status" : "alert"} className={result === "saved" ? "success-message" : undefined}>{result === "saved" ? text.saved : text.problems[result]}</p>;
}

// Everything the maker wants to know about one quiz.
export function QuizReport({ id, copy, extra, locale, onClose }: { id: string; copy: LearningMessages; extra: QuizMessages; locale: Locale; onClose: () => void }) {
  const { data, failed, trouble, reload } = useResource<Results>(`/quiz-admin/${id}/results`);
  const { results: text, mine } = standingMessages[locale];
  const words = quizPlayMessages[locale];
  const report = words.report;
  const { working, result, get } = useDownload();
  if (!data) {
    return (
      <div className="standings">
        {failed ? <CouldNotLoad trouble={trouble} onRetry={reload}>{copy.failed}</CouldNotLoad> : <Loading label={copy.loading} shape="results" rows={4} />}
        <button type="button" className="secondary" onClick={onClose}>{copy.back}</button>
      </div>
    );
  }
  const hard = hardest(data.asked);
  const finished = data.players.filter((player) => player.finished).length;
  const passed = (correct: number) => data.passPercent !== null && correct * 100 >= data.passPercent * data.questions;
  return (
    <div className="quiz-report">
      <h3>{data.title}</h3>
      <dl className="team-totals">
        <div data-tone="quizzes"><dt><Icon name="people" />{report.played}</dt><dd>{data.players.length}</dd></div>
        <div data-tone="shivir"><dt><Icon name="check" />{report.finished}</dt><dd>{finished}</dd></div>
        {data.average !== null && <div data-tone="home"><dt><Icon name="trophy" />{report.average}</dt><dd>{data.average}%</dd></div>}
      </dl>
      {data.registered > 0 && <p className="role-hint">{fill(extra.count, { count: data.registered })}</p>}
      <div className="export-row">
        <h4>{report.one}</h4>
        <div className="form-actions">{(["xlsx", "csv"] as const).map((format) => (
          <button type="button" key={format} className={format === "csv" ? "secondary" : undefined} aria-busy={working === format} disabled={working !== null}
            onClick={() => void get(`/quiz-admin/${id}/export?${new URLSearchParams({ format, locale })}`, data.title, format)}><Icon name="download" />{format === "csv" ? report.csv : report.excel}</button>
        ))}</div>
        <Outcome result={result} locale={locale} />
        <p className="role-hint">{report.oneHint}</p>
      </div>
      {data.players.length === 0 ? <p>{copy.studio.noResults}</p> : (
        <>
          <div data-tone="quizzes" className="report-card"><Columns label={report.spread} items={data.spread.map((count, index) => {
            const from = index * 20, to = index === 4 ? 100 : from + 19;
            return { key: String(index), value: count, label: String(count), note: `${from}–${to}%`, text: fill(report.spreadText, { count, from, to }) };
          })} /></div>
          <div data-tone="library" className="report-card"><Rows most={1} label={report.questions} items={data.asked.map(({ prompt, right, answered }, index) => ({
            key: String(index), name: `${index + 1}. ${prompt}`, value: answered ? right / answered : 0, text: answered ? fill(report.success, { percent: Math.round(right * 100 / answered) }) : "–",
          }))} /></div>
          {hard !== null && <HardestQuestion question={{ ...data.asked[hard], myOption: null, translations: {} }} language={locale} copy={copy} text={words.end} />}
        </>
      )}
      {data.missing.length > 0 && (
        <details className="account-disclosure missing-people"><summary><Icon name="clock" />{fill(report.missing, { count: data.missing.length })}</summary>
          <p className="role-hint">{report.missingNote}</p><ul>{data.missing.map((name, index) => <li key={index}><bdi>{name}</bdi></li>)}</ul></details>
      )}
      <div className="standings"><ol>{data.players.map(({ name, alias, finished: done, attempts, score, correct, wrong, seconds, tooFast, rank, outAt }, index) => (
        <li key={index} data-rank={rank}><span>{rank}</span>
          <bdi>{name}{alias && alias !== name && ` (${alias})`} <small>{fill(copy.studio.correctCount, { count: `${correct}/${data.questions}` })}, {fill(text.wrong, { count: wrong })}{seconds !== null && `, ${fill(text.time, { time: countdown(seconds) })}`}{attempts > 1 && `, ${fill(extra.results.attempts, { count: attempts })}`}{done ? "" : `, ${data.closed ? extra.results.notFinished : copy.studio.playing}`}</small>
            {outAt !== null && <small>{fill(report.out, { number: outAt + 1 })}</small>}
            {data.passPercent !== null && done && <span className="card-badge" data-good={passed(correct) || undefined}>{passed(correct) ? mine.passBadge : mine.failBadge}</span>}
            {tooFast > 0 && <small className="fast-flag"><Icon name="bolt" />{fill(extra.results.fast, { count: tooFast })}</small>}</bdi><strong>{score}</strong></li>
      ))}</ol></div>
      {data.players.some(({ tooFast }) => tooFast > 0) && <p className="role-hint">{extra.results.fastNote}</p>}
      <button type="button" className="secondary" onClick={onClose}>{copy.back}</button>
    </div>
  );
}

const validPeriod = (from: string, to: string) => Boolean(from && to) && from <= to && to <= dayAfter(from, mostDays - 1);

// All quizzes of one day or of a longer time, in one file.
export function PeriodExport({ locale }: { locale: Locale }) {
  const text = quizPlayMessages[locale].report;
  const [range, setRange] = useState(() => ({ from: dayAfter(indiaDay(), -6), to: indiaDay() }));
  const [format, setFormat] = useState<FileKind>("xlsx");
  const { working, result, get, setResult } = useDownload();
  const change = (part: Partial<typeof range>) => { setRange({ ...range, ...part }); setResult(null); };
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!validPeriod(range.from, range.to)) return setResult("range");
    void get(`/quiz-admin/export?${new URLSearchParams({ ...range, format, locale })}`, `${text.file}, ${range.from} - ${range.to}`, format);
  }
  return (
    <details className="account-disclosure roster-export">
      <summary><Icon name="download" />{text.many}</summary>
      <form onSubmit={submit}>
        <div className="programme-times">
          <DateField id="quiz-export-from" label={text.from} locale={locale} required value={range.from} onChange={(from) => change({ from })} />
          <DateField id="quiz-export-to" label={text.to} locale={locale} required quick={[0, -1]} value={range.to} onChange={(to) => change({ to })} />
        </div>
        <fieldset className="choice-chips"><legend>{text.format}</legend>
          {(["xlsx", "csv"] as const).map((value) => (
            <label key={value}><input type="radio" name="quiz-export-format" checked={format === value} onChange={() => setFormat(value)} /><span>{value === "csv" ? text.csv : text.excel}</span></label>
          ))}
        </fieldset>
        <button type="submit" aria-busy={working !== null} disabled={working !== null}><Icon name="download" />{text.get}</button>
        <Outcome result={result} locale={locale} />
      </form>
    </details>
  );
}
