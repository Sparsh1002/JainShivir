"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { DailyMessages } from "../_i18n/daily-messages";
import type { Locale } from "../_i18n/messages";
import { navkar } from "../_i18n/navkar";
import { Icon } from "./icon";
import { onNet, netNow } from "./net";
import { recordingOf } from "./speech";
import { ConnectionStrip } from "./trouble";

type InstallEvent = Event & { prompt: () => Promise<unknown> };

const listeners = new Set<() => void>();
const tell = () => listeners.forEach((listener) => listener());
let offer: InstallEvent | null = null;
let installed = false;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

// How often an app that stays open looks for a new version.
const lookEvery = 60 * 60 * 1000;

// On every page: lets the app open without internet, says when there is none, and keeps the browser's offer to install for Settings.
export function AppShell({ locale }: { locale: Locale }) {
  useEffect(() => {
    const onOffer = (event: Event) => {
      event.preventDefault();
      offer = event as InstallEvent;
      tell();
    };
    const onInstalled = () => {
      offer = null;
      installed = true;
      tell();
    };
    window.addEventListener("beforeinstallprompt", onOffer);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onOffer);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    let looked = 0;
    // The worker keeps the whole app by itself, one complete version at a time. A phone that was offline looks again when it is back.
    async function ready() {
      if (document.visibilityState !== "visible" || netNow() !== "online" || Date.now() - looked < lookEvery) return;
      const first = !looked;
      looked = Date.now();
      try {
        const registration = await navigator.serviceWorker.register("/reminders-worker.js", { updateViaCache: "none" });
        if (!first) await registration.update();
        const { active } = await navigator.serviceWorker.ready;
        // The Navkar Mantra in both voices plays without internet too.
        active?.postMessage({ keep: (["woman", "man"] as const).map((speaker) => recordingOf(navkar, speaker)) });
      } catch {
        // The app works without it, but only with internet.
        looked = 0;
      }
    }
    const look = () => void ready();
    look();
    const stop = onNet(look);
    document.addEventListener("visibilitychange", look);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", look);
    };
  }, []);

  return <ConnectionStrip locale={locale} />;
}

function installState() {
  if (installed || window.matchMedia("(display-mode: standalone)").matches || "standalone" in navigator && navigator.standalone === true) return "done";
  if (offer) return "offer";
  // iPhones and iPads never offer it. The person adds the app from the Share menu.
  return /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) ? "share" : "none";
}

// The last row of Settings. Nothing shows where the app is already installed or cannot be.
export function InstallCard({ copy }: { copy: DailyMessages["install"] }) {
  const state = useSyncExternalStore(subscribe, installState, () => "none");
  if (state !== "offer" && state !== "share") return null;
  async function install() {
    const event = offer;
    // One offer can be used only once.
    offer = null;
    await event?.prompt();
    tell();
  }
  return (
    <li>
      <div className="link-row">
        <span className="feature-icon" data-tone="home"><Icon name="phone" /></span>
        <span className="row-text">{copy.label}{state === "share" && <small>{copy.share}</small>}</span>
        {state === "offer" && <button type="button" className="secondary" onClick={() => void install()}>{copy.button}</button>}
      </div>
    </li>
  );
}
