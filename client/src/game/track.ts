import { pick, type Random } from "./random";

// Distances are in metres along the track, times in seconds.

export const LANES = [0, 1, 2] as const;
export const LANE_WIDTH = 2.3;

/**
 * low   jump over it
 * bar   slide under it
 * block go round it
 * long  go round it; it fills the lane for a while
 */
export type ObstacleKind = "low" | "bar" | "block" | "long";

export type Obstacle = {
  id: number;
  kind: ObstacleKind;
  lane: number;
  /** Where its front edge is, and how far it reaches. */
  at: number;
  length: number;
  /** Picks between looks of the same kind. */
  variant: number;
  hit: boolean;
};

export type Coin = {
  id: number;
  lane: number;
  at: number;
  y: number;
  taken: boolean;
};

export type SafeStep = { at: number; lane: number; kind: ObstacleKind | null };

export type Segment = {
  obstacles: Obstacle[];
  coins: Coin[];
  /** One way through that needs no luck. Tests run it. */
  safePath: SafeStep[];
  end: number;
};

export const AIR_TIME = 0.64;
export const JUMP_HEIGHT = 2;

const TOP_LEVEL = 11;

/** Top running speed in a stretch. Stretches are what lies between gates. */
export function speedAt(level: number): number {
  return 12 + 8 * Math.min(1, level / TOP_LEVEL);
}

/** Time between rows of obstacles: generous at first, brisk at the end. */
function rowGap(level: number): number {
  return 1.25 - 0.4 * Math.min(1, level / TOP_LEVEL);
}

const LENGTHS: Record<ObstacleKind, number> = {
  low: 0.9,
  bar: 0.6,
  block: 1.8,
  long: 7,
};

function kindsFor(level: number): ObstacleKind[] {
  if (level === 0) return ["low", "block"];
  if (level === 1) return ["low", "bar", "block"];
  return ["low", "bar", "block", "block", "long"];
}

/**
 * Lays out one stretch. A safe lane is chosen first and moves at most one lane
 * per row; it only ever holds nothing, a jump or a slide. Everything else is
 * filled in around it, so every stretch can be survived.
 */
export function buildSegment(
  level: number,
  start: number,
  startLane: number,
  random: Random,
  nextId: () => number,
  rowLimit = Infinity,
): Segment {
  const speed = speedAt(level);
  const gap = rowGap(level) * speed;
  const duration = level === 0 ? 8 : 10.5;
  const rows = Math.min(rowLimit, Math.floor((duration * speed) / gap));
  const kinds = kindsFor(level);

  const segment: Segment = { obstacles: [], coins: [], safePath: [], end: start };
  let safe = startLane;
  let previousKind: ObstacleKind | null = null;
  let previousAt = start - gap;

  for (let row = 0; row < rows; row++) {
    const at = start + row * gap;
    const before = safe;
    if (random() < 0.62) {
      safe = Math.min(2, Math.max(0, safe + (random() < 0.5 ? -1 : 1)));
    }

    // What the safe lane holds: sometimes a wall-to-wall jump or slide.
    const roll = random();
    const action: ObstacleKind = kinds.includes("bar") && random() < 0.45 ? "bar" : "low";
    const safeKind = roll < 0.3 + level * 0.02 ? action : null;
    const wide = safeKind !== null && random() < 0.4;

    for (const lane of LANES) {
      let kind: ObstacleKind | null;
      if (lane === safe) kind = safeKind;
      else if (wide) kind = safeKind;
      else kind = random() < 0.45 + level * 0.025 ? pick(kinds, random) : null;
      if (kind === null) continue;

      const fits = kind !== "long" || gap - LENGTHS.long > speed * 0.42;
      const finalKind = fits ? kind : "block";
      segment.obstacles.push({
        id: nextId(),
        kind: finalKind,
        lane,
        at,
        length: LENGTHS[finalKind],
        variant: Math.floor(random() * 3),
        hit: false,
      });
    }
    segment.safePath.push({ at, lane: safe, kind: safeKind });

    if (safeKind === "low" && random() < 0.5) {
      // A little arc that traces the jump.
      const span = speed * AIR_TIME * 0.62;
      const middle = at + LENGTHS.low / 2;
      for (let i = 0; i < 3; i++) {
        const t = i / 2 - 0.5;
        segment.coins.push({
          id: nextId(),
          lane: safe,
          at: middle + t * span,
          y: 0.9 + JUMP_HEIGHT * (1 - 4 * (t * 0.62) ** 2) * 0.8,
          taken: false,
        });
      }
    } else if (row > 0 && random() < 0.2) {
      // A line that leads into the safe lane, clear of the previous row.
      const from = previousAt + LENGTHS.long + 0.8;
      const lane = before === safe || previousKind === null ? safe : before;
      for (let c = at - 0.8; c > Math.max(from, at - 4); c -= 1.7) {
        segment.coins.push({ id: nextId(), lane, at: c, y: 0.9, taken: false });
      }
    }
    previousKind = safeKind;
    previousAt = at;
  }
  segment.end = start + (rows - 1) * gap + LENGTHS.long;
  return segment;
}
