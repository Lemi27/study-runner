import { shuffled, type Random } from "./random";

export type Card = { id: string; question: string; answer: string };

/** Two texts that read the same to a person count as the same. */
export function normalise(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, " ").replace(/[.\s]+$/, "");
}

function kind(answer: string): "number" | "short" | "long" {
  if (/^[^a-z]*\d[\d\s.,:/%-]*[^\s]{0,4}$/i.test(answer.trim())) return "number";
  return answer.trim().split(/\s+/).length <= 3 ? "short" : "long";
}

/**
 * Wrong answers for a card, best first. `pool` is every card that may lend an
 * answer, nearest first (same lecture, then same course, then the rest).
 * Answers that look like the right one are preferred, never repeated, and never
 * taken from a card asking the same question, since those could be right too.
 */
export function wrongAnswers(
  card: Card,
  pool: readonly Card[],
  count: number,
  random: Random,
): string[] {
  const question = normalise(card.question);
  const seen = new Set([normalise(card.answer)]);
  for (const other of pool) {
    if (normalise(other.question) === question) seen.add(normalise(other.answer));
  }

  const candidates: { answer: string; score: number }[] = [];
  pool.forEach((other, index) => {
    const key = normalise(other.answer);
    if (seen.has(key)) return;
    seen.add(key);
    const sameKind = kind(other.answer) === kind(card.answer);
    candidates.push({
      answer: other.answer,
      score: (sameKind ? 1 : 0) + random() * 1.2 - (index / pool.length) * 0.6,
    });
  });
  return candidates
    .sort((a, b) => b.score - a.score)
    .slice(0, count)
    .map((c) => c.answer);
}

/** The right answer mixed in with up to `choices - 1` wrong ones. */
export function buildOptions(
  card: Card,
  pool: readonly Card[],
  random: Random,
  choices = 3,
): string[] {
  return shuffled(
    [card.answer, ...wrongAnswers(card, pool, choices - 1, random)],
    random,
  );
}

/** A deck needs two different answers, or every question answers itself. */
export function canPlay(cards: readonly Card[]): boolean {
  return new Set(cards.map((c) => normalise(c.answer))).size >= 2;
}
