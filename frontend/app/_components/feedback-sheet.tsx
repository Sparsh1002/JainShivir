"use client";

import { useRef, useState, type FormEvent } from "react";
import { feedbackMessages } from "../_i18n/feedback-messages";
import type { Locale } from "../_i18n/messages";
import { draftIssue, emptyDraft, feedbackCategories, keepDraft, longest, messageLength, readDraft, type FeedbackCategory, type FeedbackDraft } from "./feedback-draft";
import { Icon, type IconName } from "./icon";
import { Kamal } from "./kamal";
import { fill, send } from "./resource";
import { Sheet } from "./sheet";
import { feedbackContext } from "./track";
import { Unsaved } from "./trouble";

export const feedbackLooks: Record<FeedbackCategory, [IconName, string]> = {
  broken: ["rescue", "family"], idea: ["spark", "home"], content: ["letters", "quizzes"], sound: ["sound", "library"], account: ["lock", "shivir"], other: ["chat", "guide"],
};
type Problem = "category" | "short" | "long" | "often" | "refused" | "failed";
// The counter would only distract while there is plenty of room.
const countFrom = longest - 150;

export function FeedbackSheet({ accountId, locale, close, onClose }: { accountId: string; locale: Locale; close: string; onClose: () => void }) {
  const text = feedbackMessages[locale];
  const [draft, setDraft] = useState(() => readDraft(accountId));
  // As it was when the sheet opened. A failed try to send must not take the place of the error that brought the person here.
  const [context] = useState(feedbackContext);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [sent, setSent] = useState(false);
  const busy = useRef(false);
  const left = longest - messageLength(draft.message);

  function keep(next: FeedbackDraft) {
    setDraft(next);
    keepDraft(accountId, next);
  }
  // Another text is another message, also when the first one arrived and only its answer got lost.
  const change = (part: Partial<FeedbackDraft>) => {
    keep({ ...draft, ...part, id: null });
    setProblem(null);
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy.current) return;
    const issue = draftIssue(draft);
    if (issue) return setProblem(issue);
    busy.current = true;
    setSending(true);
    setProblem(null);
    const id = draft.id ?? crypto.randomUUID();
    keep({ ...draft, id });
    const { ok, status, data } = await send<{ error?: string }>("/feedback", {
      id, category: draft.category, message: draft.message, ...context, locale, theme: document.documentElement.dataset.theme === "dark" ? "dark" : "light",
    });
    busy.current = false;
    setSending(false);
    if (ok) {
      // The sheet may have been closed and opened again in between, with a new text in it.
      if (readDraft(accountId).id === id) keep(emptyDraft);
      setSent(true);
    } else setProblem(data?.error === "too_much_feedback" ? "often" : status === 400 || status === 413 ? "refused" : "failed");
  }

  if (sent) return (
    <Sheet title={text.thanks} close={close} onClose={onClose}>
      <div className="empty" role="status"><Kamal mood="happy" /><p>{text.thanksText}</p></div>
      <div className="sheet-actions"><button type="button" onClick={onClose}>{text.done}</button></div>
    </Sheet>
  );
  return (
    <Sheet title={text.open} close={close} onClose={onClose}>
      <form className="sheet-form" noValidate onSubmit={(event) => void submit(event)}>
        <fieldset className="type-cards feedback-kinds" aria-describedby={problem === "category" ? "feedback-problem" : undefined}><legend>{text.category}</legend>
          {feedbackCategories.map((name) => (
            <label key={name} data-tone={feedbackLooks[name][1]}>
              <input type="radio" name="feedback-category" checked={draft.category === name} disabled={sending} onChange={() => change({ category: name })} />
              <span className="feature-icon"><Icon name={feedbackLooks[name][0]} /></span>
              <span className="row-text">{text.categories[name]}</span>
            </label>
          ))}
        </fieldset>
        <div className="form-field">
          <label htmlFor="feedback-message">{text.message}</label>
          <textarea id="feedback-message" rows={5} placeholder={text.placeholder} aria-describedby="feedback-hint" aria-invalid={problem === "short" || problem === "long" || undefined}
            value={draft.message} readOnly={sending} onChange={(event) => change({ message: event.target.value })} />
          <p className="auth-hint field-foot" id="feedback-hint"><span>{text.secrets}</span>
            {left <= longest - countFrom && <span data-over={left < 0 || undefined}>{fill(left < 0 ? text.over : text.left, { count: Math.abs(left) })}</span>}</p>
        </div>
        <p className="group-note feedback-sent"><Icon name="info" />{context.requestId ? text.sentError : text.sent}</p>
        {problem && <p role="alert" id="feedback-problem">{problem === "failed" ? <Unsaved>{text.problems.failed}</Unsaved> : text.problems[problem]}</p>}
        <div className="sheet-actions">
          <button type="submit" aria-busy={sending} disabled={sending}><Icon name={problem === "failed" ? "turn" : "send"} />{sending ? text.sending : problem === "failed" ? text.again : text.submit}</button>
        </div>
      </form>
    </Sheet>
  );
}
