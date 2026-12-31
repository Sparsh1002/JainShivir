import type { CompanionMessages } from "../_i18n/companion-messages";
import type { VoiceProgress } from "../_voice/progress";

/** Compact in-chat status while Mithi/ASR models download or boot after Skip. */
export function voiceWarmMessage(
  progress: VoiceProgress,
  copy: Pick<CompanionMessages, "voiceWarm" | "preparing">,
): string | null {
  if (progress.stage === "idle" || progress.stage === "ready" || progress.stage === "error") return null;
  if (progress.stage === "loading") return copy.voiceWarm.loading;
  if (progress.stage === "checking") return copy.voiceWarm.readySoon;
  if (progress.stage === "downloading") return copy.voiceWarm.banner;
  return copy.preparing;
}
