/** The player's own calendar day, "2027-01-31". */
export function localDay(date = new Date()): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/** Whole days from one calendar day to another. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

export function countdown(date: string, today = localDay()): string {
  const days = daysBetween(today, date);
  if (days < 0) return "Done";
  if (days === 0) return "Today";
  return days === 1 ? "Tomorrow" : `${days} days`;
}

/** "Sat, 31 Jan" in the reader's own language, without a time zone shifting it. */
export function shortDate(day: string): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString(undefined, {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}
