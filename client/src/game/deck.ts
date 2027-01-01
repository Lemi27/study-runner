import type { Card } from "./questions";
import { shuffled, type Random } from "./random";

export type Review = {
  cardId: string;
  correct: boolean;
  /** What the player picked, for the review screen. */
  chosen: string;
};

const RUN_LENGTH = 12;
const EXTRA_FOR_MISSES = 3;

/**
 * The order questions come up in one run. Small decks go round again to fill
 * the run; a missed card comes back two to four questions later.
 */
export class Deck {
  readonly reviews: Review[] = [];
  private queue: { card: Card; filler: boolean }[] = [];
  private asked = 0;
  private readonly planned: number;
  private readonly random: Random;

  constructor(cards: readonly Card[], random: Random, length = RUN_LENGTH, inOrder = false) {
    this.random = random;
    this.planned = Math.min(length, Math.max(cards.length, 1) * 3);
    for (let round = 0; this.queue.length < this.planned; round++) {
      const next = inOrder ? [...cards] : shuffled(cards, random);
      const last = this.queue.at(-1)?.card;
      if (next.length > 1 && next[0] === last) next.push(next.shift()!);
      for (const card of next) this.queue.push({ card, filler: round > 0 });
    }
    this.queue.length = this.planned;
  }

  /** Questions answered so far, and how many there will be. */
  get progress() {
    return { asked: this.asked, total: this.asked + this.queue.length };
  }

  get current(): Card | null {
    return this.queue[0]?.card ?? null;
  }

  answer(chosen: string): boolean {
    const card = this.queue.shift()!.card;
    this.asked++;
    const correct = chosen === card.answer;
    this.reviews.push({ cardId: card.id, correct, chosen });
    if (!correct) this.bringBack(card);
    return correct;
  }

  private bringBack(card: Card) {
    // The card may already be coming up again; replace that with a sooner one.
    const again = this.queue.findIndex((q) => q.card === card);
    if (again >= 0) this.queue.splice(again, 1);

    const limit = this.planned + EXTRA_FOR_MISSES;
    if (this.asked + this.queue.length >= limit) {
      const filler = this.queue.findLastIndex((q) => q.filler);
      if (filler < 0) return;
      this.queue.splice(filler, 1);
    }
    const gap = 1 + Math.floor(this.random() * 3);
    this.queue.splice(Math.min(gap, this.queue.length), 0, {
      card,
      filler: false,
    });
  }
}
