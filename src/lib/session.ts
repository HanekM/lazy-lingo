export type Round = "translate" | "picture" | "spell" | "listen";
export const ROUNDS: Round[] = ["translate", "picture", "spell", "listen"];
export const ROUND_TITLES: Record<Round, string> = {
  translate: "Translate",
  picture: "Pictures",
  spell: "Spell",
  listen: "Listen",
};
export const ROUND_PROMPTS: Record<Round, string> = {
  translate: "What does this mean?",
  picture: "Pick the right picture",
  spell: "Build the word",
  listen: "Which word do you hear?",
};
export const ROUND_ICONS = {
  translate: "swap-horizontal",
  picture: "image",
  spell: "text",
  listen: "ear",
} as const satisfies Record<Round, string>;

export function shuffle<T>(xs: readonly T[], rand = Math.random): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** The correct value plus up to n-1 distinct wrong values from the pool, shuffled. */
export function pickOptions(correct: string, pool: readonly string[], n = 4, rand = Math.random): string[] {
  const wrong = shuffle([...new Set(pool)].filter((p) => p && p !== correct), rand).slice(0, n - 1);
  return shuffle([correct, ...wrong], rand);
}

/** Letters to tap, by Unicode code point so ă/ș/ß stay whole. Spaces are filled in automatically. */
export const letters = (term: string) => Array.from(term).filter((ch) => ch !== " ");

/** Next expected letter for typed-so-far; letters compare case-insensitively. */
export const isNextLetter = (term: string, typed: number, ch: string) =>
  letters(term)[typed]?.toLocaleLowerCase() === ch.toLocaleLowerCase();
