"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { connectionMessages } from "../_i18n/connection-messages";
import { languageOrder, languages, type Locale } from "../_i18n/messages";
import { Icon } from "./icon";
import { Kamal } from "./kamal";
import { lastFailure, passing, useBack, useFailure, useNet, useWatchNet, type Trouble } from "./net";

// These messages come after something failed in the browser, so the page's own language is always there to read.
export const pageLocale = (): Locale => languageOrder.find((locale) => languages[locale].tag === document.documentElement.lang) ?? "hi";

const pictures = { offline: "offline", unreachable: "offline", server: "cloud", slow: "clock", ended: "lock", denied: "lock", missing: "search", often: "clock", broken: "turn" } as const satisfies Record<Trouble, Parameters<typeof Icon>[0]["name"]>;

// One thin line at the very top while there is no connection. The page moves down for it, so it never covers anything.
export function ConnectionStrip({ locale }: { locale: Locale }) {
  useWatchNet();
  const net = useNet();
  const [before, setBefore] = useState(net);
  const [back, setBack] = useState(false);
  if (before !== net) {
    setBefore(net);
    setBack(net === "online");
  }
  useEffect(() => {
    if (!back) return;
    const timer = window.setTimeout(() => setBack(false), 4_000);
    return () => window.clearTimeout(timer);
  }, [back]);
  const state = net !== "online" ? net : back ? "back" : null;
  useEffect(() => {
    const { dataset } = document.documentElement;
    if (state) dataset.net = state;
    else delete dataset.net;
  }, [state]);
  return <p className="net-strip" role="status">{state && <span key={state}><Icon name={state === "back" ? "check" : pictures[state]} />{connectionMessages[locale].strip[state]}</span>}</p>;
}

// In place of content that could not be loaded. It tries again by itself when the connection returns.
// Without "trouble" it explains the last request that failed, and "children" replaces the words for a fault of the page itself.
// "sent" is for a request that sends something, such as an answer in a quiz.
export function CouldNotLoad({ trouble, sent, onRetry, small, action, children }: { trouble?: Trouble | null; sent?: boolean; onRetry?: () => void; small?: boolean; action?: ReactNode; children?: ReactNode }) {
  const [failure] = useState(() => lastFailure(sent ? "write" : "read"));
  const latest = useFailure(failure);
  const net = useNet();
  const reason = trouble ?? latest ?? (net === "online" ? "broken" : net);
  const locale = pageLocale();
  const text = connectionMessages[locale];
  const { title, body } = text.trouble[reason];
  const [trying, setTrying] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useBack(() => onRetry?.(), passing(reason));
  function retry() {
    onRetry?.();
    // The same message stays if it fails again, so the button shows that something happened.
    setTrying(true);
    timer.current = window.setTimeout(() => setTrying(false), 1_200);
  }
  return (
    <div className="could-not" data-tone="library" data-small={small || undefined} role="alert">
      <span className="could-not-art">{!small && <Kamal mood="sad" />}<span className="feature-icon" data-tone="library"><Icon name={pictures[reason]} /></span></span>
      <div><strong>{title}</strong><p>{reason === "broken" && children ? children : body}</p></div>
      {(onRetry || action) && <div className="form-actions">
        {onRetry && reason !== "denied" && reason !== "missing" && <button type="button" className="secondary" aria-busy={trying} disabled={trying} onClick={retry}><Icon name="turn" />{trying ? text.trying : text.retry}</button>}
        {action}
      </div>}
    </div>
  );
}

// The words after a button that did not work. Goes inside the alert that is already there, around its usual text.
// "only" is for a line that can also show other problems: just this text is explained further.
// "whole" is for text that already says what was saved and what was not. It only gets the reason in front.
export function Unsaved({ children, only, whole }: { children: ReactNode; only?: string; whole?: boolean }) {
  const [failure] = useState(() => lastFailure("write"));
  const reason = useFailure(failure);
  const text = connectionMessages[pageLocale()];
  if (only !== undefined && children !== only) return children;
  if (reason === "ended" || reason === "denied" || reason === "often") return `${text.trouble[reason].title}${pageLocale() === "hi" ? "।" : "."} ${text.trouble[reason].body}`;
  if (reason !== "offline" && reason !== "unreachable" && reason !== "server" && reason !== "slow") return children;
  if (whole) return <>{text.why[reason]} {children}</>;
  return text.unsaved.replace("{why}", text.why[reason]);
}
