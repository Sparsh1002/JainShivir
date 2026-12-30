"use client";

import { useEffect, useRef, useState } from "react";
import type { LearningMessages } from "../_i18n/learning-messages";
import { Avatar } from "./avatar";
import { liveMessages } from "../_i18n/live-messages";
import type { Locale } from "../_i18n/messages";
import type { QuizMessages } from "../_i18n/quiz-messages";
import { quizPlayMessages } from "../_i18n/quiz-play-messages";
import { apiUrl } from "../api-url";
import { useConfetti } from "./celebrate";
import { useCalm, useDevicePreferences } from "./device-preferences";
import { signal } from "./feedback";
import { Icon } from "./icon";
import { JoinQr } from "./join-qr";
import { Kamal, type KamalMood } from "./kamal";
import { LiveRecap, type RecapQuestion } from "./live-recap";
import { AnswerChart, OwnResult, Podium, RankBoard, type Leader, type LiveSelf } from "./live-board";
import { Replay } from "./quiz-attempt";
import { SharedLotus } from "./quiz-end";
import { LobbyTop, RuleList, WarmUp } from "./quiz-lobby";
import { askedIn, availableLanguages, chosenLanguage, titleIn, type Asked, type Translations } from "./quiz-language";
import { AnswerGrid, LanguageSwitch, QuestionCard, useSecondsLeft } from "./quiz-parts";
import type { Rules } from "./quiz-rules";
import { useBack, useNet } from "./net";
import { Loading } from "./placeholders";
import { fill, send } from "./resource";
import { useScreenOn } from "./samayik-timer";
import { CouldNotLoad, Unsaved } from "./trouble";

type LiveState = Pick<Rules, "elimination" | "roundQuestions" | "leaderboard" | "pointsMode" | "wrongPoints" | "finalDouble" | "secondsPerQuestion"> & {
  id: string; quizId: string; version: number; status: "lobby" | "question" | "reveal" | "finished" | "cancelled"; title: string; code: string;
  language: Locale; translations: Translations<{ title: string; description: string }>;
  position: number; total: number; last: boolean; lateOpen: boolean; nextAt: string | null; beginsAt: string | null; startsAt: string | null; endsAt: string | null; serverNow: string;
  playerCount: number; aliveCount: number; faces: string[]; answeredCount: number; host: boolean; players?: { id: string; alias: string; avatar: string | null }[];
  question: (Asked & { id: string; translations: Translations<Asked> }) | null;
  reveal: { correctOption: number; explanation: string; explanations: Translations<string>; roundSpared: boolean; counts: number[]; outCount: number; missed: number } | null;
  together: { right: number; goal: number } | null;
  leaders: Leader[];
  me: LiveSelf & { option: number | null; outAt: number | null; kept: boolean; correct: boolean | null } | null;
};

// Time to read the answer before the ranking comes up by itself on a player's phone. The host decides on the big screen.
const boardAfter = 10_000;
// The winner is the last to rise on the podium.
const podiumTime = 2_600;
// Whoever went out with this question, or is still in, played it for points.
const played = ({ me, position }: LiveState) => me !== null && (me.outAt === null || me.outAt >= position);

export function LiveRoom({ sessionId, copy, extra, locale, onLeave }: {
  sessionId: string; copy: LearningMessages; extra: QuizMessages; locale: Locale; onLeave: () => void;
}) {
  const [state, setState] = useState<LiveState | null>(null);
  const [dropped, setOffline] = useState(false);
  const [round, setRound] = useState(0);
  const seat = useRef<"removed" | "otherHost" | null>(null);
  // A silent connection can look open for minutes, so the app's own check counts too.
  const net = useNet();
  const offline = net !== "online" || dropped;
  const [gone, setGone] = useState<"closed" | "removed" | "otherHost" | null>(null);
  const [picked, setPicked] = useState<{ question: string; option: number } | null>(null);
  // What someone who is out answers for practice. It stays on this phone.
  const [tried, setTried] = useState<{ question: string; option: number } | null>(null);
  const [practising, setPractising] = useState<{ questions: RecapQuestion[]; language: Locale } | null>(null);
  const [failed, setFailed] = useState(false);
  const [working, setWorking] = useState(false);
  const [copied, setCopied] = useState(false);
  const [wanted, setWanted] = useState(locale);
  const [panel, setPanel] = useState<{ position: number; show: "answer" | "board" } | null>(null);
  const [crowned, setCrowned] = useState(false);
  const calm = useCalm();
  const stage = useRef<HTMLElement>(null);
  const text = liveMessages[locale];
  const words = quizPlayMessages[locale];
  const room = copy.room;

  useEffect(() => {
    let source: EventSource;
    let retry: number | undefined;
    let stopped = false;
    function connect() {
      source = new EventSource(apiUrl(`/live/${sessionId}/events`), { withCredentials: true });
      source.onmessage = ({ data }) => {
        const next = JSON.parse(data as string) as LiveState;
        if (seat.current && !next.me && !next.host) {
          stopped = true;
          source.close();
          setGone(seat.current);
          return;
        }
        seat.current = next.host ? "otherHost" : next.me ? "removed" : null;
        setState((current) => current && current.version > next.version ? current : next);
        setOffline(false);
        if (next.status === "finished" || next.status === "cancelled") source.close();
      };
      source.onerror = () => {
        setOffline(true);
        // The browser retries dropped connections itself, but gives up after an error response.
        if (source.readyState !== EventSource.CLOSED || stopped) return;
        void send(`/live/${sessionId}`, undefined, "GET").then(({ status }) => {
          if (stopped) return;
          if (status === 404) setGone("closed");
          // After a sign-out, the page itself asks the person to sign in again.
          else if (status !== 401) retry = window.setTimeout(connect, 2_000);
        });
      };
    }
    connect();
    return () => {
      stopped = true;
      window.clearTimeout(retry);
      source.close();
    };
  }, [sessionId, round]);
  // The browser's own waiting time can be long, so a returned connection joins again at once.
  useBack(() => setRound((value) => value + 1), !gone && state?.status !== "finished" && state?.status !== "cancelled");

  const won = state?.status === "reveal" && state.me?.correct === true;
  useConfetti(won);
  useConfetti(crowned, true);
  const phase = state?.status;
  const position = state?.position ?? 0;
  const hosting = state?.host ?? false;
  const { awake } = useDevicePreferences();
  useScreenOn(awake && phase !== undefined && phase !== "finished" && phase !== "cancelled");
  const outcome = phase === "reveal" && state && played(state) ? state.me?.correct ?? null : null;
  useEffect(() => { if (outcome !== null) signal(outcome); }, [outcome, position]);
  // When the quiz goes on by itself, the ranking needs its share of that time, on the big screen too.
  const moving = state?.nextAt ? Date.parse(state.nextAt) - Date.parse(state.serverNow) : null;
  const paced = moving !== null;
  const boardTime = useRef(boardAfter);
  useEffect(() => { boardTime.current = moving === null ? boardAfter : Math.min(boardAfter, moving / 2); }, [moving]);
  useEffect(() => {
    if (phase !== "finished" && (phase !== "reveal" || (hosting && !paced))) return;
    const timer = window.setTimeout(() => {
      if (phase === "finished") setCrowned(true);
      // Anyone who has already chosen what to look at is left alone.
      else setPanel((current) => current?.position === position ? current : { position, show: "board" });
    }, phase === "reveal" ? boardTime.current : calm ? 0 : podiumTime);
    return () => window.clearTimeout(timer);
  }, [phase, position, calm, hosting, paced]);
  const onward = Math.ceil(useSecondsLeft(state?.nextAt ?? null, state?.serverNow ?? ""));
  const reading = Math.ceil(useSecondsLeft(state?.startsAt ?? null, state?.serverNow ?? ""));
  const left = Math.min(useSecondsLeft(state?.endsAt ?? null, state?.serverNow ?? ""), state?.secondsPerQuestion ?? 0);


  if (gone || !state) {
    return (
      <section className="staff-registration live-room">
        {!gone && !offline ? <Loading label={copy.loading} shape="lobby" />
          : gone ? <p role="alert">{gone === "removed" ? extra.removed : gone === "otherHost" ? extra.otherHost : copy.quiz.closed}</p>
          : <CouldNotLoad trouble={net === "online" ? "broken" : net}>{room.reconnecting}</CouldNotLoad>}
        <button type="button" className="secondary" onClick={onLeave}>{room.leave}</button>
      </section>
    );
  }

  const { me, question, reveal, status, host } = state;
  const wasIn = played(state);
  const alive = me !== null && me.outAt === null;
  const goingOut = state.elimination !== "off";
  const leaders = state.leaderboard === "off" ? [] : state.leaderboard === "top" ? state.leaders.slice(0, 3) : state.leaders;
  const show = status !== "reveal" ? null : leaders.length && panel?.position === state.position ? panel.show : "answer";
  const practice = tried && tried.question === question?.id ? tried.option : null;
  const choice = me && !wasIn ? practice : me?.option ?? (picked && picked.question === question?.id ? picked.option : null);
  const over = status === "finished" || status === "cancelled";
  const right = reveal !== null && choice === reveal.correctOption;
  const mood: KamalMood = status === "finished" ? "happy" : status === "reveal" && me ? right ? "happy" : wasIn && me.outAt === null ? "sad" : "calm" : "calm";
  const lastQuestion = state.position + 1 === state.total;
  const roundEnds = state.elimination === "lowest" && !lastQuestion && (state.position + 1) % state.roundQuestions === 0;
  const available = question ? availableLanguages(state.language, question.translations) : [];
  const language = question ? chosenLanguage(wanted, state.language, available) : wanted;
  const asked = question && askedIn(question, language);
  const explanation = reveal && (reveal.explanations?.[language] || reveal.explanation);

  async function answer(option: number) {
    if (!question || choice !== null || reading > 0) return;
    if (!alive) return setTried({ question: question.id, option });
    setPicked({ question: question.id, option });
    setFailed(false);
    const { ok, status: code, data } = await send<{ option: number }>(`/live/${sessionId}/answer`, { questionId: question.id, option });
    if (ok && data) setPicked({ question: question.id, option: data.option });
    else {
      setPicked(null);
      setFailed(code !== 409);
    }
  }

  async function act(path: string, body?: object) {
    setWorking(true);
    setFailed(false);
    const { ok, status: code } = await send(`/live/${sessionId}/${path}`, body);
    setFailed(!ok && code !== 409);
    setWorking(false);
    return ok;
  }
  const joinLink = () => `${window.location.origin}${window.location.pathname}#live=${state.code}`;
  const control = (action: string) => void act("control", { action, version: state.version });

  if (practising) return <Replay title={titleIn(state, wanted).title} {...practising} copy={copy} extra={extra} onBack={() => setPractising(null)} />;
  return (
    <section className="staff-registration live-room" ref={stage} aria-labelledby="live-heading" data-status={status} data-host={host || undefined}>
      <header className="live-top">
        <h2 id="live-heading">{titleIn(state, wanted).title}</h2>
        {!over && status !== "lobby" && <p className="still-in" data-few={(goingOut && state.aliveCount * 2 <= state.playerCount) || undefined}><Icon name="people" />
          {goingOut ? fill(words.play.stillIn, { count: state.aliveCount, total: state.playerCount }) : fill(room.players, { count: state.playerCount })}</p>}
      </header>
      {offline && !over && <p className="inline-notice" role="status">{room.reconnecting}</p>}
      {host && state.lateOpen && <p className="late-code">{extra.hosting.stillOpen} <strong><bdi>{state.code}</bdi></strong></p>}
      <div className="live-stage">
        {status === "lobby" && (
          <>
            <LobbyTop startsAt={state.beginsAt} serverNow={state.serverNow} count={state.playerCount} faces={state.faces} live text={words.lobby} />
            {host && (
              <div className="live-lobby">
                <div className="lobby-join">
                  <div><p>{room.joinAt}</p><p className="live-code"><bdi>{state.code}</bdi></p></div>
                  <JoinQr link={joinLink()} label={text.scan} />
                </div>
              </div>
            )}
            {me && <p className="lobby-note" role="status">{fill(words.lobby.as, { name: me.alias })}<br />{words.lobby.itself}</p>}
            <RuleList text={words.rules} facts={{ ...state, mode: "live", questionCount: state.total, together: state.together !== null }} />
            {host && state.players && state.players.length > 0 && (
              <ul className="player-chips" aria-label={extra.players}>
                {state.players.map(({ id, alias, avatar }) => (
                  <li key={id}><Avatar name={alias} face={{ photo: null, avatar }} /><bdi>{alias}</bdi>
                    <button type="button" className="round-button" aria-label={fill(extra.removePlayer, { name: alias })} disabled={working}
                      onClick={() => { if (window.confirm(fill(extra.removeConfirm, { name: alias }))) void act("remove", { playerId: id }); }}><Icon name="close" /></button></li>
                ))}
              </ul>
            )}
            {me && <WarmUp quizId={state.quizId} locale={wanted} copy={copy} />}
          </>
        )}
        {show && state.nextAt && <p className="live-ready" role="timer">{fill(state.last ? extra.hosting.resultIn : extra.hosting.nextIn, { count: onward })}</p>}
        {show && leaders.length > 0 && (
          <div className="segmented" role="group" aria-label={text.views.label}>
            {(["answer", "board"] as const).map((value) => (
              <button type="button" key={value} aria-pressed={show === value} onClick={() => setPanel({ position: state.position, show: value })}>{text.views[value]}</button>
            ))}
          </div>
        )}
        {show === "answer" && me && (wasIn || practice !== null) && (
          <p className="live-verdict" data-right={right || undefined} role="status">{right ? wasIn ? room.right : words.play.practiceRight : choice === null ? room.missed : room.wrong}
            {wasIn && me.gained !== 0 && <strong data-less={me.gained < 0 || undefined}>{me.gained > 0 ? fill(text.gained, { points: me.gained }) : `−${-me.gained}`}</strong>}</p>
        )}
        {show && me && me.outAt === state.position && (
          <div className="reached" role="status"><Kamal mood="calm" /><p><strong>{fill(words.play.reached, { number: state.position + 1 })}</strong>{!state.last && <span>{words.play.watch}</span>}</p></div>
        )}
        {question && asked && show !== "board" && (
          <QuestionCard position={state.position} total={state.total} prompt={asked.prompt} options={asked.options} language={language} copy={copy.quiz}
            clock={status === "question" ? { left, total: state.secondsPerQuestion } : undefined} badge={<Kamal mood={mood} />}
            tools={<>{state.finalDouble && lastQuestion && <span className="double-badge"><Icon name="trophy" />{words.play.double}</span>}
              <LanguageSwitch available={available} value={language} label={extra.language} onChange={setWanted} /></>}>
            <AnswerGrid key={question.id} options={asked.options} picked={choice} copy={copy.quiz}
              correct={reveal?.correctOption}
              disabled={!me || status !== "question" || choice !== null || left <= 0 || reading > 0} onPick={(option) => void answer(option)} />
          </QuestionCard>
        )}
        <div className="live-message" role="status">
          {status === "question" && reading > 0 && <p className="live-ready">{fill(text.read, { count: reading })}</p>}
          {status === "question" && host && reading <= 0 && <p>{fill(room.answered, { count: state.answeredCount, total: state.aliveCount })}</p>}
          {status === "question" && roundEnds && <p>{words.play.roundEnds}</p>}
          {status === "question" && alive && choice !== null && <p>{room.locked}</p>}
          {status === "question" && alive && choice === null && left <= 0 && <p>{copy.quiz.timeUp}</p>}
          {status === "question" && me && !alive && <p>{words.play.practice}</p>}
          {reveal && status === "reveal" && (
            <>
              {me?.kept && <p>{words.play.kept}</p>}
              {goingOut && (reveal.roundSpared ? <p>{words.play.spared}</p> : reveal.outCount > 0 ? <p>{fill(words.play.outNow, { count: reveal.outCount })}</p>
                : (state.elimination === "wrong" || roundEnds) && !lastQuestion && <p>{words.play.outNone}</p>)}
              {show === "answer" && explanation && <p className="explanation">{explanation}</p>}
            </>
          )}
          {over && <h3>{status === "finished" ? room.finished : room.cancelled}</h3>}
        </div>
        {show === "answer" && state.together && <SharedLotus {...state.together} done={false} text={words.play} />}
        {show === "answer" && reveal && asked && (
          <AnswerChart options={asked.options} counts={reveal.counts} correct={reveal.correctOption} picked={choice} missed={reveal.missed} text={text} />
        )}
        {show === "board" && (
          <div className="standings">
            {me && wasIn && <OwnResult me={me} players={state.playerCount} text={text} />}
            <RankBoard key={state.position} leaders={leaders.slice(0, 5)} text={text} label={room.standings} />
          </div>
        )}
        {status === "finished" && (
          <div className="standings">
            {state.together && <SharedLotus {...state.together} done text={words.play} />}
            {leaders.length > 0 && <Podium leaders={leaders} text={text} />}
            {me && goingOut && (me.outAt !== null || (state.aliveCount === 1 && state.playerCount > 1)) && (
              <p className="result-line"><strong>{me.outAt === null ? words.end.winner : fill(words.play.reached, { number: me.outAt + 1 })}</strong></p>)}
            {me && <OwnResult me={me} players={state.playerCount} final text={text} />}
            {leaders.length > 3 && (
              <>
                <h3>{text.others}</h3>
                <ol className="rank-board" start={4}>
                  {leaders.slice(3).map(({ alias, avatar, score, rank, mine }, index) => <li key={index} data-me={mine || undefined}><span>{rank}</span><Avatar name={alias} face={{ photo: null, avatar }} /><bdi>{alias}</bdi><strong>{score}</strong></li>)}
                </ol>
              </>
            )}
          </div>
        )}
        {status === "finished" && crowned && <LiveRecap sessionId={state.id} me={me} wanted={wanted} written={state.language} copy={copy} text={text.recap} words={words}
          onPractise={(questions, spokenLanguage) => { setPractising({ questions, language: spokenLanguage }); window.scrollTo(0, 0); }} />}
      </div>
      {failed && <p role="alert"><Unsaved>{copy.unavailable}</Unsaved></p>}
      <div className="form-actions">
        {host && status === "lobby" && (
          <>
            <button type="button" disabled={working || state.playerCount === 0} onClick={() => control("start")}>{words.lobby.start}</button>
            <button type="button" className="secondary" disabled={working} onClick={() => control("delay")}>{words.lobby.later}</button>
            <button type="button" className="secondary" onClick={() => {
              void navigator.clipboard.writeText(joinLink())
                .then(() => setCopied(true), () => setFailed(true));
            }}>{copied ? room.copied : room.copyLink}</button>
          </>
        )}
        {host && status === "question" && <button type="button" disabled={working} onClick={() => control("reveal")}>{text.showAnswer}</button>}
        {host && status === "reveal" && (show === "answer" && leaders.length > 0
          ? <button type="button" onClick={() => setPanel({ position: state.position, show: "board" })}>{text.showBoard}</button>
          : <button type="button" disabled={working} onClick={() => control(state.last ? "finish" : "next")}>{state.last ? room.finish : room.next}</button>)}
        {host && state.nextAt && <button type="button" className="secondary" disabled={working} onClick={() => control("hold")}>{extra.hosting.wait}</button>}
        {host && !over && (
          <>
            {document.fullscreenEnabled && <button type="button" className="secondary" onClick={() => void stage.current?.requestFullscreen()}>{room.projector}</button>}
            <button type="button" className="secondary end-quiz" disabled={working}
              onClick={() => { if (window.confirm(room.endConfirm)) control("cancel"); }}>{room.end}</button>
          </>
        )}
        {(over || !host) && <button type="button" className="secondary" onClick={onLeave}>{room.leave}</button>}
      </div>
    </section>
  );
}
