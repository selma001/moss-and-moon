import { expect, it } from "vitest";
import { guessTier, lowerTier } from "./quality";

it.each([
  ["Google SwiftShader", 16, false, "low"],
  ["Intel(R) Iris(R) Xe Graphics", 8, false, "medium"],
  ["Intel(R) UHD Graphics", 4, false, "low"],
  ["NVIDIA GeForce RTX 3060", 12, false, "high"],
  ["Apple GPU", 8, true, "medium"],
] as const)("starts %s at the right tier", (renderer, cores, isTouch, tier) => {
  expect(guessTier({ renderer, cores, isTouch })).toBe(tier);
});

it("steps down and stops at low", () => {
  expect([lowerTier("high"), lowerTier("medium"), lowerTier("low")]).toEqual(["medium", "low", "low"]);
});
