import { describe, expect, it } from "vitest";
import { chooseDue, chooseForExam } from "../src/study/choose.js";
import { isDay, streak } from "../src/study/days.js";
import { answerCoins, trackCoins } from "../src/study/rewards.js";
import { afterRun, isDue, type Schedule } from "../src/study/schedule.js";

const now = new Date("2027-02-01T12:00:00Z");
const later = (days: number) => new Date(now.getTime() + days * 86_400_000);
const fresh: Schedule = { dueAt: null, intervalDays: 0, ease: 2.3, reviewCount: 0, missCount: 0, rightInARow: 0 };
let id = 0;
const card = (change: Partial<Schedule> = {}) => ({ ...fresh, id: `c${id++}`, ...change });
const many = (n: number, change: Partial<Schedule> = {}) => Array.from({ length: n }, () => card(change));

describe("spaced repetition", () => {
  it("spaces right answers out further each time", () => {
    let state = fresh;
    let when = now;
    const gaps: number[] = [];
    for (let i = 0; i < 6; i++) {
      state = afterRun(state, true, when);
      gaps.push(state.intervalDays);
      when = state.dueAt!;
    }
    expect(gaps.slice(0, 2)).toEqual([1, 3]);
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]).toBeGreaterThan(gaps[i - 1]!);
  });

  it("brings a missed card back tomorrow, then starts the gaps over", () => {
    const known = { ...fresh, dueAt: now, intervalDays: 30, reviewCount: 5, rightInARow: 5 };
    const missed = afterRun(known, false, now);
    expect(missed).toMatchObject({ intervalDays: 1, missCount: 1, rightInARow: 0 });
    expect(isDue(missed, now)).toBe(false);
    expect(isDue(missed, later(0.9))).toBe(true);
    expect(afterRun(missed, true, later(1)).intervalDays).toBe(1);
  });

  it("doesn't push a card away for practising it early", () => {
    const state = afterRun(fresh, true, now);
    let again = state;
    for (let i = 0; i < 5; i++) again = afterRun(again, true, now);
    expect(again.dueAt).toEqual(state.dueAt);
    expect(again.intervalDays).toBe(state.intervalDays);
  });
});

describe("choosing cards", () => {
  it("puts due and often-missed cards first, with room for new ones", () => {
    const weak = many(3, { dueAt: later(-1), missCount: 2, reviewCount: 3 });
    const due = many(20, { dueAt: later(-5), reviewCount: 2, rightInARow: 2 });
    const idle = many(20, { dueAt: later(9), reviewCount: 2, rightInARow: 2 });
    const unseen = many(20);
    const chosen = chooseDue([...idle, ...unseen, ...due, ...weak], now, Math.random);
    expect(chosen).toHaveLength(12);
    expect(new Set(chosen).size).toBe(12);
    for (const c of weak) expect(chosen).toContain(c);
    expect(chosen.filter((c) => unseen.includes(c))).toHaveLength(2);
    expect(chosen.filter((c) => idle.includes(c))).toHaveLength(0);
  });

  it("still fills a run when nothing is due", () => {
    const idle = many(20, { dueAt: later(9), reviewCount: 2, rightInARow: 2 });
    expect(chooseDue(idle, now, Math.random)).toHaveLength(12);
    expect(chooseDue(many(4), now, Math.random)).toHaveLength(4);
    expect(chooseDue([], now, Math.random)).toEqual([]);
  });

  it("weights exam runs towards weak cards without leaving others out", () => {
    const weak = many(10, { dueAt: later(1), missCount: 3, reviewCount: 4 });
    const solid = many(10, { dueAt: later(9), reviewCount: 6, rightInARow: 6 });
    let weakSeen = 0;
    const seen = new Set<string>();
    for (let i = 0; i < 300; i++) {
      for (const c of chooseForExam([...weak, ...solid], now, Math.random, 6)) {
        seen.add(c.id);
        if (weak.includes(c)) weakSeen++;
      }
    }
    expect(weakSeen / 1800).toBeGreaterThan(0.75);
    expect(seen.size).toBe(20);
  });
});

describe("streak", () => {
  const today = "2027-03-10";
  it("forgives one missed day but not two", () => {
    expect(streak(["2027-03-10", "2027-03-09", "2027-03-07"], today)).toEqual({ count: 3, atRisk: false });
    expect(streak(["2027-03-10", "2027-03-07"], today).count).toBe(1);
  });
  it("waits for today, warns after a missed day, then ends", () => {
    expect(streak(["2027-03-09", "2027-03-08"], today)).toEqual({ count: 2, atRisk: false });
    expect(streak(["2027-03-08"], today)).toEqual({ count: 1, atRisk: true });
    expect(streak(["2027-03-07"], today)).toEqual({ count: 0, atRisk: false });
    expect(streak([], today).count).toBe(0);
  });
  it("crosses months, leap days and clock changes", () => {
    expect(streak(["2028-03-01", "2028-02-29", "2028-02-28"], "2028-03-01").count).toBe(3);
    expect(streak(["2027-03-15", "2027-03-14", "2027-03-13"], "2027-03-15").count).toBe(3);
    expect(isDay("2027-02-29")).toBe(false);
    expect(isDay("2027-2-1")).toBe(false);
  });
});

it("pays for answers, not for dodging", () => {
  const run = Array.from({ length: 12 }, (_, i) => ({ cardId: `${i}`, correct: true }));
  expect(answerCoins(run)).toBe(240);
  expect(trackCoins(5000, run)).toBe(100);
  expect(trackCoins(80, [{ cardId: "a", correct: false }])).toBe(0);
  // Missing on purpose never beats knowing it.
  const recovered = [{ cardId: "a", correct: false }, { cardId: "a", correct: true }];
  expect(answerCoins(recovered)).toBeLessThan(answerCoins([{ cardId: "a", correct: true }]));
});
