import { expect, it } from "vitest";
import { formatDuration, formatTime, MINUTES_PER_DAY, phaseAt, readClock } from "./clock";

it("starts at 7:00 on day 1", () => {
  expect(readClock(0)).toEqual({ day: 1, minuteOfDay: 420, phase: "dawn" });
});

it("rolls over to the next day at midnight", () => {
  const midnight = MINUTES_PER_DAY - 420;
  expect(readClock(midnight - 1)).toMatchObject({ day: 1, minuteOfDay: 1439 });
  expect(readClock(midnight)).toMatchObject({ day: 2, minuteOfDay: 0, phase: "night" });
});

it("moves through every phase in order", () => {
  expect([0, 300, 450, 1050, 1200].map(phaseAt)).toEqual(["night", "dawn", "day", "dusk", "night"]);
});

it("formats times and durations", () => {
  expect(formatTime(429)).toBe("7:00");
  expect(formatTime(1439)).toBe("23:50");
  expect([1, 45, 60, 1439, 1440, 4400].map(formatDuration)).toEqual([
    "1 minute", "45 minutes", "1 hour", "23 hours", "1 day", "3 days",
  ]);
});
