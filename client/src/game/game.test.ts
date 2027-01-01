import { describe, expect, it } from "vitest";
import { steer } from "./bot";
import { Deck } from "./deck";
import { COUNTDOWN, Game, type GameEvent } from "./game";
import type { Card } from "./questions";
import { seededRandom } from "./random";
import { buildSegment } from "./track";

const cards = (n: number): Card[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `c${i}`,
    question: `Question ${i}`,
    answer: `Answer ${i}`,
  }));

function newGame(seed = 1, n = 12, length?: number) {
  const deck = cards(n);
  return new Game({ cards: deck, pool: deck, random: seededRandom(seed), length });
}

/** Runs on, steering unless told not to, until `stop` or two minutes pass. */
function runUntil(game: Game, stop: (g: Game) => boolean, bot = true) {
  const events: GameEvent[] = [];
  for (let t = 0; t < 120 && !stop(game); t += 1 / 60) {
    if (bot) steer(game);
    game.advance(1 / 60);
    events.push(...game.takeEvents());
  }
  expect(stop(game)).toBe(true);
  return events;
}
const atGate = (g: Game) => g.phase === "question";
const right = (g: Game) => g.gate!.options.indexOf(g.gate!.card.answer);
const wrong = (g: Game) => (right(g) + 1) % g.gate!.options.length;

describe("a quick start", () => {
  it("asks the first question about five seconds in, and plays on as usual", () => {
    for (let seed = 0; seed < 300; seed++) {
      const deck = cards(12);
      const game = new Game({ cards: deck, pool: deck, random: seededRandom(seed), quickStart: true });
      const events = runUntil(game, atGate);
      expect(events.some((e) => e.type === "crash"), `seed ${seed}`).toBe(false);
      expect(game.runTime).toBeGreaterThan(4.3);
      expect(game.runTime).toBeLessThan(5.7);
      // Nothing stands between the runner and the gate.
      expect(Math.max(...game.obstacles.map((o) => o.at + o.length), 0)).toBeLessThan(game.distance - 3);
      game.answer(right(game));
      const before = game.runTime;
      runUntil(game, atGate);
      expect(game.runTime - before).toBeGreaterThan(9);
    }
  }, 60_000);

  it("still ends after three crashes, even before the first question", () => {
    const deck = cards(12);
    const game = new Game({ cards: deck, pool: deck, random: seededRandom(1), quickStart: true });
    game.nextGateAt = 500;
    game.obstacles = [20, 45, 70].map((at, id) => ({ id, kind: "block", lane: 1, at, length: 1.8, variant: 0, hit: false }));
    runUntil(game, (g) => g.ended, false);
    expect(game.phase).toBe("over");
    expect(game.deck.reviews).toHaveLength(0);
  });
});

describe("a set order", () => {
  it("asks the cards as listed, and still brings a miss back soon", () => {
    const list = cards(12);
    const order = (deck: Deck, miss?: string) => {
      const asked: string[] = [];
      while (deck.current !== null) {
        const { id, answer } = deck.current;
        deck.answer(id === miss && !asked.includes(id) ? "nope" : answer);
        asked.push(id);
      }
      return asked;
    };
    const ids = list.map((c) => c.id);
    for (let seed = 0; seed < 50; seed++) {
      expect(order(new Deck(list, seededRandom(seed), 12, true))).toEqual(ids);
      const asked = order(new Deck(list, seededRandom(seed), 12, true), "c4");
      const again = asked.lastIndexOf("c4");
      expect(again).toBeGreaterThanOrEqual(6);
      expect(again).toBeLessThanOrEqual(8);
      expect(asked.filter((_, i) => i !== again)).toEqual(ids);
    }
  });
});

describe("obstacles", () => {
  it("can always be survived, from the first stretch to the fastest", () => {
    let jumps = 0;
    let slides = 0;
    for (let seed = 0; seed < 400; seed++) {
      const game = newGame(seed);
      while (!game.ended) {
        const events = runUntil(game, (g) => atGate(g) || g.ended);
        const crash = events.find((e) => e.type === "crash");
        expect(crash, `seed ${seed}, level ${game.level}`).toBeUndefined();
        jumps += events.filter((e) => e.type === "jump").length;
        slides += events.filter((e) => e.type === "slide").length;
        if (atGate(game)) game.answer(right(game));
      }
      expect(game.phase).toBe("finished");
      expect(game.lives).toBe(3);
    }
    expect(jumps).toBeGreaterThan(1000);
    expect(slides).toBeGreaterThan(1000);
  }, 60_000);

  it("never walls off a row and never forces a two-lane hop", () => {
    for (let seed = 0; seed < 500; seed++) {
      for (let level = 0; level < 16; level++) {
        let id = 0;
        const s = buildSegment(level, 0, seed % 3, seededRandom(seed), () => ++id);
        let lane = seed % 3;
        for (const step of s.safePath) {
          expect(Math.abs(step.lane - lane)).toBeLessThanOrEqual(1);
          lane = step.lane;
          const here = s.obstacles.filter((o) => o.at === step.at && o.lane === lane);
          expect(here.map((o) => o.kind)).toEqual(step.kind ? [step.kind] : []);
          expect(["low", "bar", null]).toContain(step.kind);
        }
      }
    }
  });

  it("uses every kind, and gets faster", () => {
    let id = 0;
    const kinds = new Set<string>();
    for (let seed = 0; seed < 20; seed++) {
      buildSegment(6, 0, 1, seededRandom(seed), () => ++id).obstacles.forEach((o) =>
        kinds.add(o.kind),
      );
    }
    expect(kinds).toEqual(new Set(["low", "bar", "block", "long"]));
    const game = newGame(3);
    let top = 0;
    runUntil(game, (g) => ((top = Math.max(top, g.speed)), atGate(g)));
    const first = top;
    while (game.level < 11) {
      game.answer(right(game));
      runUntil(game, (g) => ((top = Math.max(top, g.speed)), atGate(g)));
    }
    expect(top).toBeGreaterThan(first * 1.5);
  });
});

describe("lives", () => {
  it("a crash costs one, with a moment of safety after it", () => {
    const game = newGame(2);
    const events = runUntil(game, (g) => g.lives < 3, false);
    expect(events.filter((e) => e.type === "crash")).toHaveLength(1);
    expect(game.lives).toBe(2);
    expect(game.hurt).toBeGreaterThan(1);
    expect(game.phase).toBe("running");
  });

  it("three crashes end the run, and time then changes nothing", () => {
    let ended = 0;
    for (let seed = 0; seed < 40; seed++) {
      const game = newGame(seed);
      while (!game.ended) {
        runUntil(game, (g) => atGate(g) || g.ended, false);
        if (atGate(game)) game.answer(right(game));
      }
      if (game.phase === "over") {
        ended++;
        expect(game.lives).toBe(0);
        game.advance(0.1);
        game.move("jump");
        expect(game.phase).toBe("over");
      }
    }
    expect(ended).toBeGreaterThan(30);
  });
});

describe("study gates", () => {
  it("wait for as long as it takes", () => {
    const game = newGame();
    runUntil(game, atGate);
    const { distance } = game;
    for (let i = 0; i < 6000; i++) game.advance(0.1);
    expect(game.phase).toBe("question");
    expect(game.distance).toBe(distance);
  });

  it("count down after a right answer, then run on", () => {
    const game = newGame();
    runUntil(game, atGate);
    const { distance } = game;
    game.answer(right(game));
    expect(game.lives).toBe(3);
    expect(game.phase).toBe("countdown");
    for (let t = 0; t < COUNTDOWN - 0.1; t += 0.05) game.advance(0.05);
    expect(game.phase).toBe("countdown");
    expect(game.distance).toBe(distance);
    game.advance(0.1);
    game.advance(0.1);
    expect(game.phase).toBe("running");
  });

  it("a wrong answer costs a life and shows the right one until dismissed", () => {
    const game = newGame();
    runUntil(game, atGate);
    game.answer(wrong(game));
    expect(game.lives).toBe(2);
    expect(game.phase).toBe("missed");
    game.advance(0.1);
    expect(game.phase).toBe("missed");
    game.carryOn();
    expect(game.phase).toBe("countdown");
  });

  it("the third wrong answer ends the run after showing the answer", () => {
    const game = newGame();
    for (let i = 0; i < 3; i++) {
      runUntil(game, atGate);
      game.answer(wrong(game));
      expect(game.phase).toBe("missed");
      game.carryOn();
    }
    expect(game.phase).toBe("over");
    expect(game.deck.reviews).toHaveLength(3);
  });

  it("ignore answers for a door that isn't there", () => {
    const game = newGame(1, 2);
    runUntil(game, atGate);
    expect(game.gate!.options).toHaveLength(2);
    game.answer(2);
    expect(game.phase).toBe("question");
  });
});

describe("deck", () => {
  it("brings a missed card back within a few questions", () => {
    for (let seed = 0; seed < 200; seed++) {
      const deck = new Deck(cards(12), seededRandom(seed));
      deck.answer(deck.current!.answer);
      const missed = deck.current!;
      deck.answer("nope");
      let wait = 1;
      while (deck.current !== missed) {
        deck.answer(deck.current!.answer);
        wait++;
      }
      expect(wait).toBeGreaterThanOrEqual(2);
      expect(wait).toBeLessThanOrEqual(4);
    }
  });

  it("asks every card once when there are enough, in shuffled order", () => {
    const first = new Set<string>();
    for (let seed = 0; seed < 60; seed++) {
      const deck = new Deck(cards(12), seededRandom(seed));
      first.add(deck.current!.id);
      while (deck.current) deck.answer(deck.current.answer);
      expect(new Set(deck.reviews.map((r) => r.cardId)).size).toBe(12);
      expect(deck.reviews).toHaveLength(12);
    }
    expect(first.size).toBeGreaterThan(8);
  });

  it("repeats a small deck without the same card twice in a row", () => {
    for (let seed = 0; seed < 100; seed++) {
      const deck = new Deck(cards(3), seededRandom(seed));
      while (deck.current) deck.answer(deck.current.answer);
      const ids = deck.reviews.map((r) => r.cardId);
      expect(ids).toHaveLength(9);
      ids.forEach((id, i) => expect(id).not.toBe(ids[i - 1]));
    }
  });

  it("always ends, even if every answer is wrong", () => {
    for (const n of [2, 5, 12, 40]) {
      const deck = new Deck(cards(n), seededRandom(n));
      let asked = 0;
      while (deck.current && asked < 100) {
        deck.answer("nope");
        asked++;
      }
      expect(asked).toBeLessThanOrEqual(15);
    }
  });
});

it("a perfect run spends three to five minutes, allowing for reading", () => {
  const game = newGame(7);
  let answers = 0;
  while (!game.ended) {
    runUntil(game, (g) => atGate(g) || g.ended);
    if (atGate(game)) {
      game.answer(right(game));
      answers++;
    }
  }
  // Answers are what pays; coins on the road are a sprinkle on top.
  expect(game.coinsCollected).toBeLessThan(75);
  const minutes = (game.runTime + answers * (COUNTDOWN + 6)) / 60;
  expect(minutes).toBeGreaterThan(3);
  expect(minutes).toBeLessThan(5);
});
