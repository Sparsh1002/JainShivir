export type NoticeKind = "live" | "ready" | "soon" | "fresh" | "result";
type QuizFacts = {
  id: string; mode: "scheduled" | "live"; opensAt: string; closesAt: string | null; attempt: "new" | "started" | "finished";
  liveOpen: boolean; registered: boolean; publishedAt: string | null; serverNow: string;
};
export type Notice<T> = { id: string; kind: NoticeKind; quiz: T; at: number };

const day = 86_400_000;
const urgency: NoticeKind[] = ["live", "ready", "soon", "result", "fresh"];

// Built from the quiz list itself, so it is always current and needs nothing extra from the server. One line per quiz.
export function quizNotices<T extends QuizFacts>(quizzes: T[]): Notice<T>[] {
  return quizzes.flatMap((quiz): Notice<T>[] => {
    const now = Date.parse(quiz.serverNow);
    const opens = Date.parse(quiz.opensAt);
    const closes = quiz.closesAt ? Date.parse(quiz.closesAt) : null;
    const published = quiz.publishedAt ? Date.parse(quiz.publishedAt) : 0;
    const make = (kind: NoticeKind, at: number) => [{ id: `${quiz.id}:${kind}`, kind, quiz, at }];
    if (quiz.mode === "live" && quiz.liveOpen) return make("live", now);
    if (closes !== null && now >= closes) return quiz.attempt !== "new" && now - closes < 7 * day ? make("result", closes) : [];
    if (closes !== null && now >= opens) return quiz.attempt !== "finished" ? make("ready", opens) : [];
    if (quiz.registered && opens > now && opens - now < day) return make("soon", opens);
    return !quiz.registered && now - published < 3 * day ? make("fresh", published) : [];
  }).sort((a, b) => urgency.indexOf(a.kind) - urgency.indexOf(b.kind) || b.at - a.at);
}
