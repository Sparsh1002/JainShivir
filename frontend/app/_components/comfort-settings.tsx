"use client";

import type { DailyMessages } from "../_i18n/daily-messages";
import type { ExtraMessages } from "../_i18n/extra-messages";
import type { Locale } from "../_i18n/messages";
import { dailyMessages } from "../_i18n/daily-messages";
import { extraMessages } from "../_i18n/extra-messages";
import { playMusic, stopMusic } from "./ambience";
import { backgrounds, firstPages, homeCards, musicChoices, speeds, textSizes } from "./device-boot";
import { changePreferences, useDevicePreferences } from "./device-preferences";
import { buzz, play } from "./feedback";
import { Icon, type IconName } from "./icon";
import { fill } from "./resource";
import { readAloud, useVoices } from "./speech";
import { SwitchRow } from "./switch-row";
import { indianVoices } from "./voices";

export function TextSizePicker({ copy }: { copy: ExtraMessages["comfort"] }) {
  const { textSize, contrast } = useDevicePreferences();
  return (
    <>
    <fieldset className="theme-picker">
      <legend className="preference-label">{copy.textSize}</legend>
      <div className="theme-options text-sizes">
        {textSizes.map((size) => (
          <label key={size}>
            <input type="radio" name="text-size" value={size} checked={textSize === size} onChange={() => changePreferences({ textSize: size })} />
            <span data-size={size}><svg viewBox="0 0 48 34" aria-hidden="true"><text className="scene-letter" x="24" y="27" textAnchor="middle">{copy.letter}</text></svg>{copy.sizes[size]}</span>
          </label>
        ))}
      </div>
    </fieldset>
    <ul className="link-list">
      <SwitchRow icon="glasses" tone="guide" {...copy.contrast} checked={contrast === "clear"} onToggle={() => changePreferences({ contrast: contrast === "clear" ? "normal" : "clear" })} />
    </ul>
    </>
  );
}

// Choosing one plays it, so the person hears what they picked.
export function MusicPicker({ copy }: { copy: ExtraMessages["comfort"] }) {
  const { music } = useDevicePreferences();
  return (
    <fieldset className="theme-picker">
      <legend className="preference-label">{copy.music.label}</legend>
      <div className="theme-options">
        {musicChoices.map((choice) => (
          <label key={choice}>
            <input type="radio" name="opening-music" value={choice} checked={music === choice} onChange={() => { changePreferences({ music: choice }); playMusic(choice); }} />
            <span>{copy.music[choice]}</span>
          </label>
        ))}
      </div>
      <p className="role-hint">{copy.music.hint}</p>
    </fieldset>
  );
}

export function VoicePicker({ copy, words, locale }: { copy: ExtraMessages["comfort"]["voice"]; words: DailyMessages["voice"]; locale: string }) {
  const { voice, speed } = useDevicePreferences();
  const voices = indianVoices(useVoices(), locale);
  const listen = () => { stopMusic(); readAloud(copy.sample, locale); };
  return (
    <>
      <div className="form-field voice-picker">
        <label htmlFor="reading-voice">{copy.label}</label>
        <div className="voice-choice">
          <select id="reading-voice" aria-describedby="reading-voice-hint" value={voice === "man" || voice === "woman" || voices.some(({ voiceURI }) => voiceURI === voice) ? voice : ""}
            onChange={(event) => { changePreferences({ voice: event.target.value }); listen(); }}>
            <option value="">{words.auto}</option>
            <option value="woman">{words.woman}</option>
            <option value="man">{words.man}</option>
            {voices.map(({ voiceURI, name }) => <option key={voiceURI} value={voiceURI}>{fill(words.device, { name })}</option>)}
          </select>
          <button type="button" className="secondary" onClick={listen}><Icon name="sound" />{copy.test}</button>
        </div>
        <p className="role-hint" id="reading-voice-hint">{copy.hint}</p>
      </div>
      <fieldset className="theme-picker">
        <legend className="preference-label">{words.speed}</legend>
        <div className="theme-options">
          {speeds.map((value) => (
            <label key={value}>
              <input type="radio" name="reading-speed" value={value} checked={speed === value} onChange={() => { changePreferences({ speed: value }); listen(); }} />
              <span>{words.speeds[value]}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}

// The shapes that drift behind every page.
export function BackgroundPicker({ copy }: { copy: DailyMessages["background"] }) {
  const { background } = useDevicePreferences();
  return (
    <fieldset className="choice-chips">
      <legend>{copy.heading}</legend>
      {backgrounds.map((value) => <label key={value}><input type="radio" name="background" checked={background === value} onChange={() => changePreferences({ background: value })} /><span>{copy.choices[value]}</span></label>)}
    </fieldset>
  );
}

// Home can be as short or as full as each person likes.
export function HomePicker({ copy }: { copy: DailyMessages["home"] }) {
  const { hidden, firstPage } = useDevicePreferences();
  return (
    <>
    <fieldset className="choice-chips home-picker">
      <legend className="sr-only">{copy.heading}</legend>
      {homeCards.map((card) => (
        <label key={card}>
          <input type="checkbox" checked={!hidden.includes(card)} onChange={(event) => changePreferences({ hidden: event.target.checked ? hidden.filter((value) => value !== card) : [...hidden, card] })} />
          <span>{copy.cards[card]}</span>
        </label>
      ))}
    </fieldset>
    <fieldset className="choice-chips">
      <legend>{copy.first}</legend>
      {firstPages.map((page) => <label key={page}><input type="radio" name="first-page" checked={firstPage === page} onChange={() => changePreferences({ firstPage: page })} /><span>{copy.pages[page]}</span></label>)}
    </fieldset>
    </>
  );
}

// Saved on this device only, because a phone and a laptop often need different choices.
type Switch = "calm" | "sound" | "vibration" | "awake" | "tanpura";
const switchLooks: Record<Switch, [IconName, string]> = {
  calm: ["leaf", "shivir"], sound: ["sound", "library"], vibration: ["vibrate", "family"], awake: ["theme", "home"], tanpura: ["music", "staff"],
};

export function changeSwitch(name: Switch, on: boolean) {
  changePreferences({ [name]: on });
  if (name === "sound") play("right");
  if (name === "vibration") buzz(30);
}

export function ComfortSwitches({ names, locale }: { names: Switch[]; locale: Locale }) {
  const saved = useDevicePreferences();
  const { calm, sound, vibration, awake } = extraMessages[locale].comfort;
  const { tanpura } = dailyMessages[locale].voice;
  const words = { calm, sound, vibration, awake, tanpura };
  return (
    <ul className="link-list">
      {names.map((name) => <SwitchRow key={name} icon={switchLooks[name][0]} tone={switchLooks[name][1]} {...words[name]} checked={saved[name]} onToggle={() => changeSwitch(name, !saved[name])} />)}
    </ul>
  );
}
