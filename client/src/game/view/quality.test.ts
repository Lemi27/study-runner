import { expect, it } from "vitest";
import { FrameWatch, type Quality } from "./quality";

function feed(watch: FrameWatch, ms: number, frames: number, quality: Quality = "high") {
  for (let i = 0; i < frames; i++) {
    const next = watch.frame(ms / 1000, quality);
    if (next !== null) return next;
  }
  return null;
}

it("steps down only when most frames are slow", () => {
  expect(feed(new FrameWatch(), 16.7, 600)).toBeNull();
  const slow = new FrameWatch();
  expect(feed(slow, 45, 60)).toBe("medium");
  expect(feed(slow, 28, 100, "medium")).toBe("low");
  // One long stutter, or a pause, isn't a slow phone.
  const watch = new FrameWatch();
  expect(watch.frame(0.3, "high")).toBeNull();
  expect(watch.frame(40, "high")).toBeNull();
  expect(feed(watch, 16.7, 600)).toBeNull();
});

it("goes back up when the phone itself is holding 30 frames a second", () => {
  const watch = new FrameWatch();
  expect(feed(watch, 33.3, 80)).toBe("medium");
  expect(feed(watch, 33.3, 80, "medium")).toBe("high");
  expect(feed(watch, 33.3, 600)).toBeNull();
});
