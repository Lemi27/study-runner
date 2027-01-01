import { describe, expect, it } from "vitest";
import { askable, buildOptions, canRun, normalise, type Card } from "./questions";
import { seededRandom, shuffled } from "./random";

const card = (id: string, answer: string, question = `Q${id}`): Card => ({
  id,
  question,
  answer,
});

describe("answer options", () => {
  const cards = [
    card("1", "Paris"),
    card("2", "paris "),
    card("3", "Rome"),
    card("4", "Oslo"),
    card("5", "ROME."),
    card("6", "Lima"),
  ];

  it("always holds the right answer once and never shows duplicates", () => {
    for (let seed = 0; seed < 300; seed++) {
      const random = seededRandom(seed);
      for (const c of cards) {
        const options = buildOptions(c, cards, random);
        expect(options).toHaveLength(3);
        const keys = options.map(normalise);
        expect(new Set(keys).size).toBe(3);
        expect(options.filter((o) => o === c.answer)).toHaveLength(1);
      }
    }
  });

  it("varies wrong answers and the place of the right one", () => {
    const random = seededRandom(1);
    const wrong = new Set<string>();
    const places = new Set<number>();
    for (let i = 0; i < 100; i++) {
      const options = buildOptions(cards[0], cards, random);
      places.add(options.indexOf("Paris"));
      options.filter((o) => o !== "Paris").forEach((o) => wrong.add(normalise(o)));
    }
    expect(places.size).toBe(3);
    expect(wrong).toEqual(new Set(["rome", "oslo", "lima"]));
  });

  it("never offers another correct answer to the same question as wrong", () => {
    const twins = [
      card("1", "2", "Name a prime"),
      card("2", "3", "name a prime "),
      card("3", "4"),
      card("4", "6"),
    ];
    for (let seed = 0; seed < 50; seed++) {
      expect(buildOptions(twins[0], twins, seededRandom(seed))).not.toContain("3");
    }
  });

  it("prefers wrong answers that look like the right one", () => {
    const mixed = [
      card("1", "1945"),
      card("2", "The process by which plants turn light into sugar"),
      card("3", "1918"),
      card("4", "A long explanation about something else entirely here"),
      card("5", "1066"),
    ];
    let numeric = 0;
    for (let seed = 0; seed < 100; seed++) {
      const options = buildOptions(mixed[0], mixed, seededRandom(seed));
      numeric += options.filter((o) => /^\d+$/.test(o)).length - 1;
    }
    expect(numeric).toBeGreaterThan(140);
  });

  it("uses the wrong answers a card brings before any others", () => {
    const sum = { ...card("0", "424"), wrong: [["414", "432"], ["432", "434"], ["424", "414"]] };
    const pool = [sum, ...["7", "12", "9", "61"].map((a, i) => card(`${i + 1}`, a))];
    const seen = new Set<string>();
    for (let seed = 0; seed < 60; seed++) {
      const options = buildOptions(sum, pool, seededRandom(seed));
      expect(new Set(options).size).toBe(3);
      expect(options).toContain("424");
      options.forEach((o) => seen.add(o));
    }
    expect([...seen].sort()).toEqual(["414", "424", "432", "434"]);
  });

  it("only asks cards that have a possible wrong answer", () => {
    const ask = (...list: Card[]) => askable(list, list).length;
    expect(ask()).toBe(0);
    expect(ask(card("1", "a"), card("2", " A "))).toBe(0);
    expect(ask(card("1", "a", "Same?"), card("2", "b", "Same?"))).toBe(0);
    expect(ask(card("1", "a"), card("2", "b"))).toBe(2);
    expect(canRun([])).toBe(false);
    expect(canRun([card("1", "a", "Same?"), card("2", "b", "Same?")])).toBe(false);
    expect(canRun([card("1", "a"), card("2", "A"), card("3", "b")])).toBe(true);
  });

  it("takes wrong answers from the same lecture when it can", () => {
    const from = (id: string, lectureId: string, courseId: string) => ({ ...card(id, `Word ${id}`), lectureId, courseId });
    const near = ["1", "2", "3", "4"].map((id) => from(id, "l1", "c1"));
    const far = ["5", "6", "7", "8", "9"].map((id) => from(id, "l9", "c9"));
    for (let seed = 0; seed < 60; seed++) {
      const options = buildOptions(near[0], [...far, ...near], seededRandom(seed));
      for (const option of options) expect(near.map((c) => c.answer)).toContain(option);
    }
  });
});

it("shuffles without losing cards and in different orders", () => {
  const items = [1, 2, 3, 4, 5, 6];
  const orders = new Set<string>();
  for (let seed = 0; seed < 50; seed++) {
    const result = shuffled(items, seededRandom(seed));
    expect([...result].sort()).toEqual(items);
    orders.add(result.join());
  }
  expect(orders.size).toBeGreaterThan(40);
});
