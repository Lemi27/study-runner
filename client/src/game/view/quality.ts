export type Quality = "high" | "medium" | "low";

export type QualitySettings = {
  pixelRatio: number;
  scenery: number;
  particles: number;
  clouds: number;
};

export const QUALITY: Record<Quality, QualitySettings> = {
  high: { pixelRatio: 2, scenery: 1, particles: 260, clouds: 9 },
  medium: { pixelRatio: 1.5, scenery: 0.7, particles: 140, clouds: 6 },
  low: { pixelRatio: 1, scenery: 0.4, particles: 60, clouds: 3 },
};

const KEY = "quality";
const LOWER: Record<Quality, Quality | null> = {
  high: "medium",
  medium: "low",
  low: null,
};

export function savedQuality(): Quality {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "medium" || saved === "low") return saved;
  } catch {
    // Storage can be blocked; start at the top and step down as needed.
  }
  return "high";
}

/**
 * Watches frame times and reports when the picture should be simpler. Ignores
 * one-off stutters: most of a two-second window has to be slow.
 */
export class FrameWatch {
  private slow = 0;
  private frames = 0;
  private time = 0;

  /** Returns the next quality down when the current one is too heavy. */
  frame(seconds: number, quality: Quality): Quality | null {
    if (seconds > 0.5) return null; // came back from a pause
    this.time += seconds;
    this.frames++;
    if (seconds > 1 / 45) this.slow++;
    if (this.time < 2) return null;
    const heavy = this.slow / this.frames > 0.5;
    this.time = this.frames = this.slow = 0;
    const next = heavy ? LOWER[quality] : null;
    if (next !== null) {
      try {
        localStorage.setItem(KEY, next);
      } catch {
        // Only costs another two slow seconds next time.
      }
    }
    return next;
  }
}
