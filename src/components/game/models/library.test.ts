import { expect, it } from "vitest";
import { ASSETS, type AssetId } from "@/game/assets/manifest";
import { createModelLibrary } from "./library";

const library = createModelLibrary();
const ids = Object.keys(ASSETS) as AssetId[];

it.each(ids)("builds a sound %s", (id) => {
  const parts = library.get(id);
  expect(library.get(id)).toBe(parts);
  for (const { geometry } of parts) {
    expect(Object.keys(geometry.attributes).sort()).toEqual(["color", "normal", "position"]);
    for (const attribute of Object.values(geometry.attributes)) {
      expect(attribute.count).toBeGreaterThan(0);
      expect((attribute.array as Float32Array).every(Number.isFinite)).toBe(true);
    }
  }
});

it("keeps repeated plants light and the whole set within budget", () => {
  const triangles = (id: AssetId) => library.get(id).reduce((sum, { geometry }) => sum + geometry.getAttribute("position").count / 3, 0);
  expect(triangles("grass")).toBeLessThan(60);
  for (const id of ["daisy", "tulip", "lavender", "bluebell", "fern"] as const) expect(triangles(id), id).toBeLessThan(700);
  for (const id of ids) expect(triangles(id), id).toBeLessThan(40_000);
});
