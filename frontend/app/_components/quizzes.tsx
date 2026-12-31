"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { LearningMessages } from "../_i18n/learning-messages";
import type { Locale } from "../_i18n/messages";
import type { QuizMessages } from "../_i18n/quiz-messages";
import { quizPlayMessages } from "../_i18n/quiz-play-messages";
import { standingMessages } from "../_i18n/standing-messages";
import { Icon } from "./icon";
import { joinProblem, useLiveJoin } from "./live-join";
import { LiveRoom } from "./live-room";
import { Empty, Loading } from "./placeholders";
import { Practice, type PracticeProps } from "./practice";
import { Attempt, ReviewScreen, type Titled } from "./quiz-attempt";
import { titleIn } from "./quiz-language";
import type { Quiz, useQuizzes } from "./quiz-list";
import { WaitingLobby } from "./quiz-lobby";
import { cleanCode } from "./quiz-rules";
import { Leaders, MyQuizzes } from "./quiz-standings";
import { momentText } from "./dates";
import { fill, send } from "./resource";
import { useShivirFilter } from "./shivir-filter";
import { CouldNotLoad, Unsaved } from "./trouble";

type Screen = { kind: "list" } | { kind: "lobby"; id: string } | { kind: "attempt"; quiz: Quiz; straight?: boolean } | { kind: "review"; quiz: Titled; practise?: boolean } | { kind: "practice" };
type Group = "now" | "upcoming" | "past";
type Tab = "explore" | "mine" | "board" | "manage";
const types = ["all", "live", "scheduled"] as const;

function groupOf(quiz: Quiz): Group {
  const now = Date.parse(quiz.serverNow);
  if (quiz.mode === "live") return quiz.liveOpen || quiz.liveRunning ? "now" : "upcoming";
  return quiz.closesAt && now >= Date.parse(quiz.closesAt) ? "past" : now >= Date.parse(quiz.opensAt) ? "now" : "upcoming";
}

// The same pages for everyone. "manage" holds the quiz team's tools, and is null for people without that role.
export function Quizzes({ copy, extra, locale, list, initialCode, joinId = 0, room, active, manage, practice, onRoom }: {
  copy: LearningMessages; extra: QuizMessages; locale: Locale; list: ReturnType<typeof useQuizzes>; initialCode: string;
  /** Bumps when the same code arrives again (second QR / Back into the link). */
  joinId?: number;
  room: string | null; active: boolean; manage: ReactNode; practice: PracticeProps; onRoom: (id: string | null) => void;
}) {
  const { quizzes, failed, trouble, reload } = list;
  const [screen, setScreen] = useState<Screen>({ kind: "list" });
  const [chosenTab, setTab] = useState<Tab>("explore");
  const [type, setType] = useState<typeof types[number]>(initialCode ? "live" : "all");
  const [code, setCode] = useState(initialCode);
  const [registering, setRegistering] = useState(false);
  const { working: joining, error: joinError, join, clear: clearJoinError } = useLiveJoin(onRoom, (id) => { onRoom(null); setScreen({ kind: "lobby", id }); reload(); });
  const working = registering || joining;
  const [tapped, setTapped] = useState<string | null>(null);
  const [cardError, setCardError] = useState<string | null>(null);
  const byShivir = useShivirFilter(quizzes?.filter((quiz) => groupOf(quiz) !== "past") ?? [], copy);
  const quizCopy = copy.quiz;
  const standing = standingMessages[locale];
  const words = quizPlayMessages[locale];
  // A link or a scanned code brings the person straight in — once per arrival so a second scan can rejoin.
  const linked = useRef("");
  useEffect(() => {
    if (!initialCode || room) return;
    const key = `${joinId}:${initialCode}`;
    if (linked.current === key) return;
    linked.current = key;
    setCode(initialCode);
    setType("live");
    void join(initialCode);
    // Once for each arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCode, joinId]);
  const tab = chosenTab === "manage" && !manage ? "explore" : chosenTab;

  async function register(quiz: Quiz) {
    setRegistering(true);
    setCardError(null);
    const { ok } = await send(`/quizzes/${quiz.id}/register`, { registered: !quiz.registered });
    if (!ok) setCardError(quiz.id);
    setRegistering(false);
    reload();
  }

  function exit(next?: Tab) {
    setScreen({ kind: "list" });
    if (next) setTab(next);
    reload();
  }
  if (room) return <LiveRoom key={room} sessionId={room} copy={copy} extra={extra} locale={locale} onLeave={() => { onRoom(null); reload(); }} />;
  if (screen.kind === "lobby") return <WaitingLobby quizId={screen.id} quiz={quizzes?.find(({ id }) => id === screen.id)} copy={copy} locale={locale} onRoom={onRoom} onLeave={() => exit()}
    onStart={(quiz, waited) => { if (quiz.attempt === "finished" && quiz.attempts >= quiz.maxAttempts) exit("mine"); else setScreen({ kind: "attempt", quiz, straight: waited }); }} />;
  if (screen.kind === "attempt") return <Attempt quiz={screen.quiz} straight={screen.straight} copy={copy} extra={extra} standing={standing} locale={locale} onExit={() => exit()} onMine={() => exit("mine")} onReview={(practise) => setScreen({ kind: "review", quiz: screen.quiz, practise })} />;
  if (screen.kind === "review") return <ReviewScreen quiz={screen.quiz} practise={screen.practise} copy={copy} extra={extra} standing={standing} locale={locale} onExit={() => exit()} />;

  const practising = screen.kind === "practice";
  const door = <Practice {...practice} open={practising} onOpen={(open) => setScreen({ kind: open ? "practice" : "list" })} />;

  function card(quiz: Quiz) {
    const { title, description } = titleIn(quiz, locale);
    const live = quiz.mode === "live";
    const group = groupOf(quiz);
    const attemptsLeft = quiz.maxAttempts - quiz.attempts;
    const again = quiz.attempt === "finished" && attemptsLeft > 0;
    const canRegister = group === "upcoming" || (live && quiz.liveOpen && !quiz.joinCode);
    return (
      <li className="learning-card" data-tone={live ? "family" : "quizzes"} key={quiz.id}>
        <div className="card-top">
          <span className="card-badge type-badge" data-live={(live && group === "now") || undefined}><Icon name={live ? "live" : "calendar"} />{standing.types[quiz.mode]}</span>
          {quiz.registered && <span className="card-badge" data-good><Icon name="check" />{extra.registered}</span>}
        </div>
        <h4>{title}</h4>
        {description && <p>{description}</p>}
        <ul className="card-facts">
          <li><Icon name="quiz" />{quiz.totalSeconds ? `${fill(words.rules.questions, { count: quiz.questionCount })}, ${fill(words.rules.whole, { minutes: Math.round(quiz.totalSeconds / 60) })}` : fill(quiz.mixedSeconds ? extra.player.mixed : quizCopy.facts, { count: quiz.questionCount, seconds: quiz.longestSeconds })}</li>
          {group === "upcoming" && <li><Icon name="calendar" />{fill(quizCopy.opens, { time: momentText(quiz.opensAt, locale) })}</li>}
          {group === "now" && quiz.closesAt && <li><Icon name="clock" />{fill(quizCopy.closes, { time: momentText(quiz.closesAt, locale) })}</li>}
          {quiz.passPercent !== null && <li><Icon name="shield" />{fill(standing.mine.passMark, { percent: quiz.passPercent })}</li>}
          {!live && quiz.maxAttempts > 1 && attemptsLeft > 0 && <li><Icon name="turn" />{fill(extra.player.left, { count: attemptsLeft })}</li>}
          {live && quiz.elimination !== "off" && <li><Icon name="rise" />{fill(words.rules[quiz.elimination], { count: quiz.roundQuestions })}</li>}
          {quiz.registeredCount > 0 && <li><Icon name="people" />{fill(extra.count, { count: quiz.registeredCount })}</li>}
        </ul>
        {live && group === "now" && !quiz.joinCode && <p>{words.join.problems.started}</p>}
        {group === "now" && !live && quiz.attempt === "finished" && !again && <p>{quiz.answersReady ? extra.player.rankLater : quizCopy.doneBody}</p>}
        {quiz.registered && group === "upcoming" && <p>{extra.registerNote}</p>}
        {joinError && tapped === quiz.id && <p role="alert"><Unsaved only={copy.unavailable}>{joinProblem(joinError, copy, words)}</Unsaved></p>}
        {cardError === quiz.id && <p role="alert"><Unsaved>{copy.unavailable}</Unsaved></p>}
        <div className="form-actions">
          {quiz.joinCode && <button type="button" className="gold" aria-busy={working} disabled={working} onClick={() => { setTapped(quiz.id); void join(quiz.joinCode as string); }}>{extra.joinNow}<Icon name="arrow" /></button>}
          {group === "now" && !live && (quiz.attempt !== "finished" || again) && (
            <button type="button" onClick={() => setScreen({ kind: "attempt", quiz })}>{again ? extra.player.again : quiz.attempt === "new" ? quizCopy.start : quizCopy.resume}<Icon name="arrow" /></button>)}
          {group === "now" && quiz.answersReady && <button type="button" className="secondary" onClick={() => setScreen({ kind: "review", quiz })}>{standing.mine.answers}<span className="sr-only">: {title}</span></button>}
          {quiz.registered && group === "upcoming" && <button type="button" onClick={() => setScreen({ kind: "lobby", id: quiz.id })}>{words.join.enter}<Icon name="arrow" /></button>}
          {canRegister && (quiz.registered
            ? <button type="button" className="auth-link" disabled={working} onClick={() => void register(quiz)}>{extra.unregister}</button>
            : <button type="button" disabled={working} onClick={() => void register(quiz)}><Icon name="bell" />{extra.register}<span className="sr-only">: {title}</span></button>)}
        </div>
      </li>
    );
  }

  const shown = quizzes?.filter((quiz) => groupOf(quiz) !== "past" && (type === "all" || quiz.mode === type) && byShivir.matches(quiz)) ?? [];
  const next = quizzes?.filter((quiz) => groupOf(quiz) !== "past" && quiz.attempt !== "finished" && (quiz.registered || quiz.attempt === "started")) ?? [];
  return (
    <>
      {!practising && <div className="segmented" role="group" aria-label={standing.tabs.label}>
        {(["explore", "mine", "board", ...(manage ? ["manage" as const] : [])] as const).map((value) => (
          <button type="button" key={value} aria-pressed={tab === value} onClick={() => setTab(value)}>{standing.tabs[value]}</button>
        ))}
      </div>}
      {/* First, because in the hall everyone types the code at the same moment. */}
      {!practising && tab === "explore" && (
        <form className="join-card" data-tone="family" aria-labelledby="join-heading" onSubmit={(event: FormEvent) => { event.preventDefault(); setTapped(null); void join(code); }}>
          <h2 id="join-heading"><Icon name="live" />{words.join.heading}</h2>
          <div className="join-fields">
            <div className="form-field">
              <label htmlFor="live-code">{words.join.code}</label>
              {/* No maxLength: it would cut a pasted code with a space in it. */}
              <input id="live-code" className="code-input" type="text" autoCapitalize="characters" autoCorrect="off" spellCheck={false} enterKeyHint="go" autoComplete="off" pattern="[0-9A-Z]{6}" title={words.join.hint} dir="ltr" required
                aria-describedby="live-code-hint" value={code} onChange={(event) => { setCode(cleanCode(event.target.value)); clearJoinError(); }} />
            </div>
            <button type="submit" className="gold" aria-busy={working} disabled={working}>{words.join.join}</button>
          </div>
          {joinError && !tapped ? <p role="alert" id="live-code-hint"><Unsaved only={copy.unavailable}>{joinProblem(joinError, copy, words)}</Unsaved></p> : <p id="live-code-hint">{words.join.hint}</p>}
        </form>
      )}
      {(practising || tab === "explore") && door}
      {!practising && tab === "explore" && (
        <section className="staff-registration section-plain" aria-labelledby="quizzes-heading">
          <h2 className="sr-only" id="quizzes-heading">{standing.tabs.explore}</h2>
          <div className="choice-chips" role="group" aria-label={standing.types.label}>
            {types.map((value) => (
              <label key={value}><input type="radio" name="quiz-type" checked={type === value} onChange={() => setType(value)} />
                <span>{value !== "all" && <Icon name={value === "live" ? "live" : "calendar"} />}{standing.types[value]}</span></label>
            ))}
          </div>
          {byShivir.control}
          {type !== "all" && <p>{standing.about[type]}</p>}
          {!quizzes && !failed && <Loading label={copy.loading} shape="quizzes" />}
          {failed && !quizzes && <CouldNotLoad trouble={trouble} onRetry={reload}>{copy.failed}</CouldNotLoad>}
          {quizzes && shown.length === 0 && <Empty>{quizCopy.none}</Empty>}
          {(["now", "upcoming"] as const).map((group) => {
            const inGroup = shown.filter((quiz) => groupOf(quiz) === group);
            return inGroup.length > 0 && <div className="quiz-group" key={group}><h3>{quizCopy[group]}</h3><ul className="card-list">{inGroup.map(card)}</ul></div>;
          })}
        </section>
      )}
      {!practising && tab === "mine" && (
        <MyQuizzes copy={copy} text={standing} locale={locale} active={active} hasNext={next.length > 0} onReview={(quiz) => setScreen({ kind: "review", quiz })} onExplore={() => setTab("explore")}>
          <ul className="card-list">{next.map(card)}</ul>
        </MyQuizzes>
      )}
      {!practising && tab === "board" && <Leaders copy={copy} text={standing} active={active} />}
      {/* Kept while hidden, so a half-written quiz survives a look at another page. */}
      {manage && <div className="workspace-anchor" hidden={practising || tab !== "manage"}>{manage}</div>}
    </>
  );
}
