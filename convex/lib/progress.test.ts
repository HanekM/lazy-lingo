import { expect, test } from "vitest";
import { applySessionResult, INTERVALS, isLearned } from "./progress";

const now = 1_000_000;

test("good session levels up and schedules the next review", () => {
  expect(applySessionResult(0, 0, now)).toEqual({ level: 1, dueAt: now + INTERVALS[1], lastStudiedAt: now });
  expect(applySessionResult(1, 1, now).level).toBe(2);
});

test("two good sessions make a word learned", () => {
  const a = applySessionResult(0, 0, now);
  const b = applySessionResult(a.level, 1, a.dueAt);
  expect(isLearned(a.level)).toBe(false);
  expect(isLearned(b.level)).toBe(true);
});

test("bad session levels down, never below 0", () => {
  expect(applySessionResult(3, 2, now).level).toBe(2);
  expect(applySessionResult(0, 5, now)).toMatchObject({ level: 0, dueAt: now });
});

test("level is capped at max", () => {
  expect(applySessionResult(5, 0, now).level).toBe(5);
});
