"use client";

import { useRef, useState, type ReactNode } from "react";
import type { LearningMessages } from "../_i18n/learning-messages";
import type { Locale } from "../_i18n/messages";
import type { StandingMessages } from "../_i18n/standing-messages";
import { Avatar } from "./avatar";
import { Icon } from "./icon";
import { Empty, Loading } from "./placeholders";
import type { Titled } from "./quiz-attempt";
import { titleIn } from "./quiz-language";
import type { Quiz } from "./quiz-list";
import { momentText } from "./dates";
import { fill, send, useResource } from "./resource";
import { SwitchRow } from "./switch-row";
import { CouldNotLoad, Unsaved } from "./trouble";

type Played = Titled & Pick<Quiz, "mode" | "language" | "closesAt"> & {
  finishedAt: string | null; released: boolean; answersReady: boolean; score: number | null; correct: number | null; rank: number | null; players: number | null; total: number; passPercent: number | null;
};

const passed = ({ released, correct, total, passPercent }: Played) => released && passPercent !== null && total > 0 && (correct ?? 0) * 100 >= passPercent * total;

// Everything this person registered for, is playing, or has finished. "children" holds the cards that are still ahead.
export function MyQuizzes({ copy, text, locale, active, hasNext, children, onReview, onExplore }: {
  copy: LearningMessages; text: StandingMessages; locale: Locale; active: boolean; hasNext: boolean; children: ReactNode; onReview: (quiz: Titled) => void; onExplore: () => void;
}) {
  const { data, failed, trouble, reload } = useResource<{ quizzes: Played[] }>("/quizzes/mine", active);
  const mine = text.mine;
  const played = data?.quizzes ?? [];
  const counts = [["played", played.length, "quizzes"], ["passed", played.filter(passed).length, "shivir"], ["won", played.filter(({ released, rank }) => released && rank === 1).length, "home"]] as const;
  return (
    <section className="staff-registration section-plain" aria-labelledby="mine-heading">
      <h2 className="sr-only" id="mine-heading">{text.tabs.mine}</h2>
      {!data && !failed && <Loading label={copy.loading} shape="mine" rows={hasNext ? 0 : 2} />}
      {!data && failed && <CouldNotLoad trouble={trouble} onRetry={reload}>{copy.failed}</CouldNotLoad>}
      {played.length > 0 && <dl className="team-totals mine-totals">{counts.map(([key, count, tone]) => <div key={key} data-tone={tone}><dt>{mine[key]}</dt><dd>{count}</dd></div>)}</dl>}
      {hasNext && <div className="quiz-group"><h3>{mine.next}</h3>{children}</div>}
      {data && !hasNext && !played.length && <><Empty>{mine.none}</Empty><button type="button" onClick={onExplore}>{mine.explore}<Icon name="arrow" /></button></>}
      {played.length > 0 && (
        <div className="quiz-group">
          <h3>{mine.results}</h3>
          <ul className="card-list">
            {played.map((quiz) => {
              const { id, mode, released, answersReady, score, correct, rank, players, total, passPercent, closesAt, finishedAt } = quiz;
              return (
                <li className="learning-card" data-tone={mode === "live" ? "family" : "quizzes"} key={id}>
                  <div className="card-top"><span className="card-badge type-badge"><Icon name={mode === "live" ? "live" : "calendar"} />{text.types[mode]}</span>
                    <span className="card-badges">
                      {released && rank === 1 && <span className="card-badge" data-winner><Icon name="trophy" />{mine.winner}</span>}
                      {released && passPercent !== null && <span className="card-badge" data-good={passed(quiz) || undefined}>{passed(quiz) ? mine.passBadge : mine.failBadge}</span>}
                    </span></div>
                  <h4>{titleIn(quiz, locale).title}</h4>
                  {released ? (
                    <div className="score-row"><strong>{score}</strong><span>{fill(mine.correct, { correct: correct ?? 0, total })}{rank !== null && <small>{fill(mine.rank, { rank, players: players ?? 0 })}</small>}</span></div>
                  ) : <p>{closesAt ? fill(mine.waiting, { time: momentText(closesAt, locale) }) : mine.pending}</p>}
                  <ul className="card-facts">
                    {finishedAt && <li><Icon name="clock" />{momentText(finishedAt, locale)}</li>}
                  </ul>
                  {answersReady && <button type="button" className="secondary" onClick={() => onReview(quiz)}>{mine.answers}<span className="sr-only">: {titleIn(quiz, locale).title}</span></button>}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

type Person = { points: number; quizzes: number; correct: number; questions: number; accuracy: number; seconds: number; rank: number; me: boolean; name: string | null; avatar: string | null };
type Board = { visible: boolean; page: number; pages: number; total: number; fewest: number; own: Person | null; people: Person[] };
const periods = ["week", "month", "all"] as const;
const sorts = ["points", "accuracy", "speed", "quizzes"] as const;
const modes = ["all", "live", "scheduled"] as const;
const sizes = [10, 20, 50] as const;
const start = { period: "week" as typeof periods[number], sort: "points" as typeof sorts[number], mode: "all" as typeof modes[number], size: 20 as typeof sizes[number], page: 1 };

export function Leaders({ copy, text, active }: { copy: LearningMessages; text: StandingMessages; active: boolean }) {
  const [view, setView] = useState(start);
  const { period, sort, mode, size, page } = view;
  const query = new URLSearchParams({ period, sort, mode, size: String(size), page: String(page) });
  const { data, failed, trouble, reload } = useResource<Board>(`/leaderboard?${query}`, active);
  // The last list stays while the next one is on its way, so the page does not jump.
  const [last, setLast] = useState<Board | null>(null);
  if (data && data !== last) setLast(data);
  const shown = data ?? last;
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const board = text.board;
  const nameOf = ({ me, name }: Person) => me ? board.you : name ?? board.hidden;
  const podium = shown && shown.page === 1 && shown.people.length > 2 ? shown.people.slice(0, 3) : [];
  const rest = shown?.people.slice(podium.length) ?? [];
  const filtered = Number(mode !== "all") + Number(size !== start.size);
  const change = (next: Partial<typeof start>) => setView({ ...view, page: 1, ...next });
  const figure = (person: Person) => sort === "accuracy" ? `${person.accuracy}%` : sort === "speed" ? fill(board.pace, { seconds: person.seconds }) : sort === "quizzes" ? String(person.quizzes) : String(person.points);

  // The buttons stay focusable while a page loads, so keyboard users keep their place.
  const atStart = !data || page <= 1;
  const atEnd = !data || page >= data.pages;
  function turn(to: number) {
    change({ page: to });
    heading.current?.scrollIntoView({ block: "center" });
  }
  async function toggle() {
    setSaving(true);
    const { ok } = await send("/leaderboard/visibility", { visible: !shown?.visible });
    setProblem(!ok);
    setSaving(false);
    reload();
  }
  const row = (person: Person, key: string) => (
    <li key={key} data-rank={person.rank} data-me={person.me || undefined}><span>{person.rank}</span><Avatar name={person.name ?? "?"} face={{ photo: null, avatar: person.avatar }} />
      <bdi>{nameOf(person)}<small>{fill(board.detail, { quizzes: person.quizzes, correct: person.correct })}</small>
        <small className="board-facts"><i>{fill(board.accuracy, { percent: person.accuracy })}</i><i><Icon name="clock" />{fill(board.pace, { seconds: person.seconds })}</i></small></bdi>
      <strong>{figure(person)}</strong></li>
  );

  return (
    <section className="staff-registration section-plain" aria-labelledby="leaders-heading">
      <h2 className="sr-only" id="leaders-heading" ref={heading}>{text.tabs.board}</h2>
      <div className="choice-chips" role="group" aria-label={board.label}>
        {periods.map((value) => <label key={value}><input type="radio" name="board-period" checked={period === value} onChange={() => change({ period: value })} /><span>{board[value]}</span></label>)}
      </div>
      <div className="board-tools">
        <div className="form-field"><label htmlFor="board-sort">{board.sort}</label>
          <select id="board-sort" value={sort} aria-describedby="board-sort-hint" onChange={(event) => change({ sort: sorts.find((value) => value === event.target.value) ?? start.sort })}>
            {sorts.map((value) => <option key={value} value={value}>{board.sorts[value]}</option>)}
          </select></div>
        <details className="board-filters">
          <summary><Icon name="search" />{board.filters}{filtered > 0 && <span className="bell-count">{filtered}</span>}</summary>
          <div className="board-options">
            <div className="form-field"><label htmlFor="board-mode">{board.quiz}</label>
              <select id="board-mode" value={mode} onChange={(event) => change({ mode: modes.find((value) => value === event.target.value) ?? start.mode })}>
                {modes.map((value) => <option key={value} value={value}>{text.types[value]}</option>)}
              </select></div>
            <div className="form-field"><label htmlFor="board-size">{board.size}</label>
              <select id="board-size" value={size} onChange={(event) => change({ size: sizes.find((value) => String(value) === event.target.value) ?? start.size })}>
                {sizes.map((value) => <option key={value} value={value}>{value}</option>)}
              </select></div>
            {filtered > 0 && <button type="button" className="secondary" onClick={() => setView({ ...start, period, sort })}>{board.reset}</button>}
          </div>
        </details>
      </div>
      <p className="role-hint" id="board-sort-hint">{fill(board.sortHints[sort], { count: shown?.fewest ?? 5 })}</p>
      {!shown && !failed && <Loading label={copy.loading} shape="board" rows={4} />}
      {!data && failed && <CouldNotLoad trouble={trouble} onRetry={reload}>{copy.failed}</CouldNotLoad>}
      {data?.people.length === 0 && <Empty>{board.none}</Empty>}
      <div className="board-list" aria-busy={!data && !failed}>
        {podium.length > 0 && (
          <ol className="podium">
            {podium.map((person, index) => (
              <li key={index} data-place={index + 1} data-rank={person.rank} data-me={person.me || undefined}>
                <Avatar name={person.name ?? "?"} face={{ photo: null, avatar: person.avatar }} /><strong>{nameOf(person)}</strong><small>{sort === "points" ? fill(board.points, { count: person.points }) : figure(person)}</small><span className="podium-step">{person.rank}</span>
              </li>
            ))}
          </ol>
        )}
        {rest.length > 0 && <div className="standings"><ol>{rest.map((person, index) => row(person, String(index)))}</ol></div>}
        {shown?.own && !shown.people.some(({ me }) => me) && <div className="standings board-own"><h3>{board.yours}</h3><ol>{row(shown.own, "own")}</ol></div>}
      </div>
      {shown && shown.pages > 1 && (
        <nav className="board-pages" aria-label={board.people.replace("{count}", String(shown.total))}>
          <button type="button" className="secondary" aria-disabled={atStart} onClick={() => { if (!atStart) turn(page - 1); }}>{board.previous}</button>
          <span role="status">{fill(board.page, { page: shown.page, pages: shown.pages })}<small>{fill(board.people, { count: shown.total })}</small></span>
          <button type="button" className="secondary" aria-disabled={atEnd} onClick={() => { if (!atEnd) turn(page + 1); }}>{board.next}</button>
        </nav>
      )}
      {shown && <ul className="link-list"><SwitchRow icon="person" tone="shivir" label={board.show} hint={board.showHint} checked={shown.visible} disabled={saving} onToggle={() => void toggle()} /></ul>}
      {problem && <p role="alert"><Unsaved>{copy.unavailable}</Unsaved></p>}
      <p className="group-note"><Icon name="info" />{board.note}</p>
    </section>
  );
}
