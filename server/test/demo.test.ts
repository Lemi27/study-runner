import { describe, expect, it } from "vitest";
import { closeAnswers, DEMO, FIRST_RUN, pickFirstRun } from "../src/study/demo.js";

const cards = DEMO.lectures.flatMap((l) => l.cards);
const level = (question: string) => {
  const i = DEMO.lectures.map((l) => l.cards.findIndex(([q]) => q === question)).find((n) => n >= 0)!;
  return i < 5 ? "easy" : i < 8 ? "medium" : "hard";
};

/** Works a question out from its text, apart from the answer on the card. */
function solve(question: string): number {
  const sum = /^(\d+) ([+−×÷]) (\d+)$/.exec(question);
  if (sum) {
    const [a, b] = [Number(sum[1]), Number(sum[3])];
    return { "+": a + b, "−": a - b, "×": a * b, "÷": a / b }[sum[2]!]!;
  }
  const power = /^(\d+)([²³⁴⁵⁶⁷⁸⁹])$/.exec(question);
  if (power) return Number(power[1]) ** ("²³⁴⁵⁶⁷⁸⁹".indexOf(power[2]!) + 2);
  const root = /^(³?)√(\d+)$/.exec(question);
  if (!root) throw new Error(`Can't read "${question}"`);
  const n = root[1] ? 3 : 2;
  const found = Array.from({ length: 100 }, (_, i) => i).find((i) => i ** n === Number(root[2]));
  if (found === undefined) throw new Error(`${question} isn't a whole number`);
  return found;
}

describe("the Math course", () => {
  it("has five lectures of ten different cards", () => {
    expect(DEMO.lectures.map((l) => l.name)).toEqual(["Addition", "Subtraction", "Multiplication", "Division", "Exponents & Roots"]);
    for (const { cards } of DEMO.lectures) expect(cards).toHaveLength(10);
    expect(new Set(cards.map(([q]) => q)).size).toBe(50);
  });

  it.each(cards)("%s = %s", (question, answer) => {
    expect(answer).toMatch(/^[1-9]\d*$/);
    expect(String(solve(question))).toBe(answer);
  });

  it("offers wrong answers close to the right one, taken from other cards", () => {
    const place = { smallest: 0, middle: 0, largest: 0 };
    for (const [question, answer] of cards) {
      const right = Number(answer);
      const pairs = closeAnswers(question, answer)!.map((pair) => pair.map(Number));
      expect(pairs.length, question).toBeGreaterThan(0);
      for (const w of pairs.flat()) {
        expect(w).not.toBe(right);
        expect(cards.some(([, a]) => Number(a) === w)).toBe(true);
        // Within 3 for small numbers, within 30% for bigger ones.
        expect(Math.abs(w - right), `${question}: ${w}`).toBeLessThanOrEqual(Math.max(3, right * 0.3));
        if (right >= 100) expect(w).toBeGreaterThanOrEqual(100);
      }
      for (const pair of pairs) {
        expect(new Set(pair).size).toBe(2);
        const bigger = pair.filter((w) => w > right).length;
        place[bigger === 0 ? "largest" : bigger === 1 ? "middle" : "smallest"] += 1 / pairs.length;
      }
    }
    // Picking "always the biggest" or "always the middle" is no better than guessing.
    for (const count of Object.values(place)) {
      expect(count / 50).toBeGreaterThan(0.25);
      expect(count / 50).toBeLessThan(0.42);
    }
  });

  it("leaves other people's cards alone", () => {
    expect(closeAnswers("7 + 5", "13")).toBeUndefined();
    expect(closeAnswers("Capital of Peru", "Lima")).toBeUndefined();
  });

  it("sets a first run from easy to hard across every lecture", () => {
    expect(FIRST_RUN.map(level)).toEqual([...Array(6).fill("easy"), ...Array(3).fill("medium"), ...Array(3).fill("hard")]);
    expect(new Set(FIRST_RUN).size).toBe(12);
    for (const { cards } of DEMO.lectures) expect(cards.some(([q]) => FIRST_RUN.includes(q))).toBe(true);
    const deck = cards.map(([question, answer]) => ({ question, answer }));
    expect(pickFirstRun([...deck].reverse())!.map((c) => c.question)).toEqual(FIRST_RUN);
    expect(pickFirstRun(deck.slice(1))).toBeNull();
  });
});
