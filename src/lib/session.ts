export type Round = "translate" | "picture" | "match" | "spell" | "listen";
export const ROUNDS: Round[] = ["translate", "picture", "spell", "listen"];
export const ROUND_TITLES: Record<Round, string> = {
  translate: "Translate",
  picture: "Pictures",
  match: "Match",
  spell: "Spell",
  listen: "Listen",
};
export const ROUND_PROMPTS: Record<Round, string> = {
  translate: "What does this mean?",
  picture: "Pick the right picture",
  match: "Match the pairs",
  spell: "Build the word",
  listen: "Which word do you hear?",
};
export const ROUND_ICONS = {
  translate: "swap-horizontal",
  picture: "image",
  match: "git-compare",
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

const isLetter = (ch: string) => /[\p{L}\p{N}]/u.test(ch);

/** Letters to tap, by Unicode code point so ă/ș/ß stay whole. Spaces and punctuation are filled in automatically. */
export const letters = (term: string) => Array.from(term.normalize("NFC")).filter(isLetter);

/** The answer layout: one group per word; each letter carries its tile slot, punctuation has none and is shown as is. */
export function spellWords(term: string) {
  let slot = 0;
  return term
    .normalize("NFC")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => Array.from(w).map((ch) => ({ ch, slot: isLetter(ch) ? slot++ : null })));
}

/** Next expected letter for typed-so-far; letters compare case-insensitively. */
export const isNextLetter = (term: string, typed: number, ch: string) =>
  letters(term)[typed]?.toLocaleLowerCase() === ch.toLocaleLowerCase();
