import { expect, test } from "vitest";
import { applySessionResult, INTERVALS, isLearned, MAX_LEVEL } from "./progress";

const now = 1_000_000;
const DAY = 24 * 60 * 60 * 1000;

test("two good lessons make a word learned, then reviews at 7 and 30 days", () => {
  const a = applySessionResult(0, 0, now);
  expect(a).toEqual({ level: 1, dueAt: now + DAY, lastStudiedAt: now });
  expect(isLearned(a.level)).toBe(false);
  const b = applySessionResult(a.level, 1, now);
  expect(isLearned(b.level)).toBe(true);
  expect(b.dueAt).toBe(now + 7 * DAY);
  const c = applySessionResult(b.level, 0, now);
  expect(c.dueAt).toBe(now + 30 * DAY);
  expect(applySessionResult(c.level, 0, now)).toMatchObject({ level: MAX_LEVEL, dueAt: now + 30 * DAY });
});

test("one mistake still levels up, two keep the level, three level down", () => {
  expect(applySessionResult(1, 1, now).level).toBe(2);
  expect(applySessionResult(1, 2, now)).toMatchObject({ level: 1, dueAt: now + INTERVALS[1] });
  expect(applySessionResult(2, 3, now).level).toBe(1);
  expect(applySessionResult(0, 5, now)).toMatchObject({ level: 0, dueAt: now });
});

