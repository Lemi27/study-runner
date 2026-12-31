import { expect, it } from "vitest";
import { FrameWatch } from "./quality";

function feed(watch: FrameWatch, ms: number, frames: number) {
  for (let i = 0; i < frames; i++) {
    const next = watch.frame(ms / 1000, "high");
    if (next !== null) return next;
  }
  return null;
}

it("steps down only when most frames are slow", () => {
  expect(feed(new FrameWatch(), 16.7, 600)).toBeNull();
  expect(feed(new FrameWatch(), 34, 120)).toBe("medium");
  // One long stutter, or a pause, isn't a slow phone.
  const watch = new FrameWatch();
  expect(watch.frame(0.3, "high")).toBeNull();
  expect(watch.frame(40, "high")).toBeNull();
  expect(feed(watch, 16.7, 600)).toBeNull();
});
