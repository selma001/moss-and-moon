import { expect, it } from "vitest";
import { createTapTracker, type PointerSample } from "./tap";

const at = (x: number, change: Partial<PointerSample> = {}): PointerSample => ({ pointerId: 1, pointerType: "mouse", button: 0, x, y: 0, time: 0, ...change });

it("accepts a still or slightly shaky click", () => {
  const taps = createTapTracker();
  taps.press(at(10));
  taps.move(at(13));
  expect(taps.isPressed()).toBe(true);
  expect(taps.release(at(12, { time: 120 }))).toBe(true);
  expect(taps.isPressed()).toBe(false);
});

it("rejects a drag, even one that returns to where it began", () => {
  const taps = createTapTracker();
  taps.press(at(10));
  taps.move(at(80));
  taps.move(at(10));
  expect(taps.release(at(10))).toBe(false);
});

it("rejects a drag whose moves were never reported", () => {
  const taps = createTapTracker();
  taps.press(at(10));
  expect(taps.release(at(90))).toBe(false);
});

it("rejects other buttons, long presses and releases without a press", () => {
  const taps = createTapTracker();
  taps.press(at(10, { button: 2 }));
  expect(taps.release(at(10, { button: 2 }))).toBe(false);
  taps.press(at(10));
  expect(taps.release(at(10, { time: 2000 }))).toBe(false);
  expect(taps.release(at(10))).toBe(false);
});

it("gives fingers more room, and rejects a pinch", () => {
  const taps = createTapTracker();
  const finger = (x: number, pointerId = 1) => at(x, { pointerId, pointerType: "touch" });
  taps.press(finger(10));
  taps.move(finger(19));
  expect(taps.release(finger(19))).toBe(true);
  taps.press(finger(10));
  taps.press(finger(200, 2));
  expect(taps.release(finger(10))).toBe(false);
  expect(taps.release(finger(200, 2))).toBe(false);
  taps.press(finger(10));
  expect(taps.release(finger(10))).toBe(true);
});
