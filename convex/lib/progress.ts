const DAY = 24 * 60 * 60 * 1000;
export const INTERVALS = [0, 1 * DAY, 3 * DAY, 7 * DAY, 14 * DAY, 30 * DAY];
export const MAX_LEVEL = INTERVALS.length - 1;
export const LEARNED_LEVEL = 2;

export function applySessionResult(level: number, errors: number, now: number) {
  const next = errors <= 1 ? Math.min(level + 1, MAX_LEVEL) : Math.max(level - 1, 0);
  return { level: next, dueAt: now + INTERVALS[next], lastStudiedAt: now };
}

export const isLearned = (level: number) => level >= LEARNED_LEVEL;
