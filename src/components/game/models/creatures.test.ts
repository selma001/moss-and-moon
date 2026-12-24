import { expect, it } from "vitest";
import { CREATURE_SPECIES_IDS } from "@/game/creatures/species";
import { CREATURE_BUILDERS, CREATURE_PARTS } from "./creatures";

it.each(CREATURE_SPECIES_IDS)("builds %s with a face and moving parts, within budget", (species) => {
  const geometry = CREATURE_BUILDERS[species]();
  expect(Object.keys(geometry.attributes).sort()).toEqual(["color", "normal", "part", "position", "shine"]);
  for (const attribute of Object.values(geometry.attributes)) expect((attribute.array as Float32Array).every(Number.isFinite)).toBe(true);
  const part = geometry.getAttribute("part");
  const used = new Set(Array.from({ length: part.count }, (_, i) => part.getW(i)));
  const { leftFoot, rightFoot, ...others } = CREATURE_PARTS;
  // Lumis float, and have no feet.
  expect(used).toEqual(new Set(species === "lumi" ? Object.values(others) : [...Object.values(others), leftFoot, rightFoot]));
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  expect(min.y).toBeGreaterThan(-0.05);
  expect(max.y).toBeLessThan(0.65);
  expect((geometry.index?.count ?? geometry.getAttribute("position").count) / 3).toBeLessThan(7000);
});
