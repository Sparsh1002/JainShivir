"use client";

import type { AvatarMessages } from "../_i18n/avatar-messages";
import type { AccountMessages } from "../_i18n/account-messages";
import { Avatar, avatarTones, readLook, toneOf, writeLook } from "./avatar";
import { FacePicker } from "./face-picker";
import { fill } from "./resource";
import { faces, kindOf, muhpattis, skins, type Look, type Person } from "./sadhak";
import { SwitchRow } from "./switch-row";
import { Unsaved } from "./trouble";

export type AvatarDraft = { person: Person | null; letter: boolean; tone: string; skin: NonNullable<Look["skin"]>; muhpatti: NonNullable<Look["muhpatti"]>; glasses: boolean };

export function avatarDraft(name: string, avatar: string | null): AvatarDraft {
  const look = readLook(avatar);
  return { person: look?.person ?? null, letter: !look, tone: toneOf(name, avatar), skin: look?.skin ?? "2", muhpatti: look?.muhpatti ?? "white", glasses: Boolean(look?.glasses) };
}
export const avatarCode = ({ person, letter, tone, ...look }: AvatarDraft) => letter || !person ? `letter-${tone}` : writeLook({ ...look, person }, tone);

// Shravak or Shravika comes first, and then only the faces of that group, from children to elders. After signup this is the one place for that choice.
// Every change shows at once on the large picture, and nothing is saved until Save is pressed.
export function AvatarBuilder({ name, draft, text, copy, photo, ready, working, problem, onDraft, onBack, onSave }: {
  name: string; draft: AvatarDraft; text: AvatarMessages; copy: AccountMessages; photo: boolean; ready: boolean; working: boolean; problem: boolean;
  onDraft: (draft: AvatarDraft) => void; onBack: () => void; onSave: () => void;
}) {
  const { person, letter, tone, skin, muhpatti, glasses } = draft;
  const kind = person && kindOf(person);
  const change = (part: Partial<AvatarDraft>) => onDraft({ ...draft, ...part });
  const drawn = (value: Person) => ({ person: value, letter: false });
  const picture = (part: Partial<AvatarDraft> = {}) => <Avatar name={name} face={{ photo: null, avatar: avatarCode({ ...draft, ...part }) }} />;

  return (
    <div className="avatar-builder" data-tone="family">
      <div className="avatar-preview"><div className="photo-now">{picture()}</div></div>
      <div className="avatar-options">
        <FacePicker name={name} text={text} person={person} code={(value) => avatarCode({ ...draft, ...drawn(value) })} onPerson={(value) => change(drawn(value))} />
        {kind && (
          <section aria-labelledby="avatar-face-heading">
            <h3 id="avatar-face-heading">{text.person}</h3>
            <ul className="avatar-grid">
              {faces[kind].map((value, index) => (
                <li key={value}>
                  <button type="button" className="avatar-choice" aria-pressed={!letter && person === value} aria-label={fill(text.face, { kind: text.kinds[kind], number: index + 1 })}
                    onClick={() => change(drawn(value))}>{picture(drawn(value))}</button>
                </li>
              ))}
              <li><button type="button" className="avatar-choice" aria-pressed={letter} aria-label={text.letter} onClick={() => change({ letter: true })}>{picture({ letter: true })}</button></li>
            </ul>
            {letter && <p className="role-hint" role="status">{text.letterHint}</p>}
          </section>
        )}
        {!letter && (
          <>
            <ul className="link-list"><SwitchRow icon="glasses" tone="library" label={text.glasses} hint={text.glassesHint} checked={glasses} onToggle={() => change({ glasses: !glasses })} /></ul>
            <fieldset className="swatches"><legend>{text.skin}</legend>
              {skins.map((value) => <label key={value}><input type="radio" name="avatar-skin" aria-label={text.skins[value]} checked={skin === value} onChange={() => change({ skin: value })} /><span data-skin={value} /></label>)}
            </fieldset>
            <fieldset className="choice-chips"><legend>{text.muhpatti}</legend>
              {muhpattis.map((value) => <label key={value}><input type="radio" name="avatar-muhpatti" checked={muhpatti === value} onChange={() => change({ muhpatti: value })} /><span>{text.muhpattis[value]}</span></label>)}
            </fieldset>
          </>
        )}
        <fieldset className="swatches"><legend>{text.color}</legend>
          {avatarTones.map((value) => <label key={value}><input type="radio" name="avatar-tone" aria-label={copy.photo.colors[value]} checked={tone === value} onChange={() => change({ tone: value })} /><span data-tone={value} /></label>)}
        </fieldset>
      </div>
      <div className="sheet-actions">
        {problem ? <p role="alert"><Unsaved>{copy.unavailable}</Unsaved></p> : photo && <p>{text.replaces}</p>}
        <button type="button" className="secondary" disabled={working} onClick={onBack}>{copy.photo.back}</button>
        <button type="button" className="gold" disabled={working || !ready} onClick={onSave}>{working ? copy.saving : copy.save}</button>
      </div>
    </div>
  );
}
