import { Deck } from "./deck";
import { buildOptions, type Card, type Lender } from "./questions";
import type { Random } from "./random";
import {
  AIR_TIME,
  buildSegment,
  JUMP_HEIGHT,
  LANE_WIDTH,
  speedAt,
  type Coin,
  type Obstacle,
  type SafeStep,
} from "./track";

// The rules of a run, with no drawing, sound or clock of its own. Everything
// random comes from `random`, so a seed replays the same run.

export type Phase =
  | "running"
  | "question" // stopped at a gate, waiting for an answer
  | "missed" // showing the right answer until the player moves on
  | "countdown"
  | "finished" // crossed the finish line
  | "over"; // out of lives

export type Move = "left" | "right" | "jump" | "slide";

export type GameEvent =
  | { type: "lane" | "jump" | "slide" | "land" | "gate" | "correct" | "wrong" }
  | { type: "tick" | "go" | "finished" | "over" }
  | { type: "coin"; coin: Coin }
  | { type: "crash"; obstacle: Obstacle };

export type Gate = {
  at: number;
  card: Card;
  /** Lane by lane. Two when the deck has only two different answers. */
  options: string[];
  /** Which lane was picked; null until answered. */
  chosen: number | null;
};

export const MAX_LIVES = 3;
export const COUNTDOWN = 2.1;
const SLIDE_TIME = 0.62;
const LANE_SPEED = LANE_WIDTH / 0.15;
const GRAVITY = (8 * JUMP_HEIGHT) / AIR_TIME ** 2;
const JUMP_VELOCITY = (GRAVITY * AIR_TIME) / 2;
const GATE_STOP = 7.5; // where the runner stops, before the gate
const BRAKING = 14;
const HURT_TIME = 1.7;
const STEP = 1 / 120;
const QUICK_GATE = 57; // metres: about five seconds from a standing start
const PLAYER_HALF_DEPTH = 0.3;

export class Game {
  phase: Phase = "running";
  distance = 0;
  speed = 0;
  lives = MAX_LIVES;
  coinsCollected = 0;
  /** Seconds spent running, not answering. */
  runTime = 0;
  countdown = 0;
  hurt = 0;

  lane = 1;
  x = 0;
  y = 0;
  velocityY = 0;
  slide = 0;

  obstacles: Obstacle[] = [];
  coins: Coin[] = [];
  gate: Gate | null = null;
  finishAt: number | null = null;
  safePath: SafeStep[] = [];
  level = 0;

  readonly deck: Deck;
  private readonly pool: readonly Lender[];
  private readonly random: Random;
  private events: GameEvent[] = [];
  private carry = 0;
  private pace = 1;
  private lastId = 0;
  private wantsSlide = false;

  constructor(options: {
    cards: readonly Card[];
    pool: readonly Lender[];
    random: Random;
    length?: number;
    /** Puts the first question about five seconds in. */
    quickStart?: boolean;
    /** Asks the cards as listed instead of shuffling. */
    inOrder?: boolean;
  }) {
    this.random = options.random;
    this.pool = options.pool;
    this.deck = new Deck(options.cards, options.random, options.length, options.inOrder);
    this.layOut(options.quickStart ? 22 : 26, options.quickStart);
  }

  get grounded() {
    return this.y === 0 && this.velocityY === 0;
  }

  get ended() {
    return this.phase === "finished" || this.phase === "over";
  }

  takeEvents(): GameEvent[] {
    const events = this.events;
    this.events = [];
    return events;
  }

  /** Moves time on. Long gaps (a stutter) are cut short rather than jumped. */
  advance(seconds: number) {
    this.carry += Math.min(seconds, 0.1);
    while (this.carry >= STEP) {
      this.carry -= STEP;
      this.step(STEP);
    }
  }

  move(move: Move) {
    if (this.phase !== "running" && this.phase !== "countdown") return;
    if (move === "left" || move === "right") {
      const lane = Math.min(2, Math.max(0, this.lane + (move === "left" ? -1 : 1)));
      if (lane === this.lane) return;
      this.lane = lane;
      this.events.push({ type: "lane" });
      return;
    }
    if (this.phase === "countdown") return;
    if (move === "jump" && this.grounded) {
      this.slide = 0;
      this.velocityY = JUMP_VELOCITY;
      this.events.push({ type: "jump" });
    } else if (move === "slide") {
      if (this.grounded) this.startSlide();
      else {
        // Dive: drop fast and slide on landing.
        this.velocityY = Math.min(this.velocityY, -JUMP_VELOCITY * 1.6);
        this.wantsSlide = true;
      }
    }
  }

  /** Answers the open question by lane. */
  answer(lane: number) {
    const gate = this.gate;
    if (this.phase !== "question" || gate === null) return;
    if (gate.options[lane] === undefined) return;
    gate.chosen = lane;
    this.lane = gate.options.indexOf(gate.card.answer);
    if (this.deck.answer(gate.options[lane])) {
      this.events.push({ type: "correct" });
      this.startCountdown();
      return;
    }
    this.lives--;
    this.phase = "missed";
    this.events.push({ type: "wrong" });
  }

  /** Leaves the right answer once the player has read it. */
  carryOn() {
    if (this.phase !== "missed") return;
    if (this.lives <= 0) this.end("over");
    else this.startCountdown();
  }

  private startCountdown() {
    this.phase = "countdown";
    this.countdown = COUNTDOWN;
    this.level++;
    this.layOut(this.gate!.at + 24);
    this.events.push({ type: "tick" });
  }

  private startSlide() {
    this.slide = SLIDE_TIME;
    this.events.push({ type: "slide" });
  }

  private end(phase: "finished" | "over") {
    this.phase = phase;
    this.events.push({ type: phase });
  }

  /** Builds the next stretch and the gate, or finish line, that ends it. */
  private layOut(start: number, quick = false) {
    const nextId = () => ++this.lastId;
    const passed = this.distance - 12;
    this.obstacles = this.obstacles.filter((o) => o.at + o.length > passed);
    this.coins = this.coins.filter((c) => !c.taken && c.at > passed);

    if (this.deck.current === null) {
      // The last question is done: a victory lap of coins, no obstacles.
      this.safePath = [];
      this.finishAt = start + 46;
      for (let i = 0; i < 9; i++) {
        this.coins.push({
          id: nextId(),
          lane: Math.floor(i / 3),
          at: start + i * 4,
          y: 0.9,
          taken: false,
        });
      }
      return;
    }
    const segment = buildSegment(this.level, start, this.lane, this.random, nextId, quick ? 2 : undefined);
    this.obstacles.push(...segment.obstacles);
    this.coins.push(...segment.coins);
    this.safePath = segment.safePath;
    this.nextGateAt = quick ? QUICK_GATE : segment.end + 20 + speedAt(this.level) * 0.6;
  }

  /** Where the next gate stands; drawn before its question is chosen. */
  nextGateAt: number | null = null;

  private step(dt: number) {
    if (this.phase === "countdown") {
      const before = Math.ceil((this.countdown / COUNTDOWN) * 3);
      this.countdown = Math.max(0, this.countdown - dt);
      const now = Math.ceil((this.countdown / COUNTDOWN) * 3);
      this.moveSideways(dt);
      if (this.countdown === 0) {
        this.phase = "running";
        this.speed = 4;
        this.pace = 1;
        this.events.push({ type: "go" });
      } else if (now < before) this.events.push({ type: "tick" });
      return;
    }
    if (this.phase === "question" || this.phase === "missed") {
      this.moveSideways(dt);
      return;
    }
    if (this.ended) {
      this.speed = Math.max(0, this.speed - 16 * dt);
      this.distance += this.speed * dt;
      this.moveVertically(dt);
      return;
    }

    this.runTime += dt;
    this.hurt = Math.max(0, this.hurt - dt);
    this.pace = Math.min(1, this.pace + dt * 0.45);

    // Brake smoothly into the gate; otherwise build up to this stretch's speed.
    let target = speedAt(this.level) * this.pace;
    if (this.nextGateAt !== null) {
      const left = this.nextGateAt - GATE_STOP - this.distance;
      if (left <= 0.02) return this.openGate();
      target = Math.min(target, Math.sqrt(2 * BRAKING * left) + 0.3);
    }
    const change = target > this.speed ? 13 * dt : 60 * dt;
    this.speed += Math.max(-change, Math.min(change, target - this.speed));
    this.distance += this.speed * dt;

    this.moveSideways(dt);
    this.moveVertically(dt);
    this.slide = Math.max(0, this.slide - dt);
    this.collect();
    this.collide();

    // Run on past the banner, so it doesn't hide the celebration.
    if (this.finishAt !== null && this.distance >= this.finishAt + 7) {
      this.end("finished");
    }
  }

  private openGate() {
    const card = this.deck.current!;
    this.speed = 0;
    this.y = 0;
    this.velocityY = 0;
    this.slide = 0;
    this.wantsSlide = false;
    this.hurt = 0;
    this.gate = {
      at: this.nextGateAt!,
      card,
      options: buildOptions(card, this.pool, this.random),
      chosen: null,
    };
    this.nextGateAt = null;
    this.phase = "question";
    this.events.push({ type: "gate" });
  }

  private moveSideways(dt: number) {
    const target = (this.lane - 1) * LANE_WIDTH;
    const step = LANE_SPEED * dt;
    this.x += Math.max(-step, Math.min(step, target - this.x));
  }

  private moveVertically(dt: number) {
    if (this.grounded) return;
    this.y += this.velocityY * dt - (GRAVITY * dt * dt) / 2;
    this.velocityY -= GRAVITY * dt;
    if (this.y > 0) return;
    this.y = 0;
    this.velocityY = 0;
    if (this.wantsSlide && this.phase === "running") this.startSlide();
    else this.events.push({ type: "land" });
    this.wantsSlide = false;
  }

  private collect() {
    for (const coin of this.coins) {
      if (coin.taken || Math.abs(coin.at - this.distance) > 0.8) continue;
      const dx = Math.abs((coin.lane - 1) * LANE_WIDTH - this.x);
      if (dx > 1.1 || Math.abs(coin.y - (this.y + 0.9)) > 1.3) continue;
      coin.taken = true;
      this.coinsCollected++;
      this.events.push({ type: "coin", coin });
    }
  }

  private collide() {
    if (this.hurt > 0) return;
    for (const obstacle of this.obstacles) {
      if (obstacle.hit || !this.touches(obstacle)) continue;
      obstacle.hit = true;
      this.lives--;
      this.hurt = HURT_TIME;
      this.pace = 0.55;
      this.speed *= 0.4;
      this.events.push({ type: "crash", obstacle });
      if (this.lives <= 0) this.end("over");
      return;
    }
  }

  private touches(o: Obstacle): boolean {
    if (this.distance + PLAYER_HALF_DEPTH < o.at) return false;
    if (this.distance - PLAYER_HALF_DEPTH > o.at + o.length) return false;
    // Forgiving at the sides: brushing past an obstacle isn't a crash.
    if (Math.abs((o.lane - 1) * LANE_WIDTH - this.x) > LANE_WIDTH * 0.55) return false;
    if (o.kind === "low") return this.y < 0.75;
    if (o.kind === "bar") return this.slide <= 0;
    return true;
  }
}
