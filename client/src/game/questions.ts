import { pick, shuffled, type Random } from "./random";

export type Card = {
  id: string;
  question: string;
  answer: string;
  lectureId?: string;
  courseId?: string;
  /** Sets of wrong answers made for this card. One is used instead of the pool. */
  wrong?: string[][];
};

/** A card that may lend its answer as a wrong option for others. */
export type Lender = Pick<Card, "question" | "answer" | "lectureId" | "courseId">;

/** Sums and single words. Shown larger, so signs like ² stay easy to read. */
export const isShort = (question: string) => question.length <= 12;

/** Two texts that read the same to a person count as the same. */
export function normalise(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, " ").replace(/[.\s]+$/, "");
}

function kind(answer: string): "number" | "short" | "long" {
  if (/^[^a-z]*\d[\d\s.,:/%-]*[^\s]{0,4}$/i.test(answer.trim())) return "number";
  return answer.trim().split(/\s+/).length <= 3 ? "short" : "long";
}

/** Answers from the same lecture are the most believable; strangers the least. */
function distance(a: Card, b: Lender): number {
  if (a.lectureId === b.lectureId) return 0;
  return a.courseId === b.courseId ? 1 : 2.5;
}

/**
 * Wrong answers for a card, best first. `pool` is every card that may lend an
 * answer; ones from the same lecture, then the same course, come before others.
 * Answers that look like the right one are preferred, never repeated, and never
 * taken from a card asking the same question, since those could be right too.
 */
export function wrongAnswers(
  card: Card,
  pool: readonly Lender[],
  count: number,
  random: Random,
): string[] {
  const question = normalise(card.question);
  const seen = new Set([normalise(card.answer)]);
  for (const other of pool) {
    if (normalise(other.question) === question) seen.add(normalise(other.answer));
  }

  const given = (card.wrong ?? []).filter((set) => set.length >= count && !set.some((a) => seen.has(normalise(a))));
  if (given.length > 0) return pick(given, random).slice(0, count);

  const candidates: { answer: string; score: number }[] = [];
  for (const other of pool) {
    const key = normalise(other.answer);
    if (seen.has(key)) continue;
    seen.add(key);
    const sameKind = kind(other.answer) === kind(card.answer);
    candidates.push({
      answer: other.answer,
      score: (sameKind ? 1 : 0) + random() * 1.2 - distance(card, other),
    });
  }
  return candidates
    .sort((a, b) => b.score - a.score)
    .slice(0, count)
    .map((c) => c.answer);
}

/** The right answer mixed in with up to `choices - 1` wrong ones. */
export function buildOptions(
  card: Card,
  pool: readonly Lender[],
  random: Random,
  choices = 3,
): string[] {
  return shuffled(
    [card.answer, ...wrongAnswers(card, pool, choices - 1, random)],
    random,
  );
}

const canAsk = (card: Card, pool: readonly Lender[]) => wrongAnswers(card, pool, 1, () => 0).length > 0;

/** The cards that can be asked: those with at least one possible wrong answer. */
export function askable<T extends Card>(cards: readonly T[], pool: readonly Lender[]): T[] {
  return cards.filter((card) => canAsk(card, pool));
}

/** Whether a run of just these cards has anything to ask. Stops at the first. */
export const canRun = (cards: readonly Card[]) => cards.some((card) => canAsk(card, cards));
