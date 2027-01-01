// Spaced repetition: cards answered right come back after ever longer gaps,
// missed ones come back the next day.

const DAY = 24 * 60 * 60 * 1000;
// Due a few hours early, so a card studied in the evening is ready the next
// morning.
const EARLY = 8 * 60 * 60 * 1000;
const MIN_EASE = 1.3;
const MAX_EASE = 2.8;
const LONGEST = 180;

export type Schedule = {
  dueAt: Date | null;
  intervalDays: number;
  ease: number;
  reviewCount: number;
  missCount: number;
  rightInARow: number;
};

export function isDue(card: Pick<Schedule, "dueAt">, now: Date): boolean {
  return card.dueAt !== null && card.dueAt.getTime() <= now.getTime();
}

/** Missed before, and not yet right in two runs since. */
export function isWeak(card: Pick<Schedule, "missCount" | "rightInARow">) {
  return card.missCount > 0 && card.rightInARow < 2;
}

/**
 * The card's schedule after one run. Only the first answer of the run says
 * whether it was remembered; the rest is practice.
 */
export function afterRun(card: Schedule, firstTry: boolean, now: Date): Schedule {
  const reviewCount = card.reviewCount + 1;
  if (!firstTry) {
    return {
      dueAt: new Date(now.getTime() + DAY - EARLY),
      intervalDays: 1,
      ease: Math.max(MIN_EASE, card.ease - 0.2),
      reviewCount,
      missCount: card.missCount + 1,
      rightInARow: 0,
    };
  }
  const rightInARow = card.rightInARow + 1;
  if (card.dueAt !== null && !isDue(card, now)) {
    // Practised ahead of time: that shows little about long-term memory, so
    // the next date stands. Playing ten runs a day can't push cards away.
    return { ...card, reviewCount, rightInARow };
  }
  let intervalDays = 1;
  if (card.dueAt !== null && card.rightInARow > 0) {
    intervalDays =
      card.intervalDays <= 1 ? 3 : Math.round(card.intervalDays * card.ease);
  }
  intervalDays = Math.min(LONGEST, intervalDays);
  return {
    dueAt: new Date(now.getTime() + intervalDays * DAY - EARLY),
    intervalDays,
    ease: Math.min(MAX_EASE, card.ease + 0.05),
    reviewCount,
    missCount: card.missCount,
    rightInARow,
  };
}
