"use client";

import type { AvatarMessages } from "../_i18n/avatar-messages";
import { Avatar } from "./avatar";
import { faces, kindOf, type Kind, type Person } from "./sadhak";

// Shravak or Shravika: two pictures. Asked once at signup, and first in the Jain avatar on the photo screen.
export function FacePicker({ name, text, person, code, disabled, onPerson }: {
  name: string; text: AvatarMessages; person: Person | null; code: (person: Person) => string; disabled?: boolean; onPerson: (person: Person) => void;
}) {
  const kind = person && kindOf(person);
  // The faces of both are in the same order of age, so a child stays a child.
  const place = person ? (faces[kindOf(person)] as readonly Person[]).indexOf(person) : 0;
  return (
    <div className="face-picker">
      <fieldset className="kind-choice" disabled={disabled}><legend>{text.who}</legend>
        {(Object.keys(faces) as Kind[]).map((value) => (
          <label key={value}>
            <input type="radio" name="avatar-kind" required checked={kind === value} onChange={() => onPerson(faces[value][place])} />
            <span><Avatar name={name} face={{ photo: null, avatar: code(faces[value][place]) }} />{text.kinds[value]}</span>
          </label>
        ))}
      </fieldset>
    </div>
  );
}
