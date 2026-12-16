"use client";

import { useState } from "react";
import type { AuthMessages } from "../_i18n/auth-messages";

export function DemoOtpFile({ id, challenge, copy }: { id?: string; challenge: string; copy: AuthMessages }) {
  const [status, setStatus] = useState<"otpPathCopied" | "otpPathCopyFailed" | null>(null);
  const path = `backend/.local-otp/${challenge}.txt`;

  async function copyPath() {
    try {
      await navigator.clipboard.writeText(path);
      setStatus("otpPathCopied");
    } catch {
      setStatus("otpPathCopyFailed");
    }
  }

  return (
    <div className="otp-instructions">
      <p id={id}>{copy.demoOutbox}<code>{path}</code></p>
      <button type="button" className="auth-link" onClick={() => void copyPath()}>{copy.copyOtpPath}</button>
      {status && <p role="status">{copy[status]}</p>}
    </div>
  );
}
