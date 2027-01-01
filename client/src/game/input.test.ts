import { expect, it } from "vitest";
import { Swipe } from "./input";

function trace(points: [x: number, y: number][]) {
  const swipe = new Swipe(...points[0]);
  return points.slice(1).flatMap(([x, y]) => swipe.drag(x, y) ?? []);
}

it("makes one move from one swipe, however long, wobbly or springy", () => {
  expect(trace([[0, 0], [15, 1], [30, 2], [60, 5], [140, 20], [220, 45]])).toEqual(["right"]);
  // The finger rolls back a little before it lifts.
  expect(trace([[200, 0], [165, 3], [150, 5], [156, 6], [170, 8]])).toEqual(["left"]);
  // One big jump between two events.
  expect(trace([[0, 300], [4, 120], [6, 110], [10, 118]])).toEqual(["jump"]);
  expect(trace([[0, 0], [10, 10], [20, 5]])).toEqual([]);
});

it("reads a clear turn as a second move", () => {
  expect(trace([[0, 200], [40, 200], [80, 198], [84, 170], [85, 140]])).toEqual(["right", "jump"]);
  expect(trace([[0, 0], [60, 0], [100, 0], [70, 0], [50, 0]])).toEqual(["right", "left"]);
});
