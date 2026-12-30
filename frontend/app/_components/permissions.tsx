"use client";

import { useEffect, useState } from "react";
import { placeMessages } from "../_i18n/place-messages";
import type { Locale } from "../_i18n/messages";
import { AllowSheet } from "./allow-sheet";
import { askAccess, permissionNames, readAccess, readStorage, type Access, type PermissionKind } from "./device-access";
import { Icon, type IconName } from "./icon";

const looks: Record<PermissionKind, [IconName, string]> = { location: ["pin", "home"], microphone: ["mic", "guide"], notifications: ["bell", "quizzes"] };

export function useAccess(active: boolean) {
  const [access, setAccess] = useState<Partial<Record<PermissionKind, Access>>>({});

  // Read again when the person comes back from the phone's own settings.
  useEffect(() => {
    if (!active) return;
    let current = true;
    const refresh = () => void Promise.all(permissionNames.map(async (kind) => [kind, await readAccess(kind)] as const))
      .then((entries) => { if (current) setAccess(Object.fromEntries(entries)); });
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      current = false;
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [active]);
  return [access, setAccess] as const;
}

// What this device allows, with a button for each permission that is missing.
export function Permissions({ locale, close, state: [access, setAccess] }: { locale: Locale; close: string; state: ReturnType<typeof useAccess> }) {
  const text = placeMessages[locale].permissions;
  const [asking, setAsking] = useState<PermissionKind | null>(null);
  const [helping, setHelping] = useState<PermissionKind | null>(null);
  const [storage, setStorage] = useState<Awaited<ReturnType<typeof readStorage>> | null>(null);
  useEffect(() => { void readStorage().then(setStorage); }, []);

  async function ask(kind: PermissionKind) {
    setAsking(kind);
    const next = await askAccess(kind);
    setAccess((all) => ({ ...all, [kind]: next }));
    setAsking(null);
  }

  return (
    <>
    <ul className="link-list">
      {permissionNames.map((kind) => {
        const state = access[kind];
        return (
          <li key={kind}>
            <div className="link-row">
              <span className="feature-icon" data-tone={looks[kind][1]}><Icon name={looks[kind][0]} /></span>
              <span className="row-text">{text.names[kind]}<small>{state && state !== "ask" ? text.states[state] : text.why[kind]}{state && state !== "ask" && state !== "allowed" && `. ${text.instead[kind]}`}</small></span>
              {state === "ask" && <button type="button" className="secondary" disabled={asking !== null} aria-label={`${text.allow}: ${text.names[kind]}`} onClick={() => void ask(kind)}>{text.allow}</button>}
              {state === "blocked" && <button type="button" className="secondary" aria-label={`${text.how}: ${text.names[kind]}`} onClick={() => setHelping(kind)}>{text.how}</button>}
              {state === "allowed" && <Icon name="check" />}
            </div>
          </li>
        );
      })}
      <li><div className="link-row"><span className="feature-icon" data-tone="profile"><Icon name="camera" /></span><span className="row-text">{text.camera.name}<small>{text.camera.hint}</small></span></div></li>
      <li><div className="link-row"><span className="feature-icon" data-tone="library"><Icon name="download" /></span><span className="row-text">{text.storage.name}<small>{storage ? text.storage[storage] : text.storage.maybe}</small></span>{storage === "safe" && <Icon name="check" />}</div></li>
    </ul>
    {helping && <AllowSheet kind={helping} locale={locale} close={close} onClose={() => setHelping(null)} onAllowed={() => {
      setAccess((all) => ({ ...all, [helping]: "allowed" }));
      setHelping(null);
    }} />}
    </>
  );
}
