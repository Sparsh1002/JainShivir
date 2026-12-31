"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent } from "react";
import { chatMessages } from "../_i18n/chat-messages";
import { companionMessages, type CompanionMessages } from "../_i18n/companion-messages";
import { sessionFetch } from "../api-url";
import { companionKey as storageKey, type CompanionOverview, type CompanionRequest, type CompanionWork } from "./companion-store";
import { citedIds, plainReply, readReply, type Piece, type Reference } from "./companion-text";
import { AllowSheet } from "./allow-sheet";
import { passing, useNet, whyFailed, type Trouble } from "./net";
import { CouldNotLoad } from "./trouble";
import { changeKept, readKept, stillThere } from "./chat-keep";
import { ChatOptions, DeleteChat, FirstMessage } from "./chat-options";
import { References } from "./chat-references";
import { timeText } from "./dates";
import { Icon } from "./icon";
import { MalaBeads } from "./mala-beads";
import { LearningLotus } from "./learning-lotus";
import { Loading } from "./placeholders";
import { useCalm } from "./device-preferences";
import { languages, type Locale } from "../_i18n/messages";
import { teacherMessages } from "../_i18n/teacher-messages";
import { presenceOf, serverAway } from "./presence";
import { answerLanguage, otherLanguage, questionLanguage, type Chosen } from "./question-language";
import { fill, useResource } from "./resource";
import { signupPolicy } from "../_i18n/signup-policy";
import { followEnd } from "./follow-end";
import { startReveal, type Reveal } from "./reveal";
import { SadhuJi, type SadhuMood } from "./sadhu";
import { setLiveVoice } from "./speech";
import { wordsOf, type Teacher } from "./teacher";
import { MemorySheet } from "./teacher-memory";
import { AnswerWays, HeldQuestion, PresenceLine, VisitEnd } from "./teacher-parts";
import { useConnection } from "./use-presence";
import { useTeacher } from "./use-teacher";
import { useVoice } from "./use-voice";
import { VoiceProblemLine } from "./voice-problem";
import { VoiceSetupScreen } from "./voice-setup";
import { VoiceWarmBanner, voiceWarmMessage } from "./voice-warm-banner";
import { preferSpokenLanguage } from "../_voice/spoken-language";
import { useVoiceSetup } from "../_voice/use-voice-setup";
import { mergeSpokenDraft } from "./spoken-draft";


type Mode = "ai" | "notes" | "guard";
// "proof" is the server's own mark on an AI reply. Only marked replies are sent back as context, so nobody can invent one.
// "language" is the one this question is answered in. The app language is only for labels.
// "who" wrote the reply. It keeps that picture and voice after a switch. A reply from before there were two is Sadhu ji's.
type Message = { id: string; at: number; language?: Locale; wished?: boolean } & (
  | { kind: "user"; text: string }
  | { kind: "reply"; text: string; mode: Mode; state: "waiting" | "done" | "failed"; who?: Teacher; trouble?: Trouble; proof?: string; references?: Reference[] });

// A question that did not get through waits here until the person sends it again or removes it.
type Held = { text: string; chosen: Chosen; at?: number; trouble?: Trouble };
// Its place in the reading aloud. No message of the chat has this id.
const firstId = "first";
type Saved = { accountId: string; messages: Message[]; held?: Held | null; first?: boolean };

const writerOf = (message: Message | undefined): Teacher => message?.kind === "reply" && message.who || "sadhu";

const maxQuestion = 600;
const newId = () => `${Date.now()}-${Math.random()}`;

// The chat lasts until the tab closes or the person signs out. It is never saved on the server.
// Another tab can still hold a copy of a chat that was deleted since, so everything older than that is left out.
function restore(accountId: string): { messages: Message[]; held: Held | null; first: boolean } {
  const { deletedAt, greeted } = readKept(accountId);
  let saved: Saved | null = null;
  try {
    saved = JSON.parse(window.sessionStorage.getItem(storageKey) ?? "null") as Saved | null;
  } catch {
    // The chat starts empty.
  }
  if (saved?.accountId !== accountId) saved = null;
  const messages = Array.isArray(saved?.messages) ? saved.messages.filter(({ kind }) => kind === "user" || kind === "reply") : [];
  return {
    messages: stillThere(messages, deletedAt), held: saved?.held?.text && saved.held.chosen ? stillThere([saved.held], deletedAt)[0] ?? null : null,
    first: !greeted || saved?.first === true,
  };
}

function lastChosen(messages: Message[]): Chosen | undefined {
  const last = messages.findLast(({ kind, language }) => kind === "user" && language);
  return last?.language && { language: last.language, wished: last.wished };
}

// The lang attribute, which picks the font and the voice of a screen reader.
const tagOf = (text: string, language: Locale) => otherLanguage(text) ?? languages[language].tag;

function recentTurns(messages: Message[]) {
  return messages.flatMap((message, index) => {
    const question = messages[index - 1];
    return message.kind === "reply" && message.state === "done" && message.proof && question?.kind === "user"
      ? [{ question: question.text, answer: message.text, proof: message.proof }] : [];
  }).slice(-4);
}

// The marks in the text say which topics an answer used. They choose the next topics and stay out of sight.
function Reply({ text }: { text: string }) {
  // The space before a mark goes with it, so a full stop after it still touches the word.
  const show = (piece: Piece, index: number, all: Piece[]) => piece.kind === "cite" ? null : piece.kind === "bold" ? <strong key={index}>{piece.text}</strong>
    : all[index + 1]?.kind === "cite" ? piece.text.trimEnd() : piece.text;
  return readReply(text).map((block, index) => block.kind === "paragraph" ? <p key={index}>{block.pieces.map(show)}</p>
    : <ul key={index}>{block.items.map((item, at) => <li key={at}>{item.map(show)}</li>)}</ul>);
}

// "corner" is the small chat beside a page on a wide screen. Otherwise the chat is a page of its own.
export function Companion({ copy, locale, tag, accountId, name, active, corner, request, onBack, onExpand, onWork }: {
  copy: CompanionMessages; locale: Locale; tag: string; accountId: string; name: string;
  active: boolean; corner: boolean; request: CompanionRequest | null; onBack: () => void; onExpand: () => void;
  onWork: (work: CompanionWork) => void;
}) {
  const { data, failed: topicsFailed, trouble: topicsTrouble, reload } = useResource<CompanionOverview>(`/companion?locale=${locale}`, active);
  const [saved] = useState(() => restore(accountId));
  const [messages, setMessages] = useState<Message[]>(saved.messages);
  const [held, setHeld] = useState<Held | null>(saved.held);
  // The first message stands above the chat. It is not one of the messages, so it is never sent or counted.
  const [first, setFirst] = useState(saved.first);
  const [length, setLength] = useState(() => readKept(accountId).length ?? null);
  // An answer is told to a screen reader once, when it is complete.
  const [announced, setAnnounced] = useState<{ text: string; lang: string } | null>(null);
  const { online, lost, connected, reportLost } = useConnection(active, data, topicsFailed, reload);
  const net = useNet();
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState<"delete" | "memory" | "end" | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const log = useRef(messages);
  const running = useRef<AbortController | null>(null);
  const reveal = useRef<Reveal | null>(null);
  const calm = useCalm();
  const frame = useRef<HTMLElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const follow = useRef(true);
  const lastTop = useRef(0);
  const opened = useRef(false);
  // An answer that is shown at once stays where it starts, so nothing runs past the person.
  const atOnce = useRef(false);
  const deleted = useRef(readKept(accountId).deletedAt ?? 0);
  const typed = useRef("");
  const spoken = useRef(false);
  const wave = useRef<HTMLButtonElement>(null);
  const setupStarted = useRef(typeof performance !== "undefined" ? performance.now() : 0);
  const spokenFlush = useRef(0);
  const spokenPending = useRef("");
  const voiceSetup = useVoiceSetup(active);
  const warmBanner = voiceWarmMessage(voiceSetup.progress, copy);
  const voice = useVoice(data?.listen ?? false, (text) => {
    spoken.current = true;
    spokenPending.current = text;
    // Throttle live ASR redraws so language flips and partials feel calmer on phones.
    const now = performance.now();
    if (now - spokenFlush.current < 90) return;
    spokenFlush.current = now;
    const pending = spokenPending.current;
    setDraft((current) => mergeSpokenDraft(typed.current, pending, current, maxQuestion));
  },
    (level) => {
      if (!wave.current) return;
      wave.current.dataset.live = "";
      // Ease the meter so bars don't jitter on every analyser tick.
      const prev = Number(wave.current.style.getPropertyValue("--level") || 0);
      const next = prev * 0.55 + Math.min(1, level) * 0.45;
      wave.current.style.setProperty("--level", next.toFixed(3));
    },
    voiceSetup.ready);
  // Live words grow downward in the box; keep the newest line in view while the mic is open.
  useEffect(() => {
    const box = field.current;
    if (!box || !voice.listening) return;
    box.scrollTop = box.scrollHeight;
  }, [draft, voice.listening]);
  // Flush the last throttled ASR partial when listening ends normally (not Send / Cancel).
  useEffect(() => {
    if (voice.listening || voice.understanding || !spokenPending.current || !spoken.current) return;
    const pending = spokenPending.current;
    spokenPending.current = "";
    setDraft((current) => mergeSpokenDraft(typed.current, pending, current, maxQuestion, true));
  }, [voice.listening, voice.understanding]);
  // The chat can be the first page someone opens, so it does not wait for Home to find out.
  const liveVoice = data?.speech;
  // Server speech flag; on-device Mithi may already have turned live voice on via useVoice.
  useEffect(() => {
    if (liveVoice === true) setLiveVoice(true);
  }, [liveVoice]);
  const topics = data?.topics ?? [];
  // Only a short curated list opens the empty chat; full notes stay for AI, follow-ups, memory, and practice.
  const welcomeTopics = topics.filter((topic) => topic.welcome);
  const mode = data?.ai && data.remaining ? "ai" : "notes";
  const usedUp = Boolean(data?.ai && !data.remaining);
  // What belongs to the talk itself, such as the next topics and the limit, follows the newest question.
  const chatLanguage = lastChosen(messages)?.language ?? locale;
  const topicsIn = (language: Locale) => topics.map((topic) => ({ ...topic, title: topic.titles?.[language] ?? topic.title }));

  // Topics not talked about yet, offered once a reply has finished.
  const lastMessage = messages.at(-1);
  const followUps = !busy && lastMessage?.kind === "reply" && lastMessage.state === "done"
    ? topicsIn(chatLanguage).filter(({ id, title, titles }) => !messages.some((message) => message.kind === "user" ? [title, ...Object.values(titles ?? {})].includes(message.text) : message.kind === "reply" && message.text.includes(`[[${id}]]`))).slice(0, 3) : [];
  const teacher = useTeacher();
  const words = wordsOf(teacherMessages[locale], teacher);
  const chat = wordsOf(chatMessages[locale], teacher);
  const memory = data?.memory;
  // Someone who already asked for deeper answers starts with the longer ones.
  const answerLength = length ?? (memory?.enabled && memory.depth === "deeper" ? "detailed" : "short");
  const lastTopic = memory?.enabled ? topics.find(({ id }) => id === memory.lastTopic) : undefined;
  // An answer can be opened further only by the AI, and only when the server's mark lets it be sent back.
  const canOpen = !busy && connected && mode === "ai" && lastMessage?.kind === "reply" && lastMessage.state === "done" && Boolean(lastMessage.proof);
  const answers = messages.filter((message) => message.kind === "reply" && message.state === "done" && message.mode !== "guard");
  const today = citedIds(answers.map(({ text }) => text).join(" "), topics.map(({ id }) => id));
  // One question waits at a time. Until the connection is back, a second one stays in the box.
  const stuck = !connected && held !== null;

  function put(next: Message[]) {
    log.current = next;
    setMessages(next);
  }
  const change = (id: string, update: (message: Message) => Message) => put(log.current.map((message) => message.id === id ? update(message) : message));
  const waiting = (id: string, language: Locale): Message => ({ id, at: Date.now(), language, kind: "reply", text: "", mode, state: "waiting", who: teacher });

  async function ask(question: string, { retryOf, chosen, wasSpoken }: { retryOf?: string; chosen?: Chosen; wasSpoken?: boolean } = {}) {
    const text = question.trim().slice(0, maxQuestion);
    if (!text || running.current) return;
    const answerIn = chosen ?? answerLanguage(text, { app: locale, before: lastChosen(log.current), spoken: wasSpoken });
    if (!connected) {
      if (held) return setDraft((current) => current || text);
      const again = log.current.findIndex(({ id }) => id === retryOf);
      if (again > 0) put(log.current.filter((_, index) => index !== again && index !== again - 1));
      follow.current = true;
      return setHeld({ text, chosen: answerIn, at: Date.now() });
    }
    setAnnounced(null);
    voice.quiet();
    const controller = new AbortController();
    running.current = controller;
    follow.current = true;
    atOnce.current = calm;
    setBusy(true);
    const replyId = newId();
    const { language, wished } = answerIn;
    const history = recentTurns(log.current.filter(({ id }) => id !== retryOf));
    const earlier = retryOf ? log.current.filter(({ id }) => id !== retryOf) : [...log.current, { id: newId(), at: Date.now(), kind: "user" as const, text, language, wished }];
    put([...earlier, waiting(replyId, language)]);
    let state: "done" | "failed" = "failed";
    let received = "";
    let reached = false;
    let unsent = false;
    let trouble: Trouble = "broken";
    // Text is shown at an even pace, however unevenly it arrives.
    const words = startReveal((shown) => change(replyId, (message) => message.kind === "reply" ? { ...message, text: shown } : message), calm);
    reveal.current = words;
    try {
      const response = await sessionFetch("/companion/ask", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ locale: language, question: text, history, teacher, ...(data?.ai && { length: answerLength }) }), signal: controller.signal,
      }, 60_000);
      if (serverAway(response.status)) throw new TypeError("The server is away");
      reached = true;
      if (!response.ok) trouble = await whyFailed(response.status);
      if (!response.ok || !response.body) throw new Error("No reply");
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let rest = "";
      for (let part = await reader.read(); !part.done; part = await reader.read()) {
        rest += part.value;
        const lines = rest.split("\n");
        rest = lines.pop() ?? "";
        for (const line of lines) {
          if (!line) continue;
          const event = JSON.parse(line) as { mode?: Mode; text?: string; done?: boolean; proof?: string; references?: Reference[]; blocked?: string };
          if (event.done || event.blocked) state = "done";
          // A reply stopped by the server's check is replaced, not added to.
          received = event.blocked ?? received + (event.text ?? "");
          if (event.blocked) words.restart();
          words.show(received);
          change(replyId, (message) => message.kind === "reply"
            ? { ...message, mode: event.blocked ? "guard" : event.mode ?? message.mode, ...(event.proof && { proof: event.proof }), ...(event.references && { references: event.references }) } : message);
        }
      }
    } catch (error) {
      // The browser reports a request that never got through as a TypeError.
      unsent = !reached && !held && !controller.signal.aborted && error instanceof TypeError;
      // Too slow, or cut off in the middle. An answer the server itself gave up on stays "broken".
      if (!controller.signal.aborted && (error instanceof TypeError || error instanceof DOMException)) trouble = await whyFailed(error);
      // A reply the person stopped keeps what had already arrived.
      if (controller.signal.aborted && received) state = "done";
    }
    // The chat was deleted meanwhile. Nothing of this answer may come back.
    if (running.current !== controller) return;
    const said = () => log.current.find(({ id }) => id === replyId);
    await words.finish(controller.signal);
    if (running.current !== controller) return;
    const shown = said();
    if (unsent) {
      const at = log.current.findIndex(({ id }) => id === replyId);
      put(log.current.filter((_, index) => index !== at && index !== at - 1));
      setHeld({ text, chosen: answerIn, at: Date.now(), trouble });
      reportLost();
    } else if (controller.signal.aborted && !(shown?.kind === "reply" && shown.text)) put(log.current.filter(({ id }) => id !== replyId));
    // The server's mark belongs to the whole answer, so a shortened one goes without it.
    else change(replyId, (message) => message.kind === "reply" ? { ...message, state, ...(state === "failed" && { trouble }), ...(message.text !== received && { proof: undefined }) } : message);
    if (state === "done" && shown?.kind === "reply" && shown.text) setAnnounced({ text: plainReply(shown.text), lang: tagOf(shown.text, language) });
    running.current = null;
    reveal.current = null;
    setBusy(false);
    reload();
  }

  const { quiet } = voice;
  // Everything of this chat on this page: messages, a waiting question, an answer on its way, and its voice.
  const wipe = useCallback(() => {
    const stopped = running.current;
    running.current = null;
    stopped?.abort();
    reveal.current?.stop();
    reveal.current = null;
    quiet();
    typed.current = "";
    spoken.current = false;
    spokenPending.current = "";
    follow.current = true;
    log.current = [];
    setMessages([]);
    setHeld(null);
    setDraft("");
    setAnnounced(null);
    setBusy(false);
    setFirst(true);
  }, [quiet]);

  function deleteChat() {
    deleted.current = Date.now();
    changeKept(accountId, { deletedAt: deleted.current, greeted: false });
    wipe();
  }

  // The same chat can be open in another tab, also one that was asleep when the chat was deleted.
  useEffect(() => {
    const check = () => {
      const { deletedAt = 0 } = readKept(accountId);
      if (deletedAt <= deleted.current) return;
      deleted.current = deletedAt;
      wipe();
    };
    window.addEventListener("storage", check);
    window.addEventListener("pageshow", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.removeEventListener("storage", check);
      window.removeEventListener("pageshow", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [accountId, wipe]);

  const greeted = active && first && data !== null;
  useEffect(() => { if (greeted) changeKept(accountId, { greeted: true }); }, [greeted, accountId]);

  // Something chosen on Home or Quizzes opens here already under way.
  useEffect(() => {
    if (!request) return;
    const timer = window.setTimeout(() => void ask(request.ask), 0);
    return () => window.clearTimeout(timer);
    // Only a new request should run, not every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request]);

  useEffect(() => () => { running.current?.abort(); reveal.current?.stop(); }, []);

  // A chat opened in the corner is ready for typing (also after the voice gate closes).
  useEffect(() => {
    if (active && corner && !voiceSetup.blocking) field.current?.focus({ preventScroll: true });
  }, [active, corner, voiceSetup.blocking]);

  // Leaving the chat by any route stops reading aloud and the microphone.
  useEffect(() => active ? quiet : undefined, [active, quiet]);

  useEffect(() => {
    if (busy) return;
    try {
      window.sessionStorage.setItem(storageKey, JSON.stringify({ accountId, messages: messages.slice(-60), held, first } satisfies Saved));
    } catch {
      // The chat still works on this page when storage is full or disabled.
    }
  }, [messages, held, first, busy, accountId]);

  // Keep wheel/trackpad on the chat from moving the homepage underneath (Lenis + corner overlay).
  useEffect(() => {
    const box = frame.current;
    if (!box || !active || voiceSetup.blocking) return;
    const hold = (event: WheelEvent) => {
      if (event.ctrlKey || !event.deltaY) return;
      for (let node = event.target as HTMLElement | null; node && node !== box; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (!/auto|scroll/.test(style.overflowY)) continue;
        const more = event.deltaY < 0
          ? node.scrollTop > 0
          : node.scrollTop + node.clientHeight < node.scrollHeight - 1;
        if (more) return;
      }
      event.preventDefault();
    };
    box.addEventListener("wheel", hold, { passive: false });
    return () => box.removeEventListener("wheel", hold);
  }, [active, corner, voiceSetup.blocking]);

  // A new question goes to the top, and its answer grows into the free space below, so nothing on the screen moves.
  // Only an answer longer than the screen is followed. Its end changes nothing, because the space for the buttons is already there.
  useLayoutEffect(() => {
    const box = scroller.current;
    if (!active || voiceSetup.blocking || !box) {
      opened.current = false;
      return;
    }
    const newest = messages.at(-1);
    // A new or deleted chat starts at its first message.
    if (!newest && !held) box.scrollTop = 0;
    else if (!opened.current) box.scrollTop = follow.current ? box.scrollHeight : box.scrollTop;
    else if (held || (busy && !(atOnce.current && newest?.kind === "reply" && newest.text))) followEnd(box, () => follow.current, calm);
    opened.current = true;
  }, [messages, held, active, busy, calm, voiceSetup.blocking]);

  // The keyboard makes the chat shorter (keyboard.css). The last message stays just above the box.
  useEffect(() => {
    const box = scroller.current;
    if (!active || voiceSetup.blocking || !box) return;
    let height = box.clientHeight;
    const observer = new ResizeObserver(() => {
      // A line more in the box, or the note about the limit, is no reason to move the page.
      const keyboard = Math.abs(box.clientHeight - height) > 100;
      height = box.clientHeight;
      if (keyboard && follow.current && log.current.length > 0) box.scrollTop = box.scrollHeight;
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, [active, voiceSetup.blocking]);

  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (busy || stuck || !draft.trim()) return;
    const text = draft.trim();
    const wasSpoken = spoken.current || voice.listening;
    // Send stops the mic; clear pending so the end-of-listen flush cannot put words back.
    spokenPending.current = "";
    if (voice.listening) voice.quiet();
    spoken.current = false;
    setDraft("");
    void ask(text, { wasSpoken });
  }

  function onKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    submit();
  }

  function speak() {
    typed.current = draft.trim();
    spokenPending.current = "";
    // Start from locale + draft script; on-device LID keeps adapting for Hinglish mid-sentence.
    voice.listen(preferSpokenLanguage(chatLanguage, typed.current));
  }

  function retry(replyId: string) {
    const index = log.current.findIndex(({ id }) => id === replyId);
    const before = log.current[index - 1];
    if (before?.kind !== "user") return;
    void ask(before.text, { retryOf: replyId, ...(before.language && { chosen: { language: before.language, wished: before.wished } }) });
  }

  async function copyText(id: string, text: string, references: Reference[] = []) {
    try {
      await navigator.clipboard.writeText([plainReply(text), ...references.map((item) => item.kind === "link" ? `${item.title}: ${item.url}` : item.title)].join("\n"));
      setCopied(id);
      window.setTimeout(() => setCopied((current) => current === id ? null : current), 2_000);
    } catch {
      // The text can still be selected by hand.
    }
  }

  function sendHeld() {
    if (!held || busy || !connected) return;
    setHeld(null);
    void ask(held.text, { chosen: held.chosen });
  }

  const leave = () => {
    voice.quiet();
    onBack();
  };
  const last = messages.at(-1);
  // A question and its answer stand together. The newest pair is at least as tall as the chat (chat-options.css).
  const exchanges = messages.reduce<Message[][]>((all, message) => {
    if (message.kind === "user" || !all.length) all.push([message]);
    else all[all.length - 1].push(message);
    return all;
  }, []);
  const cause = net !== "online" ? net : !online ? "offline" : topicsTrouble ?? held?.trouble ?? "slow";
  const waitingQuestion = held && <><HeldQuestion text={held.text} lang={tagOf(held.text, held.chosen.language)} connected={connected} busy={busy} copy={words.held} onSend={sendHeld} onRemove={() => setHeld(null)} />{!connected && !(last?.kind === "reply" && last.state === "failed") && <CouldNotLoad small trouble={cause} />}</>;
  // Once the internet is back, a card must not go on saying that there is none.
  const troubleNow = (trouble: Trouble = "slow") => passing(trouble) ? net === "online" && online ? "slow" : net === "online" ? "offline" : net : trouble;
  const micProblem = voice.failed === "offline" || voice.failed === "unreachable" || voice.failed === "server" ? net === "online" ? null : voice.failed : voice.failed;
  const answered = last?.kind === "reply" && Boolean(last.text);
  // The last message the person had in front of them once it was finished.
  const [seen, setSeen] = useState(last?.id);
  if (active && !busy && last?.id !== seen) setSeen(last?.id);
  const work = active ? null : busy ? "thinking" : last?.kind === "reply" && last.state === "done" && last.id !== seen ? "ready" : null;
  useEffect(() => onWork(work), [work, onWork]);
  // The first message stays with the teacher who gave the first answer.
  const opening = messages.find(({ kind }) => kind === "reply");
  const opener = opening ? writerOf(opening) : teacher;
  // Reading an older message of the other teacher aloud does not make this one speak.
  const reader = voice.reading === null ? null : voice.reading === firstId ? opener : writerOf(messages.find(({ id }) => id === voice.reading));
  const speaking = reader === teacher;
  // Mic state uses the waveform in the composer, not "सुन रहे हैं" under the name.
  const mood: SadhuMood = voice.listening ? "listen" : busy ? answered ? "speak" : "think" : speaking ? "speak" : "calm";
  function switchTo(next: Teacher) {
    if (busy) return;
    if (next !== teacher) voice.quiet();
    changeKept(accountId, { teacher: next });
  }
  // The teachers speak only when this is tapped.
  const speaker = (id: string, text: string, language: Locale, who: Teacher) => voice.canRead && (
    <button type="button" className="round-button"
      aria-label={voice.reading === id ? copy.stopListening : copy.listen}
      data-preparing={voice.reading === id && voice.preparing || undefined}
      aria-busy={voice.reading === id && voice.preparing || undefined}
      aria-pressed={voice.reading === id}
      onClick={() => voice.read(id, text, language, who)}><Icon name={voice.reading === id ? "stop" : "sound"} /></button>
  );
  const firstMessage = first && <FirstMessage copy={wordsOf(chatMessages[locale], opener).first} who={opener} name={memory?.callName || name} canSpeak={voice.canListen} ai={data ? data.ai : null} speaking={voice.reading === firstId}
    note={voice.unread === firstId ? copy.noVoice : ""} speaker={(text) => speaker(firstId, text, locale, opener)} />;
  const presence = presenceOf({
    online, failed: lost, loaded: data !== null,
    listening: voice.listening, understanding: voice.understanding,
    busy, writing: answered, speaking,
  });

  if (voiceSetup.blocking) {
    return (
      <section className="companion" data-tone="guide" data-corner={corner || undefined} data-lenis-prevent ref={frame} aria-label={copy.voiceSetup.title}>
        <VoiceSetupScreen
          copy={copy.voiceSetup}
          teacher={teacher}
          progress={voiceSetup.progress}
          error={voiceSetup.error}
          onRetry={voiceSetup.retry}
          onSkip={voiceSetup.skip}
          onBack={leave}
          startedAt={setupStarted.current}
        />
      </section>
    );
  }

  return (
    <section className="companion" data-tone="guide" data-corner={corner || undefined} data-lenis-prevent ref={frame} aria-label={copy.name}
      onKeyDown={(event) => { if (corner && event.key === "Escape" && !(event.target as HTMLElement).closest("dialog, .chat-options[data-open]")) leave(); }}>
      <header className="companion-top">
        {!corner && <button type="button" className="round-button" aria-label={copy.back} onClick={leave}><Icon name="back" /></button>}
        <span className="companion-face"><SadhuJi who={teacher} mood={mood} /></span>
        <div className="companion-title"><h2>{copy.name}<span className="ai-badge">{copy.badge}</span></h2><PresenceLine presence={presence} copy={words.presence} /></div>
        <ChatOptions copy={chat} teacher={teacher} answering={busy} onTeacher={switchTo} length={data?.ai ? answerLength : null} onLength={(next) => { setLength(next); changeKept(accountId, { length: next }); }}
          onMemory={memory ? () => setSheet("memory") : null} privacy={`${signupPolicy[locale].link}#privacy-ai`} canDelete={messages.length > 0 || held !== null} onDelete={() => setSheet("delete")} />
        {corner && <><button type="button" className="round-button" aria-label={copy.expand} onClick={onExpand}><Icon name="expand" /></button>
          <button type="button" className="round-button" aria-label={copy.close} onClick={leave}><Icon name="close" /></button></>}
      </header>

      {/* Background pack warm only. Speak wait uses the speaker-button spinner — no status text. */}
      {warmBanner && !voice.preparing && <VoiceWarmBanner message={warmBanner} fraction={voiceSetup.progress.fraction} />}

      {/* Words appear one by one, so the log itself stays silent. The line at its end tells a screen reader what happened. */}
      <div className="companion-log" ref={scroller} role="log" aria-live="off" aria-busy={busy} tabIndex={0} aria-label={copy.name}
        onWheel={(event) => { if (event.deltaY < 0) follow.current = false; }} onTouchMove={() => { follow.current = false; }} onScroll={(event) => {
          const box = event.currentTarget;
          const below = box.scrollHeight - box.scrollTop - box.clientHeight;
          // Even a small move up means the person is reading there. Back at the end, the page follows the answer again.
          if (box.scrollTop < lastTop.current - 1) follow.current = below < 4;
          else if (below < 80) follow.current = true;
          lastTop.current = box.scrollTop;
        }}>
        {(messages.length > 0 || held) && firstMessage}
        {messages.length === 0 && !held && (
          <div className="companion-welcome">
            <SadhuJi who={teacher} pose="sit" mood={mood === "calm" ? "speak" : mood} />
            {firstMessage || <h3>{fill(copy.welcome, { name: memory?.callName || name })}</h3>}
            {lastTopic ? (
              <div className="resume"><p>{fill(words.resume.text, { topic: lastTopic.title })}</p>
                <button type="button" onClick={() => void ask(fill(words.resume.ask, { topic: lastTopic.title }))}>{words.resume.button}</button></div>
            ) : !first && <p>{copy.intro}</p>}
            <ul className="starters">{copy.starters.slice(0, lastTopic ? 2 : 3).map((starter) => (
              <li key={starter}><button type="button" className="secondary starter" onClick={() => void ask(starter)}>{starter}<Icon name="arrow" /></button></li>
            ))}</ul>
            {memory?.enabled && memory.topics.length > 0 && (
              <button type="button" className="secondary lotus-card" onClick={() => setSheet("memory")}>
                <LearningLotus topics={topics.map(({ id }) => id)} open={memory.topics} />
                <span>{fill(words.lotus.count, { count: memory.topics.length, total: topics.length })}<small>{words.memory.open}</small></span><Icon name="arrow" /></button>
            )}
            {!data && (topicsFailed ? <CouldNotLoad small trouble={topicsTrouble} onRetry={reload} /> : <Loading shape="chips" rows={4} />)}
            {welcomeTopics.length > 0 && (
              <>
                <h4>{copy.more}</h4>
                <ul className="topic-chips">{welcomeTopics.map(({ id, title }) => <li key={id}><button type="button" className="secondary" onClick={() => void ask(title)}>{title}</button></li>)}</ul>
              </>
            )}
          </div>
        )}
        {exchanges.map((exchange) => <div className="exchange" key={exchange[0].id} data-last={exchange.at(-1) === last || undefined}>{exchange.map((message) => {
          const newest = message === last;
          const language = message.language ?? locale;
          if (message.kind === "user") {
            return <div className="turn turn-user" key={message.id}><div className="bubble bubble-user" lang={tagOf(message.text, questionLanguage(message.text) ?? language)}>{message.text}</div><time>{timeText(message.at)}</time></div>;
          }
          return (
            <div className="turn turn-reply" key={message.id}>
              <span className="turn-face" aria-hidden="true"><SadhuJi who={writerOf(message)} close mood={message.state === "waiting" ? message.text ? "speak" : "think" : voice.reading === message.id ? "speak" : "calm"} /></span>
              {message.state === "waiting" && !message.text
                ? <div className="bubble bubble-reply typing"><MalaBeads /></div> : (
                  <div className="bubble bubble-reply" lang={tagOf(message.text, language)} data-state={message.state} data-mode={message.mode}>
                    <Reply text={message.text} />
                    {message.state === "done" && message.references && <References items={message.references} sites={topics.map(({ source }) => source.url)} copy={chatMessages[language].references} locale={locale} accountId={accountId} close={copy.back} />}
                    {message.state === "failed" && (
                      // The button is ours, because a question is sent again only by a tap, never by itself.
                      <CouldNotLoad small sent trouble={troubleNow(message.trouble)} action={newest && <button type="button" className="secondary" onClick={() => retry(message.id)}><Icon name="turn" />{copy.retry}</button>} />
                    )}
                    {/* The row of buttons has its place from the first word on. */}
                    {message.state === "waiting" && <footer />}
                    {message.state === "done" && (
                      <footer lang={tag}>
                        {copied === message.id ? <span className="reply-note" role="status">{copy.copied}</span> : voice.unread === message.id ? <span className="reply-note" role="status">{copy.noVoice}</span> : <time className="reply-note">{timeText(message.at)}</time>}
                        {!otherLanguage(message.text) && speaker(message.id, plainReply(message.text), language, writerOf(message))}
                        {message.mode !== "guard" && <button type="button" className="round-button" aria-label={copied === message.id ? copy.copied : copy.copy} onClick={() => void copyText(message.id, message.text, message.references)}>
                          <Icon name={copied === message.id ? "check" : "copy"} /></button>}
                      </footer>
                    )}
                  </div>
                )}
            </div>
          );
        })}
          {exchange.at(-1) === last && (waitingQuestion || (last?.kind === "reply" && (
            <div className="after-answer">
              {!busy && writerOf(last) !== teacher && <p className="teacher-now" role="status">{chat.now}</p>}
              {canOpen && <AnswerWays copy={teacherMessages[chatLanguage].ways} lang={languages[chatLanguage].tag} onChoose={(question) => void ask(question, { chosen: lastChosen(messages) })} />}
              {followUps.length > 0 && (
                <ul className="topic-chips follow-ups" aria-label={copy.more}>
                  {followUps.slice(0, canOpen ? 2 : 3).map(({ id, title }) => <li key={id}><button type="button" className="secondary" lang={languages[chatLanguage].tag} onClick={() => void ask(title)}>{title}</button></li>)}
                </ul>
              )}
              {!busy && answers.length > 1 && <button type="button" className="auth-link visit-close" onClick={() => setSheet("end")}>{words.end.button}</button>}
            </div>
          )))}
        </div>)}
        {!last && waitingQuestion}
        <p className="sr-only" role="status" lang={announced?.lang}>
          {voice.understanding ? copy.understanding
            : voice.listening ? copy.listening
            : busy && !answered ? copy.thinking
            : announced?.text}
        </p>
      </div>

      {/* Below the chat, so the messages stay where they are when it appears. */}
      {usedUp && data?.resetsAt && <p className="chat-limit" role="status" lang={languages[chatLanguage].tag}><Icon name="clock" />{fill(wordsOf(companionMessages[chatLanguage], teacher).usedUp, { time: timeText(data.resetsAt) })}</p>}
      {mode === "ai" && (data?.remaining ?? 0) <= 3 && data?.resetsAt && (
        <p className="chat-limit" data-low role="status"><Icon name="spark" />{fill(chat.left, { count: data.remaining ?? 0, time: timeText(data.resetsAt) })}</p>
      )}

      <form className="companion-composer" onSubmit={submit}>
        {micProblem && <VoiceProblemLine problem={micProblem} again={voice.canListen} locale={locale} copy={copy} />}
        {voice.understanding && <p className="composer-status" role="status" lang={languages[chatLanguage].tag}>{copy.understanding || copy.preparing}</p>}
        <div className="composer-row" data-listening={voice.listening || undefined} data-understanding={voice.understanding || undefined}>
          {voice.listening && (
            <button type="button" className="round-button" aria-label={copy.close} onClick={() => { spokenPending.current = ""; spoken.current = false; voice.quiet(); setDraft(typed.current); }}><Icon name="close" /></button>
          )}
          <textarea ref={field} rows={1} aria-label={copy.ask} placeholder={copy.ask} maxLength={maxQuestion} value={draft} enterKeyHint="send"
            lang={draft ? tagOf(draft, questionLanguage(draft) ?? locale) : undefined}
            onChange={(event) => {
              const value = event.target.value;
              if (!value.trim()) spoken.current = false;
              // typed.current stays the pre-mic prefix (set when listening starts). Editing mid-listen
              // only updates the draft; the next ASR partial rebuilds from that prefix + spoken text.
              setDraft(value);
            }} onKeyDown={onKey} />
          {voice.listening && (
            <button type="button" className="voice-wave" ref={wave} aria-label={copy.doneSpeaking} title={copy.doneSpeaking} onClick={() => voice.finish()}>
              {[0.45, 0.7, 1, 0.7, 0.45].map((h, index) => (
                <i key={index} style={{ "--i": index, "--h": h } as CSSProperties} />
              ))}
            </button>
          )}
          {voice.listening ? (
            <button type="submit" className="composer-send" aria-label={copy.send} disabled={stuck || !draft.trim()}><Icon name="send" /></button>
          ) : (
            <>
              {voice.canListen && !busy && !voice.understanding && <button type="button" className={draft.trim() ? "round-button" : "composer-send"} aria-label={copy.speak} onClick={speak}><Icon name="mic" /></button>}
              {busy && <button type="button" className="show-all" onClick={() => { atOnce.current = true; reveal.current?.skip(); }}>{chat.showAll}</button>}
              {busy ? <button type="button" className="composer-send" aria-label={copy.stop} onClick={() => { running.current?.abort(); voice.quiet(); }}><Icon name="stop" /></button>
                : (draft.trim() || !voice.canListen || voice.understanding) && <button type="submit" className="composer-send" aria-label={copy.send} disabled={stuck || !draft.trim() || voice.understanding}><Icon name="send" /></button>}
            </>
          )}
        </div>
      </form>

      {voice.refused && <AllowSheet kind="microphone" locale={locale} close={copy.close} onClose={voice.dismiss} onAllowed={() => { voice.dismiss(); speak(); }} />}
      {sheet === "delete" && (
        <DeleteChat copy={chat.confirm} close={copy.close} remembers={Boolean(memory?.enabled && (memory.topics.length || memory.callName))} onDelete={deleteChat} onForgotten={reload} onClose={() => setSheet(null)} />
      )}
      {sheet === "memory" && memory && <MemorySheet saved={memory} topics={topics} copy={words} close={copy.close} onChange={reload} onAsk={(topic) => { setSheet(null); void ask(topic); }} onClose={() => setSheet(null)} />}
      {sheet === "end" && <VisitEnd topics={topics} today={today} locale={locale} copy={words.end} close={copy.close} onClose={() => setSheet(null)} onDone={() => { setSheet(null); leave(); }} />}
    </section>
  );
}
