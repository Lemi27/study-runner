import { expect, it } from "vitest";
import { countdown, daysBetween, localDay } from "./days";

it("uses the local calendar, not UTC", () => {
  expect(localDay(new Date(2027, 0, 5, 23, 59))).toBe("2027-01-05");
  expect(localDay(new Date(2027, 0, 6, 0, 1))).toBe("2027-01-06");
});

it("counts down to a date across months", () => {
  expect(daysBetween("2027-02-27", "2027-03-02")).toBe(3);
  expect(countdown("2027-03-02", "2027-02-27")).toBe("3 days");
  expect(countdown("2027-03-02", "2027-03-01")).toBe("Tomorrow");
  expect(countdown("2027-03-02", "2027-03-02")).toBe("Today");
  expect(countdown("2027-03-02", "2027-03-03")).toBe("Done");
});
