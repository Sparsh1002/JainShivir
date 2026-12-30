"use client";

import { useEffect, useState } from "react";
import type { AccountMessages } from "../_i18n/account-messages";
import type { LearningMessages } from "../_i18n/learning-messages";
import { connectionMessages } from "../_i18n/connection-messages";
import type { Locale } from "../_i18n/messages";
import { useBack } from "./net";
import { send } from "./resource";
import { SwitchRow } from "./switch-row";
import { Unsaved } from "./trouble";

type Status = "hidden" | "off" | "on" | "blocked";

function keyBytes(base64url: string) {
  const text = window.atob(base64url.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(text, (char) => char.charCodeAt(0));
}

async function currentSubscription() {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return null;
  return await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription() ?? null;
}

function saveSubscription(subscription: PushSubscription, locale: string) {
  const { keys } = subscription.toJSON();
  return send("/reminders/subscribe", { endpoint: subscription.endpoint, p256dh: keys?.p256dh, auth: keys?.auth, locale });
}

export async function stopReminders() {
  try {
    const subscription = await currentSubscription();
    if (!subscription) return;
    await send("/reminders/unsubscribe", { endpoint: subscription.endpoint });
    await subscription.unsubscribe();
  } catch {
    // Signing out must work even when the browser's push service does not.
  }
}

// Shown only when this server can send reminders and this browser can receive them.
export function QuizReminders({ copy, locale, row, onStatus }: {
  copy: LearningMessages["quiz"]; locale: string; row?: AccountMessages["reminders"]; onStatus?: (status: Status) => void;
}) {
  const [status, setShown] = useState<Status>("hidden");
  const [publicKey, setPublicKey] = useState("");
  const [working, setWorking] = useState(false);
  const [failed, setFailed] = useState(false);
  const [round, setRound] = useState(0);
  const pageCopy = connectionMessages[locale as Locale].trouble.broken.body;
  // Opened without internet, it can only find out later whether reminders are possible.
  useBack(() => setRound((value) => value + 1), status === "hidden");
  function setStatus(next: Status) {
    setShown(next);
    onStatus?.(next);
  }

  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) return;
    let current = true;
    void (async () => {
      const { data } = await send<{ publicKey: string | null }>("/reminders", undefined, "GET");
      if (!data?.publicKey) return;
      const subscription = await currentSubscription();
      // After a session ends, someone else may sign in here. Saving again ties this device to them, in their language.
      const saved = subscription && Notification.permission === "granted" && (await saveSubscription(subscription, locale)).ok;
      if (!current) return;
      setPublicKey(data.publicKey);
      setStatus(Notification.permission === "denied" ? "blocked" : saved ? "on" : "off");
    })().catch(() => {});
    return () => { current = false; };
    // The status is reported once for each language, not whenever the parent draws again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locale, round]);

  async function toggle() {
    setWorking(true);
    setFailed(false);
    try {
      if (status === "on") {
        await stopReminders();
        setStatus("off");
        return;
      }
      if (await Notification.requestPermission() !== "granted") {
        setStatus(Notification.permission === "denied" ? "blocked" : "off");
        return;
      }
      await navigator.serviceWorker.register("/reminders-worker.js");
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
      const { ok } = await saveSubscription(subscription, locale);
      if (!ok) await subscription.unsubscribe();
      setStatus(ok ? "on" : "off");
      setFailed(!ok);
    } catch {
      setStatus("off");
      setFailed(true);
    } finally {
      setWorking(false);
    }
  }

  if (status === "hidden") return null;
  if (row) {
    return (
      <>
        <ul className="link-list">
          <SwitchRow icon="bell" tone="quizzes" label={row.label} hint={status === "blocked" ? copy.remindBlocked : status === "on" ? row.on : row.off}
            checked={status === "on"} disabled={working || status === "blocked"} onToggle={() => void toggle()} />
        </ul>
        {failed && <p className="inline-notice" role="alert"><Unsaved>{pageCopy}</Unsaved></p>}
      </>
    );
  }
  if (status === "blocked") return <p>{copy.remindBlocked}</p>;
  return (
    <>
      <button type="button" className="secondary" aria-busy={working} disabled={working} title={status === "on" ? copy.remindOn : undefined} onClick={() => void toggle()}>
        {status === "on" ? copy.stopReminders : copy.remind}
      </button>
      {failed && <p role="alert"><Unsaved>{pageCopy}</Unsaved></p>}
    </>
  );
}
