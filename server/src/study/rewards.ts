export type Answer = { cardId: string; correct: boolean };

const RIGHT = 20;
const RECOVERED = 10; // right after missing it earlier in the run
const REPEAT = 5; // already right in this run; small decks go round again
const FINISH = 30;
export const GOAL_BONUS = 50;
/** Coins on the road can never outweigh studying. */
const TRACK_LIMIT = 60;
const FINISH_MINIMUM = 6;

export function answerCoins(answers: Answer[]): number {
  const right = new Set<string>();
  const missed = new Set<string>();
  let coins = 0;
  for (const { cardId, correct } of answers) {
    if (!correct) {
      missed.add(cardId);
      continue;
    }
    if (right.has(cardId)) coins += REPEAT;
    else coins += missed.has(cardId) ? RECOVERED : RIGHT;
    right.add(cardId);
  }
  return coins;
}

export function trackCoins(pickedUp: number, answers: Answer[]): number {
  // At most a quarter of what the answers earned, so skipping study never pays.
  return Math.min(pickedUp, TRACK_LIMIT, Math.floor(answerCoins(answers) / 4));
}

export function finishCoins(finished: boolean, answers: Answer[]): number {
  return finished && answers.length >= FINISH_MINIMUM ? FINISH : 0;
}
