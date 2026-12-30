"use client";

import type { CSSProperties } from "react";
import type { LiveMessages } from "../_i18n/live-messages";
import { Avatar } from "./avatar";
import { CountUp } from "./celebrate";
import { Icon } from "./icon";
import { optionLetters, optionTones } from "./quiz-parts";
import { fill } from "./resource";

type Change = { gained: number; previousRank: number | null; streak: number };
export type Leader = { alias: string; avatar: string | null; score: number; out: boolean; rank: number; mine: boolean } & Change;
export type LiveSelf = { alias: string; score: number; rank: number | null; behind: number | null } & Change;

// How many people chose each answer, once the round is closed.
export function AnswerChart({ options, counts, correct, picked, missed, text }: {
  options: string[]; counts: number[]; correct: number; picked: number | null; missed: number; text: LiveMessages;
}) {
  const most = Math.max(...counts, 1);
  return (
    <figure className="answer-chart">
      <figcaption>{text.chart}</figcaption>
      <ul>
        {options.map((option, index) => (
          <li key={index} data-tone={optionTones[index]} data-correct={index === correct || undefined} data-mine={index === picked || undefined}
            style={{ "--share": counts[index] / most } as CSSProperties}>
            <span className="sr-only">{fill(text.chose, { count: counts[index], option })}</span>
            <strong aria-hidden="true">{counts[index]}</strong><i aria-hidden="true" />
            <span className="answer-letter" aria-hidden="true">{index === correct ? "✓" : optionLetters[index]}</span>
          </li>
        ))}
      </ul>
      {missed > 0 && <p>{fill(text.noAnswer, { count: missed })}</p>}
    </figure>
  );
}

function Notes({ person, text }: { person: Change & { rank: number | null }; text: LiveMessages }) {
  const moved = person.previousRank && person.rank ? person.previousRank - person.rank : 0;
  return (
    <>
      {person.streak >= 2 && <small className="rank-note" data-kind="streak"><Icon name="flame" />{fill(text.streak, { count: person.streak })}</small>}
      {moved !== 0 && <small className="rank-note" data-kind={moved > 0 ? "up" : "down"}><Icon name="rise" />{fill(moved > 0 ? text.up : text.down, { count: Math.abs(moved) })}</small>}
    </>
  );
}

// Everyone starts where they stood before the question, then moves to the new place while the points count up.
export function RankBoard({ leaders, text, label }: { leaders: Leader[]; text: LiveMessages; label: string }) {
  const before = leaders.map((leader, index) => ({ index, place: leader.previousRank ?? leader.rank })).sort((a, b) => a.place - b.place || a.index - b.index);
  return (
    <ol className="rank-board" aria-label={label}>
      {leaders.map((leader, index) => {
        const from = leader.previousRank !== null && leader.previousRank > leaders.length ? leaders.length : before.findIndex((item) => item.index === index);
        return (
          <li key={index} data-rank={leader.rank} data-out={leader.out || undefined} data-me={leader.mine || undefined} style={{ "--shift": from - index } as CSSProperties}>
            <span>{leader.rank}</span>
            <Avatar name={leader.alias} face={{ photo: null, avatar: leader.avatar }} />
            <bdi>{leader.alias}{leader.mine && ` (${text.you})`}<span className="rank-notes"><Notes person={leader} text={text} /></span></bdi>
            {leader.gained !== 0 && <em>{leader.gained > 0 ? "+" : "−"}{Math.abs(leader.gained)}</em>}
            <strong><CountUp from={leader.score - leader.gained} value={leader.score} /></strong>
          </li>
        );
      })}
    </ol>
  );
}

// What this round, or the whole quiz, meant for the person holding the phone.
// At the end, the facts below it say how many answers were right and how long the best streak was.
export function OwnResult({ me, players, final, text }: { me: LiveSelf; players: number; final?: boolean; text: LiveMessages }) {
  return (
    <section className="own-result" aria-label={me.rank === null ? text.best : text.place} data-plain={me.rank === null || undefined}>
      {me.rank !== null && <p><small>{text.place}</small><strong>{me.rank}</strong><small>{fill(text.ofPlayers, { players })}</small></p>}
      <dl>
        <div><dt>{text.best}</dt><dd><CountUp from={final ? 0 : me.score - me.gained} value={me.score} /></dd></div>
      </dl>
      <span className="rank-notes">{!final && <Notes person={me} text={text} />}{me.behind !== null && <small className="rank-note">{fill(text.behind, { points: me.behind })}</small>}</span>
      <p className="own-note">{text.onlyYou}</p>
    </section>
  );
}

// Third place rises first and the winner last.
export function Podium({ leaders, text }: { leaders: Leader[]; text: LiveMessages }) {
  return (
    <ol className="live-podium" aria-label={text.podium}>
      {leaders.slice(0, 3).map((leader, index) => (
        <li key={index} data-step={index + 1} data-rank={leader.rank} data-me={leader.mine || undefined}>
          <Avatar name={leader.alias} face={{ photo: null, avatar: leader.avatar }} /><bdi>{leader.alias}</bdi><strong>{leader.score}</strong><span>{leader.rank}</span>
        </li>
      ))}
    </ol>
  );
}
