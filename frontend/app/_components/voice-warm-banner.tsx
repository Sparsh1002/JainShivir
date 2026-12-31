"use client";

import { Icon } from "./icon";

export { voiceWarmMessage } from "./voice-warm";

export function VoiceWarmBanner({
  message,
  fraction,
}: {
  message: string;
  fraction?: number;
}) {
  const pct = Math.round(100 * Math.min(1, Math.max(0, fraction ?? 0)));
  return (
    <p className="voice-warm-banner" role="status" aria-live="polite">
      <span className="voice-warm-spin" aria-hidden="true" />
      <Icon name="sound" />
      <span className="voice-warm-text">{message}</span>
      {pct > 0 && pct < 100 && <span className="voice-warm-pct">{pct}%</span>}
    </p>
  );
}
