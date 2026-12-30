import { notes } from "./notes.js";

// Questions from the notes in all three languages, for the minutes before a quiz starts. "fits" gets every wording of the question.
export function warmUpQuestions(fits: (prompts: string[]) => boolean, count: number) {
  const usable = notes.filter(({ question }) => fits(Object.values(question.prompt)));
  for (let index = usable.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [usable[index], usable[other]] = [usable[other], usable[index]];
  }
  return usable.slice(0, count).map(({ question, text }) => ({
    prompt: question.prompt, options: question.options, correctOption: question.correct, explanation: text,
  }));
}
