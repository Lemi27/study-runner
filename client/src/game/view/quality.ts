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

const KEPT_FOR = 3 * 86_400_000; // then try full quality again

export function savedQuality(): Quality {
  try {
    const { quality, at } = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    const fresh = Date.now() - at < KEPT_FOR;
    if (fresh && (quality === "medium" || quality === "low")) return quality;
  } catch {
    // Storage can be blocked; start at the top and step down as needed.
  }
  return "high";
}

function save(quality: Quality) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ quality, at: Date.now() }));
  } catch {
    // Only costs a few slow seconds next time.
  }
}

const at30 = (seconds: number) => seconds > 0.03 && seconds < 0.0365;

/**
 * Watches frame times and says when to change quality. It goes by the median of
 * two seconds, so one-off stutters don't count. Phones saving battery hold
 * every page to 30 frames a second; if a lighter picture is still at exactly
 * that pace, the phone isn't struggling and the better picture comes back.
 */
export class FrameWatch {
  private times: number[] = [];
  private total = 0;
  private before: { quality: Quality; median: number } | null = null;
  private capped = false;

  /** Returns the quality to change to, or null to stay. */
  frame(seconds: number, quality: Quality): Quality | null {
    if (this.capped || seconds > 0.5) return null; // 0.5: back from a pause
    this.times.push(seconds);
    this.total += seconds;
    if (this.total < 2) return null;
    const median = this.times.sort((a, b) => a - b)[this.times.length >> 1];
    this.times = [];
    this.total = 0;

    if (median <= 1 / 45) {
      if (this.before !== null) save(quality);
      return null;
    }
    if (this.before !== null && at30(this.before.median) && at30(median)) {
      this.capped = true;
      return this.before.quality;
    }
    const next = LOWER[quality];
    if (next === null) save(quality);
    else this.before = { quality, median };
    return next;
  }
}
