import { shortDate } from "../lib/days";
import type { Home } from "../types";

type WeekProps = { days: Home["week"]; today: string; progress: number };

/** Seven planner boxes, ending today. */
export function Week({ days, today, progress }: WeekProps) {
  return (
    <ol className="mt-3 flex gap-1.5">
      {days.map(({ day, goalMet }, i) => {
        const isToday = day === today;
        // A single missed day between two good ones was forgiven.
        const forgiven = !goalMet && !isToday && days[i - 1]?.goalMet && (days[i + 1]?.goalMet || days[i + 1]?.day === today);
        const letter = new Date(`${day}T00:00:00Z`).toLocaleDateString(undefined, { timeZone: "UTC", weekday: "narrow" });
        const state = goalMet ? "goal met" : isToday ? "today" : forgiven ? "missed, forgiven" : "missed";
        return (
          <li key={day} className="flex-1 text-center">
            <span
              role="img"
              aria-label={`${shortDate(day)}: ${state}`}
              className={`relative grid aspect-square w-full place-items-center overflow-hidden rounded-lg border-2 ${goalMet ? "border-mat-dark bg-mat-dark text-white" : isToday ? "border-ink" : "border-rule text-ink-soft"}`}
            >
              {isToday && !goalMet && (
                <span className="absolute inset-x-0 bottom-0 bg-mat/45" style={{ height: `${progress * 100}%` }} />
              )}
              <svg viewBox="0 0 24 24" className="relative w-3/5" fill="none" stroke="currentColor" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round">
                {goalMet && <path d="m5 13 5 5 9-12" />}
                {forgiven && <path d="M6 12h12" />}
              </svg>
            </span>
            <span className={`mt-1 block text-sm ${isToday ? "font-black" : "text-ink-soft"}`} aria-hidden>
              {letter}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
