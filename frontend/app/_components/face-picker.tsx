"use client";

import type { AvatarMessages } from "../_i18n/avatar-messages";
import { Avatar } from "./avatar";
import { kindOf, types, type Kind, type Person } from "./sadhak";

// Shravak or Shravika, one picture each. Asked once at signup, and first in the Jain avatar on the photo screen.
export function FacePicker({ name, text, person, code, disabled, onPerson }: {
  name: string; text: AvatarMessages; person: Person | null; code: (person: Person) => string; disabled?: boolean; onPerson: (person: Person) => void;
}) {
  const chosen = person && kindOf(person);
  return (
    <div className="face-picker">
      <fieldset className="kind-choice" disabled={disabled}><legend>{text.who}</legend>
        {(Object.keys(types) as Kind[]).map((value) => {
          // The chosen type shows the face that was picked for it.
          const face = person && chosen === value ? person : types[value];
          return (
            <label key={value}>
              <input type="radio" name="avatar-kind" required checked={chosen === value} onChange={() => onPerson(face)} />
              <span><Avatar name={name} face={{ photo: null, avatar: code(face) }} />{text.kinds[value]}</span>
            </label>
          );
        })}
      </fieldset>
    </div>
  );
}
