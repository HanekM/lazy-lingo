import { expect, test } from "vitest";
import { isNextLetter, letters, pickOptions, shuffle, spellWords } from "./session";

test("shuffle keeps all items", () => {
  expect(shuffle([1, 2, 3, 4]).sort()).toEqual([1, 2, 3, 4]);
});

test("options contain the answer once and no duplicates", () => {
  const opts = pickOptions("dog", ["dog", "cat", "cat", "house", "tree", "sun"]);
  expect(opts).toHaveLength(4);
  expect(opts.filter((o) => o === "dog")).toHaveLength(1);
  expect(new Set(opts).size).toBe(4);
  expect(pickOptions("dog", ["dog"])).toEqual(["dog"]);
});

test("letters keep diacritics whole and skip spaces", () => {
  expect(letters("pisică")).toEqual(["p", "i", "s", "i", "c", "ă"]);
  expect(letters("ș a")).toEqual(["ș", "a"]);
  expect(isNextLetter("Hund", 0, "h")).toBe(true);
  expect(isNextLetter("Straße", 4, "ß")).toBe(true);
  expect(isNextLetter("Hund", 1, "n")).toBe(false);
});

test("punctuation is not a tile, words are grouped by spaces", () => {
  expect(letters("Hallo!")).toEqual(["H", "a", "l", "l", "o"]);
  const w = spellWords("guten Tag!");
  expect(w.map((g) => g.map((c) => c.ch).join(""))).toEqual(["guten", "Tag!"]);
  expect(w[1].map((c) => c.slot)).toEqual([5, 6, 7, null]);
});
