"use client";

import { createContext, useContext, useEffect, useSyncExternalStore } from "react";
import { readLook } from "./avatar";
import { changeKept, readKept, subscribeToKept } from "./chat-keep";
import type { Profile } from "./profile";
import { kindOf } from "./sadhak";
import { setOwnVoice } from "./speech";
import { chooseTeacher, voiceOf, type Teacher } from "./teacher";

const Current = createContext<Teacher>("sadhu");
export const TeacherProvider = Current.Provider;

// The teacher this person meets now. It changes everywhere at once, also in other open tabs.
export const useTeacher = () => useContext(Current);

// Called once, by the page around everything. The rest of the app uses useTeacher.
export function useTeacherOf(accountId: string, profile: Profile | null): Teacher {
  const chosen = useSyncExternalStore(subscribeToKept, () => readKept(accountId).teacher, () => undefined);
  const last = useSyncExternalStore(subscribeToKept, () => readKept(accountId).avatarTeacher, () => undefined);
  const person = readLook(profile?.avatar)?.person;
  const avatar = person ? kindOf(person) : null;
  const seen = avatar && chooseTeacher({ avatar, unsure: false });
  useEffect(() => { if (seen && seen !== last) changeKept(accountId, { avatarTeacher: seen }); }, [seen, last, accountId]);
  const teacher = chooseTeacher({ chosen, avatar, last, unsure: !profile || Boolean(profile.photo) });
  // Other readings, such as a verse on Home, use the same voice unless another one is chosen in Settings.
  useEffect(() => setOwnVoice(voiceOf(teacher)), [teacher]);
  return teacher;
}
