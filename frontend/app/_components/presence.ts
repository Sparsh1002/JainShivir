export type Presence = "connecting" | "online" | "offline" | "listening" | "understanding" | "thinking" | "typing" | "speaking";

// Every word under his name stands for something that is really happening. Nothing here waits or pretends.
export function presenceOf({ online, failed, loaded, listening, understanding, busy, writing, speaking }: {
  online: boolean; failed: boolean; loaded: boolean; listening: boolean; understanding: boolean; busy: boolean; writing: boolean; speaking: boolean;
}): Presence {
  // Text that is still arriving proves the connection better than the browser's own guess.
  // Mic state is only the waveform and live words in the box — never "सुन रहे हैं" / "समझ रहे हैं" under the name.
  void listening;
  void understanding;
  if (busy && writing) return "typing";
  if (!online || failed) return "offline";
  if (busy) return "thinking";
  if (!loaded) return "connecting";
  return speaking ? "speaking" : "online";
}

// The gateway answers with these while the server behind it is away.
export const serverAway = (status: number) => status === 502 || status === 503 || status === 504;

// The verse that closes a visit fits a topic of the day. Ids are those of _i18n/gathas.ts and the study notes.
const versesFor: Record<string, string[]> = {
  dhammo: ["ahimsa", "vows", "jewels", "mahavir"], uvasamena: ["kashayjay"], "jo-sahassam": ["greeting", "tirthankar", "navkar"],
  "savve-jiva": ["senses", "jayana", "parasparopagraho"], "appa-katta": ["karma", "tattva", "swastika"], "duma-pattae": ["samayik", "agam"],
  "koho-piim": ["anekantavada", "sangh"], kusagge: ["avashyak", "barahvrat", "diwali"], khamemi: ["pratikraman", "paryushan"],
};

export function closingVerse(topics: string[], ids: string[], day: number) {
  // The newest topic decides. Without one, the verses take turns by day.
  for (const topic of [...topics].reverse()) {
    const found = ids.find((id) => versesFor[id]?.includes(topic));
    if (found) return found;
  }
  return ids[day % ids.length];
}

// Where each petal of the lotus stands, seen from above. The inner ring has the smaller share.
export function petalPlaces(total: number) {
  const inner = Math.round(total * 0.36);
  return Array.from({ length: total }, (_, index) => {
    const outer = index < total - inner;
    const [at, of] = outer ? [index, total - inner] : [index - (total - inner), inner];
    return { outer, turn: Math.round((at / of) * 3600) / 10 + (outer ? 0 : 180 / of) };
  });
}
