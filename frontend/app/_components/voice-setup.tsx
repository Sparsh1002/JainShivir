"use client";

import type { CompanionMessages } from "../_i18n/companion-messages";
import { Icon } from "./icon";
import type { VoiceProgress } from "../_voice/progress";
import { SadhuJi, type SadhuMood } from "./sadhu";
import type { Teacher } from "./teacher";

export type VoiceSetupCopy = CompanionMessages["voiceSetup"];

function formatBytes(n: number) {
  if (n < 1_000_000) return `${Math.max(0, Math.round(n / 1_000))} KB`;
  return `${(n / 1_000_000).toFixed(1)} MB`;
}

function etaLabel(copy: VoiceSetupCopy, loaded: number, total: number, startedAt: number) {
  if (!total || loaded < 50_000) return copy.wait;
  const elapsed = (performance.now() - startedAt) / 1000;
  if (elapsed < 1.5) return copy.wait;
  const rate = loaded / elapsed;
  const left = Math.max(0, (total - loaded) / Math.max(rate, 1));
  if (left < 8) return copy.almost;
  if (left < 45) return copy.aboutHalf;
  return copy.aboutMinute;
}

export function VoiceSetupScreen({
  copy, teacher, progress, error, onRetry, onSkip, onBack, startedAt,
}: {
  copy: VoiceSetupCopy;
  teacher: Teacher;
  progress: VoiceProgress;
  error: string | null;
  onRetry: () => void;
  onSkip: () => void;
  onBack?: () => void;
  startedAt: number;
}) {
  const pct = Math.round(100 * Math.min(1, Math.max(0, progress.fraction)));
  const mood: SadhuMood = error ? "calm" : progress.stage === "ready" ? "speak" : "think";
  const status = error ? copy.failed
    : progress.stage === "checking" ? copy.checking
    : progress.stage === "loading" ? copy.loading
    : progress.stage === "ready" ? copy.done
    : copy.downloading;
  const hint = error ? copy.failedHint
    : progress.detail || etaLabel(copy, progress.loaded, progress.total, startedAt);

  return (
    <div className="voice-setup" role="status" aria-live="polite" aria-busy={!error && progress.stage !== "ready"}>
      {onBack && (
        <button type="button" className="round-button voice-setup-back" aria-label={copy.back} onClick={onBack}>
          <Icon name="back" />
        </button>
      )}
      <div className="voice-setup-orb" aria-hidden="true">
        <span className="voice-setup-ring" data-spin={!error || undefined} />
        <span className="voice-setup-ring voice-setup-ring-2" data-spin={!error || undefined} />
        <SadhuJi who={teacher} pose="sit" mood={mood} />
      </div>
      <h2 className="voice-setup-title">{copy.title}</h2>
      <p className="voice-setup-lead">{copy.lead}</p>

      <div className="voice-setup-meter">
        <div className="voice-setup-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={status}>
          <i style={{ width: `${pct}%` }} />
        </div>
        <div className="voice-setup-meta">
          <strong>{status}</strong>
          <span>{pct}%</span>
        </div>
        {progress.total > 0 && !error && (
          <p className="voice-setup-bytes">{formatBytes(progress.loaded)} / {formatBytes(progress.total)}</p>
        )}
        <p className="voice-setup-detail">{hint}</p>
      </div>

      <ul className="voice-setup-steps" aria-hidden="true">
        <li data-on={progress.stage !== "idle" || undefined}>{copy.stepCheck}</li>
        <li data-on={["downloading", "loading", "ready"].includes(progress.stage) || undefined}>{copy.stepDownload}</li>
        <li data-on={["loading", "ready"].includes(progress.stage) || undefined}>{copy.stepLoad}</li>
        <li data-on={progress.stage === "ready" || undefined}>{copy.stepOpen}</li>
      </ul>

      <div className="voice-setup-actions">
        {error && <button type="button" className="primary" onClick={onRetry}>{copy.retry}</button>}
        <button type="button" className="secondary" onClick={onSkip}>{copy.skip}</button>
      </div>
    </div>
  );
}
