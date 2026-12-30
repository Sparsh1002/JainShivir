"use client";

import { useId, useRef } from "react";
import type { SignupPolicyCopy } from "../_i18n/signup-policy";

export function PrivacyNotice({ copy, close }: { copy: SignupPolicyCopy; close: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();

  return (
    <>
      <button type="button" className="auth-link" onClick={() => dialog.current?.showModal()}>{copy.privacy}</button>
      <dialog ref={dialog} className="auth-dialog" aria-labelledby={heading}>
        <h2 id={heading}>{copy.privacy}</h2>
        <p>{copy.notice}</p>
        {/* A new tab, so the half-filled form is not lost. */}
        <p><a href={copy.link} target="_blank" rel="noopener">{copy.more}</a></p>
        <button type="button" className="secondary" onClick={() => dialog.current?.close()}>{close}</button>
      </dialog>
    </>
  );
}
