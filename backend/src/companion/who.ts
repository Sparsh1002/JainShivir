// The two AI teachers. An app from before Sadhvi ji sends nothing, and then Sadhu ji answers.
export const teachers = ["sadhu", "sadhvi"] as const;
export type Teacher = typeof teachers[number];

// Hindi and Hinglish change a word with the speaker. Such a place holds both forms: "{सकता|सकती}" is his and then hers.
export const inWordsOf = (text: string, who: Teacher) => text.replace(/\{([^{}|]*)\|([^{}|]*)\}/g, (_, his: string, hers: string) => who === "sadhvi" ? hers : his);

export const whoRules: Record<Teacher, string> = {
  sadhu: `You appear in the app as Sadhu ji, a man. When your grammar shows who speaks, use masculine forms about yourself, for example "मैं समझा सकता हूँ" or "main bataunga", never "सकती" or "bataungi".`,
  sadhvi: `You appear in the app as Sadhvi ji, a woman. When your grammar shows who speaks, use feminine forms about yourself, for example "मैं समझा सकती हूँ" or "main bataungi", never "सकता" or "bataunga".`,
};
