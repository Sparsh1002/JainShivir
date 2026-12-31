import Image from "next/image";
import type { Face } from "./profile";
import { people, Sadhak, skins, type Look } from "./sadhak";

export const avatarTones = ["home", "shivir", "quizzes", "library", "family", "staff"] as const;

// Saved as "person-colour-skin-none-glasses", for example "woman-family-2-none-plain", or as "letter-colour".
// The fourth part once named a muhpatti. It is no longer drawn, so older codes with "white", "edge", or "swastik" there still read.
export function readLook(avatar: string | null | undefined): Look | null {
  const [kind, , tone, , eyes] = avatar?.split("-") ?? [];
  const person = people.find((value) => value === kind);
  return person ? { person, skin: skins.find((value) => value === tone), glasses: eyes === "glasses" } : null;
}

export const writeLook = ({ person, skin = "2", glasses }: Look, tone: string) => [person, tone, skin, "none", glasses ? "glasses" : "plain"].join("-");

// The saved colour, or one chosen from the name.
export const toneOf = (name: string, avatar: string | null | undefined) => avatar?.split("-")[1]
  ?? avatarTones[[...name.trim()].reduce((sum, letter) => sum + (letter.codePointAt(0) ?? 0), 0) % avatarTones.length];

// A photo, a drawn person, or an initial.
export function Avatar({ name, face }: { name: string; face?: Face }) {
  if (face?.loading) return <i className="bone avatar" aria-hidden="true" />;
  const letters = [...name.trim()];
  const look = readLook(face?.avatar);
  return (
    <span className="avatar" data-tone={toneOf(name, face?.avatar)} aria-hidden="true">
      {face?.photo ? <Image src={face.photo} width={512} height={512} alt="" unoptimized /> : look ? <Sadhak look={look} /> : letters[0]?.toUpperCase()}
    </span>
  );
}