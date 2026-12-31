import type { Locale } from "../_i18n/messages";
import type { Translations } from "./quiz-language";
import type { Rules } from "./quiz-rules";
import { useFresh } from "./resource";

type Titles = Translations<{ title: string; description: string }>;
export type Quiz = {
  id: string; mode: "scheduled" | "live"; title: string; description: string; opensAt: string; closesAt: string | null;
  questionCount: number; attempt: "new" | "started" | "finished"; liveOpen: boolean; liveRunning: boolean; serverNow: string;
  language: Locale; translations: Titles; publishedAt: string | null; registered: boolean; registeredCount: number; joinCode: string | null; passPercent: number | null;
  longestSeconds: number; mixedSeconds: boolean; attempts: number; answersReady: boolean; sessionId: string | null; startsAt: string | null;
  // Set only for a quiz that belongs to one Shivir.
  shivirId?: string | null; shivirName?: string | null;
} & Pick<Rules, "secondsPerQuestion" | "totalSeconds" | "joinMinutes" | "pointsMode" | "revealAnswers" | "maxAttempts" | "elimination" | "roundQuestions" | "leaderboard" | "wrongPoints"
  | "finalDouble" | "together" | "autoNextSeconds" | "lateJoin">;

const roomKey = "shivir-live-room";
// The account is saved with the room, so the next person on this phone does not land in someone else's quiz.
export function rememberRoom(room: { id: string; accountId: string } | null) {
  if (room) window.sessionStorage.setItem(roomKey, `${room.accountId} ${room.id}`);
  else window.sessionStorage.removeItem(roomKey);
}
export function readRoom(accountId: string) {
  const [owner, id] = window.sessionStorage.getItem(roomKey)?.split(" ") ?? [];
  return owner === accountId && id ? id : null;
}

// One list for Home, the bell, and Quizzes.
export function useQuizzes(accountId: string | undefined) {
  const { data, failed, trouble, reload } = useFresh<{ quizzes: Quiz[] }>("/quizzes", accountId);
  return { quizzes: data?.quizzes ?? null, failed, trouble, reload };
}
