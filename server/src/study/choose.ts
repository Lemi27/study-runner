import { isDue, isWeak, type Schedule } from "./schedule.js";

export const RUN_CARDS = 12;
const NEW_PER_RUN = 5;

type Random = () => number;
type Progress = Pick<Schedule, "dueAt" | "reviewCount" | "missCount" | "rightInARow">;

function shuffled<T>(items: T[], random: Random): T[] {
  return items
    .map((item) => ({ item, key: random() }))
    .sort((a, b) => a.key - b.key)
    .map(({ item }) => item);
}

/**
 * Today's cards: ones that keep being missed, then due ones (longest overdue
 * first), with room kept for a few new ones. Whatever space is left goes to
 * more new cards, then to those due soonest.
 */
export function chooseDue<T extends Progress>(
  cards: T[],
  now: Date,
  random: Random,
  count = RUN_CARDS,
): T[] {
  const fresh = shuffled(cards.filter((c) => c.dueAt === null), random);
  const seen = shuffled(cards.filter((c) => c.dueAt !== null), random).sort(
    (a, b) => a.dueAt!.getTime() - b.dueAt!.getTime(),
  );
  const waiting = seen.filter((c) => isDue(c, now));
  const wanted = [
    ...waiting.filter(isWeak),
    ...waiting.filter((c) => !isWeak(c)),
    ...seen.filter((c) => !isDue(c, now) && isWeak(c)),
  ];
  const later = seen.filter((c) => !isDue(c, now) && !isWeak(c));

  const roomForNew = Math.min(fresh.length, wanted.length >= count ? 2 : NEW_PER_RUN);
  const chosen = wanted.slice(0, count - roomForNew);
  chosen.push(...fresh.slice(0, roomForNew));
  chosen.push(...[...fresh.slice(roomForNew), ...later].slice(0, count - chosen.length));
  return chosen;
}

/** How much an exam run wants a card. Shaky and unseen cards come up most. */
export function examWeight(card: Progress, now: Date): number {
  if (card.reviewCount === 0) return 4;
  const misses = card.missCount / card.reviewCount;
  let weight = 1 + misses * 4;
  if (isWeak(card)) weight += 4;
  if (isDue(card, now)) weight += 2;
  return weight / (1 + Math.max(0, card.rightInARow - 1) * 0.4);
}

/** A random draw in which heavier cards are likelier, without repeats. */
export function chooseForExam<T extends Progress>(
  cards: T[],
  now: Date,
  random: Random,
  count = RUN_CARDS,
): T[] {
  return cards
    .map((card) => ({
      card,
      key: Math.log(random() || Number.MIN_VALUE) / examWeight(card, now),
    }))
    .sort((a, b) => b.key - a.key)
    .slice(0, count)
    .map(({ card }) => card);
}
