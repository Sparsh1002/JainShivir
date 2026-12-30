"use client";

import { forwardRef, useEffect, useId, useImperativeHandle, useRef, type ClipboardEvent, type KeyboardEvent } from "react";
import { isCompleteOtp, normalizeOtp } from "./account-flow";

const length = 6;

export type OtpBoxesHandle = { focus: () => void };

type Props = {
  id?: string;
  name?: string;
  label: string;
  value: string;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
  autoFocus?: boolean;
  enterKeyHint?: "go" | "done" | "enter" | "next" | "search" | "send";
  onChange: (value: string) => void;
  onComplete?: (value: string) => void;
};

// Six digit boxes with SMS autofill (Web OTP + one-time-code) and careful backspace / paste.
export const OtpBoxes = forwardRef<OtpBoxesHandle, Props>(function OtpBoxes({
  id, name = "code", label, value, disabled, invalid, describedBy, autoFocus, enterKeyHint = "go", onChange, onComplete,
}, ref) {
  const fallbackId = useId();
  const fieldId = id ?? fallbackId;
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length }, (_, index) => value[index] ?? "");

  useImperativeHandle(ref, () => ({
    focus: () => {
      const spot = Math.min(value.length, length - 1);
      boxes.current[spot]?.focus();
      boxes.current[spot]?.select();
    },
  }));

  const onChangeRef = useRef(onChange);
  const onCompleteRef = useRef(onComplete);
  onChangeRef.current = onChange;
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (disabled || typeof window === "undefined" || !("OTPCredential" in window)) return;
    const abort = new AbortController();
    void navigator.credentials
      .get({ otp: { transport: ["sms"] }, signal: abort.signal } as CredentialRequestOptions)
      .then((credential) => {
        const code = credential && "code" in credential ? normalizeOtp(String((credential as { code: string }).code)) : "";
        if (!isCompleteOtp(code)) return;
        onChangeRef.current(code);
        onCompleteRef.current?.(code);
      })
      .catch(() => undefined);
    return () => abort.abort();
  }, [disabled]);

  function write(next: string, focusAt?: number) {
    const code = normalizeOtp(next);
    onChange(code);
    if (focusAt !== undefined) {
      const spot = Math.max(0, Math.min(focusAt, length - 1));
      queueMicrotask(() => {
        boxes.current[spot]?.focus();
        boxes.current[spot]?.select();
      });
    }
    if (isCompleteOtp(code)) onComplete?.(code);
  }

  function onBoxInput(index: number, raw: string) {
    const typed = normalizeOtp(raw);
    if (!typed) {
      write(`${value.slice(0, index)}${value.slice(index + 1)}`, index);
      return;
    }
    if (typed.length > 1) {
      write(`${value.slice(0, index)}${typed}`, index + typed.length);
      return;
    }
    write(`${value.slice(0, index)}${typed}${value.slice(index + 1)}`, index + 1);
  }

  function onKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace") {
      event.preventDefault();
      if (digits[index]) write(`${value.slice(0, index)}${value.slice(index + 1)}`, index);
      else if (index > 0) write(`${value.slice(0, index - 1)}${value.slice(index)}`, index - 1);
      return;
    }
    if (event.key === "Delete") {
      event.preventDefault();
      if (digits[index]) write(`${value.slice(0, index)}${value.slice(index + 1)}`, index);
      return;
    }
    if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      boxes.current[index - 1]?.focus();
      boxes.current[index - 1]?.select();
      return;
    }
    if (event.key === "ArrowRight" && index < length - 1) {
      event.preventDefault();
      boxes.current[index + 1]?.focus();
      boxes.current[index + 1]?.select();
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      boxes.current[0]?.focus();
      boxes.current[0]?.select();
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      const spot = Math.min(value.length, length - 1);
      boxes.current[spot]?.focus();
      boxes.current[spot]?.select();
    }
  }

  function onPaste(index: number, event: ClipboardEvent<HTMLInputElement>) {
    const pasted = normalizeOtp(event.clipboardData.getData("text"));
    if (!pasted) return;
    event.preventDefault();
    write(`${value.slice(0, index)}${pasted}`, index + pasted.length);
  }

  return (
    <div className="form-field otp-field">
      <label htmlFor={`${fieldId}-0`}>{label}</label>
      <input type="hidden" name={name} value={value} />
      <div className="otp-boxes" role="group" aria-label={label} aria-describedby={describedBy} aria-invalid={invalid || undefined}>
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(node) => { boxes.current[index] = node; }}
            id={`${fieldId}-${index}`}
            className="otp-box"
            type="text"
            inputMode="numeric"
            autoComplete={index === 0 ? "one-time-code" : "off"}
            enterKeyHint={enterKeyHint}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            dir="ltr"
            maxLength={index === 0 ? length : 1}
            pattern="[0-9]*"
            aria-label={`${label} ${index + 1}`}
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            value={digit}
            readOnly={disabled}
            autoFocus={autoFocus && index === 0}
            required={index === 0}
            onFocus={(event) => event.currentTarget.select()}
            onChange={(event) => onBoxInput(index, event.currentTarget.value)}
            onKeyDown={(event) => onKeyDown(index, event)}
            onPaste={(event) => onPaste(index, event)}
          />
        ))}
      </div>
    </div>
  );
});
