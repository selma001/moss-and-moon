import { expect, it } from "vitest";
import { createRng } from "./random";

const draw = (seed: number, stream: string) => {
  const rng = createRng(seed, stream);
  return Array.from({ length: 20 }, () => rng.next());
};

it("repeats for the same seed and stream, and differs otherwise", () => {
  expect(draw(5, "a")).toEqual(draw(5, "a"));
  expect(draw(5, "a")).not.toEqual(draw(6, "a"));
  expect(draw(5, "a")).not.toEqual(draw(5, "b"));
});

it("is roughly uniform and stays in range", () => {
  const rng = createRng(1, "uniform");
  const values = Array.from({ length: 10_000 }, () => rng.next());
  expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
  expect(Math.max(...values)).toBeLessThan(1);
  expect(values.reduce((a, b) => a + b) / values.length).toBeCloseTo(0.5, 1);
});
