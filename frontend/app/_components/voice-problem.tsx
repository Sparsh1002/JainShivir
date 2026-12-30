import type { CompanionMessages } from "../_i18n/companion-messages";
import { connectionMessages } from "../_i18n/connection-messages";
import type { Locale } from "../_i18n/messages";
import { placeMessages } from "../_i18n/place-messages";
import type { VoiceProblem } from "./use-voice";

// Why speaking a question did not work, in one line above the box. Typing is always possible.
// "again" is whether there is still a way to listen.
export function VoiceProblemLine({ problem, again, locale, copy }: { problem: VoiceProblem; again: boolean; locale: Locale; copy: CompanionMessages }) {
  const { trouble, why } = connectionMessages[locale];
  const { names, states, instead } = placeMessages[locale].permissions;
  const end = locale === "hi" ? "।" : ".";
  function text() {
    if (problem === "unheard") return copy.noSpeech;
    if (problem === "off") return again ? copy.sayAgain : instead.microphone;
    if (problem === "missing") return `${names.microphone}: ${states.missing}${end} ${instead.microphone}`;
    if (problem === "often" || problem === "ended" || problem === "denied" || problem === "broken") return `${trouble[problem].title}${end} ${trouble[problem].body}`;
    return `${why[problem]} ${instead.microphone}`;
  }
  return <p role="alert">{text()}</p>;
}
