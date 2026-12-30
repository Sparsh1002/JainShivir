"use client";

import { useEffect, useEffectEvent, useState } from "react";
import type { Locale } from "../_i18n/messages";
import { placeMessages } from "../_i18n/place-messages";
import { askAccess, readAccess, thisDevice, watchAccess, type Access, type PermissionKind } from "./device-access";
import { Icon } from "./icon";
import { fill } from "./resource";
import { Sheet } from "./sheet";

// Asks again for a permission the app was refused. A web page cannot undo a block by itself, so then it shows the exact steps
// for this phone or computer, and goes on by itself as soon as the permission is there.
export function AllowSheet({ kind, locale, close, onAllowed, onClose }: { kind: PermissionKind; locale: Locale; close: string; onAllowed: () => void; onClose: () => void }) {
  const text = placeMessages[locale].permissions;
  const [access, setAccess] = useState<Access | null>(null);
  const [asking, setAsking] = useState(false);
  const name = text.names[kind];

  const see = useEffectEvent((next: Access) => {
    setAccess(next);
    if (next === "allowed") onAllowed();
  });

  useEffect(() => {
    let current = true;
    const check = () => void readAccess(kind).then((next) => { if (current) see(next); });
    check();
    // Changed in the browser's own menu, or in the phone's settings before coming back.
    const stop = watchAccess(kind, check);
    return () => {
      current = false;
      stop();
    };
  }, [kind]);

  async function ask() {
    setAsking(true);
    const next = await askAccess(kind);
    setAsking(false);
    setAccess(next);
    if (next === "allowed") onAllowed();
  }

  return (
    <Sheet title={fill(text.needed, { name })} close={close} onClose={onClose}>
      <p>{text.why[kind]}</p>
      {access === "blocked" && (
        <>
          <p>{text.blockedWhy}</p>
          <ol className="allow-steps">{text.steps[thisDevice()].map((step) => <li key={step}>{fill(step, { name })}</li>)}</ol>
          <button type="button" className="gold" disabled={asking} onClick={() => void ask()}>{text.again}</button>
          <p className="field-hint">{text.auto}</p>
        </>
      )}
      {access === "ask" && <><p>{fill(text.askHint, { name })}</p><button type="button" className="gold" disabled={asking} onClick={() => void ask()}>{text.allow}</button></>}
      {(access === "insecure" || access === "missing") && <p role="status">{text.states[access]}</p>}
      {access && access !== "ask" && access !== "allowed" && <p className="instead" data-tone="library"><Icon name="info" /><span>{text.instead[kind]}</span></p>}
    </Sheet>
  );
}
