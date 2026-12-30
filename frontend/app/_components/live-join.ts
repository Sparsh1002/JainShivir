"use client";

import { useState } from "react";
import type { LearningMessages } from "../_i18n/learning-messages";
import type { QuizPlayMessages } from "../_i18n/quiz-play-messages";
import { cleanCode } from "./quiz-rules";
import { send } from "./resource";

type JoinError = keyof QuizPlayMessages["join"]["problems"] | "unavailable";
const problems: Record<number, JoinError> = { 400: "badCode", 403: "removed", 404: "badCode", 409: "started", 410: "ended", 429: "often" };

// One way in, for Home and for the Quizzes page. The server decides who may join, and takes the name from the profile.
// A quiz that is open live leads to its room. Any other quiz leads to its lobby.
export function useLiveJoin(onRoom: (id: string) => void, onQuiz: (id: string) => void) {
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<JoinError | null>(null);

  async function join(code: string) {
    if (working) return;
    setWorking(true);
    setError(null);
    const { ok, status, data } = await send<{ id?: string; quizId?: string }>("/live/join", { code: cleanCode(code) });
    setWorking(false);
    if (ok && data?.id) onRoom(data.id);
    else if (ok && data?.quizId) onQuiz(data.quizId);
    else setError(problems[status] ?? "unavailable");
  }

  return { working, error, join, clear: () => setError(null) };
}

export const joinProblem = (error: JoinError, copy: LearningMessages, text: QuizPlayMessages) => error === "unavailable" ? copy.unavailable : text.join.problems[error];
