// The rules of a quiz, without any screen: which settings fit together, the ready presets, and join codes.
export type Mode = "scheduled" | "live";
type Elimination = "off" | "wrong" | "lowest";
export type Rules = {
  mode: Mode; secondsPerQuestion: number; totalSeconds: number | null; joinMinutes: number | null;
  passPercent: number | null; shuffleQuestions: boolean; shuffleOptions: boolean; showScore: boolean; leaderboard: "all" | "top" | "off";
  revealAnswers: "closed" | "finished" | "each"; pointsMode: "speed" | "equal"; wrongPoints: number; finalDouble: boolean; maxAttempts: number;
  elimination: Elimination; roundQuestions: number; outPercent: number; autoNextSeconds: number | null; lateJoin: boolean; together: boolean; remindMinutes: number | null;
};

const usual: Omit<Rules, "mode"> = {
  secondsPerQuestion: 20, totalSeconds: null, joinMinutes: null, passPercent: null, shuffleQuestions: false, shuffleOptions: true, showScore: true, leaderboard: "all",
  revealAnswers: "closed", pointsMode: "speed", wrongPoints: 0, finalDouble: false, maxAttempts: 1,
  elimination: "off", roundQuestions: 3, outPercent: 20, autoNextSeconds: 10, lateJoin: true, together: false, remindMinutes: 10,
};

const ruleNames = Object.keys(usual) as (keyof typeof usual)[];
// Only the rules of a saved quiz, without everything else the server sends along.
export const rulesOf = (quiz: Rules): Rules => ({ ...Object.fromEntries(ruleNames.map((name) => [name, quiz[name]])), mode: quiz.mode }) as Rules;
// How many of the settings under "More options" were changed from the usual ones.
const folded = ["passPercent", "pointsMode", "wrongPoints", "finalDouble", "together", "shuffleQuestions", "shuffleOptions", "showScore", "revealAnswers", "maxAttempts", "joinMinutes", "autoNextSeconds", "lateJoin", "remindMinutes"] as const;
export function changedRules(rules: Rules) {
  const plain = fitting({ ...usual, mode: rules.mode, totalSeconds: rules.totalSeconds });
  return folded.filter((name) => rules[name] !== plain[name]).length;
}
// Starting late only makes sense while the quiz is still open.
export const joinFits = (opensAt: string, closesAt: string | null, minutes: number) => !closesAt || Date.parse(opensAt) + minutes * 60_000 < Date.parse(closesAt);

export const presetNames = ["race", "relaxed", "last", "test"] as const;
type Preset = typeof presetNames[number];
const presets: Record<Preset, { modes: Mode[]; rules: Partial<Rules> }> = {
  race: { modes: ["live", "scheduled"], rules: { finalDouble: true } },
  relaxed: { modes: ["live", "scheduled"], rules: { secondsPerQuestion: 45, pointsMode: "equal", leaderboard: "off", revealAnswers: "each", autoNextSeconds: 15, together: true } },
  last: { modes: ["live"], rules: { elimination: "wrong", lateJoin: false } },
  test: { modes: ["scheduled"], rules: { totalSeconds: 1_200, pointsMode: "equal", leaderboard: "off", shuffleQuestions: true, passPercent: 60 } },
};
export const presetsFor = (mode: Mode) => presetNames.filter((name) => presets[name].modes.includes(mode));

// What the form may offer. The server refuses the same combinations.
export function offered({ mode, elimination, revealAnswers, totalSeconds }: Rules) {
  const live = mode === "live";
  return {
    elimination: live, together: live && elimination === "off", autoNext: live, lateJoin: live,
    totalTime: !live, joinMinutes: !live, shuffleQuestions: !live, showScore: !live, reveal: !live,
    attempts: !live && revealAnswers !== "each", speed: live || totalSeconds === null,
  };
}

// Puts a setting back to its plain value when it no longer fits the others.
export function fitting<T extends Rules>(rules: T): T {
  const may = offered(rules);
  return {
    ...rules,
    elimination: may.elimination ? rules.elimination : "off", together: may.together && rules.together,
    autoNextSeconds: may.autoNext ? rules.autoNextSeconds : null, lateJoin: may.lateJoin && rules.lateJoin,
    totalSeconds: may.totalTime ? rules.totalSeconds : null, joinMinutes: may.joinMinutes ? rules.joinMinutes : null,
    shuffleQuestions: may.shuffleQuestions && rules.shuffleQuestions, maxAttempts: may.attempts ? rules.maxAttempts : 1,
    pointsMode: may.speed ? rules.pointsMode : "equal", revealAnswers: may.reveal ? rules.revealAnswers : "closed",
  };
}

export const presetRules = (name: Preset, mode: Mode): Rules => fitting({ ...usual, ...presets[name].rules, mode });
export const presetOf = (rules: Rules): Preset | null => presetsFor(rules.mode).find((name) =>
  Object.entries(presetRules(name, rules.mode)).every(([key, value]) => rules[key as keyof Rules] === value)) ?? null;

// The code is taken as people type or paste it: small letters, spaces, and dashes are fine. A pasted link works too.
export function cleanCode(typed: string) {
  const link = /#live=([0-9a-z]{6})/i.exec(typed);
  return (link?.[1] ?? typed).toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 6);
}

// The question fewest people got right. Null when all did equally well, because then none stands out.
export function hardest(questions: { right: number; answered: number }[]) {
  const asked = questions.map(({ right, answered }, index) => ({ index, share: answered ? right / answered : 1 }));
  const least = Math.min(...asked.map(({ share }) => share));
  const found = asked.filter(({ share }) => share === least);
  return least < 1 && asked.length > 1 && found.length === 1 ? found[0].index : null;
}

// Minutes and seconds, or hours too when the start is still far away.
export function countdown(seconds: number) {
  const whole = Math.max(0, Math.ceil(seconds));
  const two = (value: number) => String(value).padStart(2, "0");
  const hours = Math.floor(whole / 3_600);
  const rest = `${hours ? two(Math.floor(whole / 60) % 60) : Math.floor(whole / 60)}:${two(whole % 60)}`;
  return hours ? `${hours}:${rest}` : rest;
}
