const DAY = 24 * 60 * 60 * 1000;
// Level 0 new → 1 after the first good lesson (back tomorrow) → 2 learned (review in 7 days) → 3 reviewed (then every 30 days).
export const INTERVALS = [0, 1 * DAY, 7 * DAY, 30 * DAY];
export const MAX_LEVEL = INTERVALS.length - 1;
export const LEARNED_LEVEL = 2;

// Each wrong answer in a lesson is one error. 0–1 errors: level up; 2: stay; 3 or more: one level down.
export function applySessionResult(level: number, errors: number, now: number) {
  const next = errors <= 1 ? Math.min(level + 1, MAX_LEVEL) : errors === 2 ? level : Math.max(level - 1, 0);
  return { level: next, dueAt: now + INTERVALS[next], lastStudiedAt: now };
}

export const isLearned = (level: number) => level >= LEARNED_LEVEL;
