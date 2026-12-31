// Days are the player's own calendar days, written "2027-01-31", because a
// server's midnight isn't theirs.

export function isDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
}

function dayNumber(day: string): number {
  return Date.parse(`${day}T00:00:00Z`) / 86_400_000;
}

export function addDays(day: string, days: number): string {
  return new Date((dayNumber(day) + days) * 86_400_000).toISOString().slice(0, 10);
}

/** True when `day` could be today somewhere on Earth. */
export function couldBeToday(day: string, now: Date): boolean {
  const today = now.toISOString().slice(0, 10);
  return Math.abs(dayNumber(day) - dayNumber(today)) <= 1;
}

export type Streak = {
  count: number;
  /** Alive, but gone tomorrow unless the goal is met today. */
  atRisk: boolean;
};

/**
 * Days on which the goal was met, in a chain where one missed day is forgiven.
 * Two missed days in a row end it. Forgiven days don't add to the count.
 */
export function streak(goalDays: string[], today: string): Streak {
  const days = [...new Set(goalDays)]
    .map(dayNumber)
    .filter((n) => n <= dayNumber(today))
    .sort((a, b) => b - a);
  const sinceLast = days.length === 0 ? Infinity : dayNumber(today) - days[0]!;
  if (sinceLast > 2) return { count: 0, atRisk: false };
  let count = 1;
  while (count < days.length && days[count - 1]! - days[count]! <= 2) count++;
  return { count, atRisk: sinceLast === 2 };
}
