import { expect, it } from "vitest";
import { SPECIES_IDS } from "@/game/plants/species";
import { PLANT_BUILDERS, PLANT_PARTS } from "./plants";

it.each(SPECIES_IDS)("builds %s with every part of its life, within budget", (species) => {
  const geometry = PLANT_BUILDERS[species]();
  expect(Object.keys(geometry.attributes).sort()).toEqual(["color", "normal", "part", "position", "shine"]);
  for (const attribute of Object.values(geometry.attributes)) expect((attribute.array as Float32Array).every(Number.isFinite)).toBe(true);
  const part = geometry.getAttribute("part");
  expect(new Set(Array.from({ length: part.count }, (_, i) => part.getW(i)))).toEqual(new Set(Object.values(PLANT_PARTS)));
  expect(geometry.getAttribute("position").count / 3).toBeLessThan(9000);
});
