import { expect, it } from "vitest";
import { ASSETS, type AssetId } from "@/game/assets/manifest";
import { DECORATION_IDS, shapeOf } from "@/game/placement/decorations";
import { createModelLibrary } from "./library";

const library = createModelLibrary();
const ids = Object.keys(ASSETS) as AssetId[];

it.each(ids)("builds a sound %s", (id) => {
  const parts = library.get(id);
  expect(library.get(id)).toBe(parts);
  for (const { geometry, material } of parts) {
    expect(Object.keys(geometry.attributes).sort()).toEqual(["color", "normal", "position", ...(material === "crafted" ? ["shine"] : [])]);
    for (const attribute of Object.values(geometry.attributes)) {
      expect(attribute.count).toBeGreaterThan(0);
      expect((attribute.array as Float32Array).every(Number.isFinite)).toBe(true);
    }
  }
});

it.each(DECORATION_IDS)("draws a placed %s in one go, and inside the space it claims", (id) => {
  const parts = library.get(id);
  expect(parts).toHaveLength(1);
  const position = parts[0]!.geometry.getAttribute("position");
  const { footprint, height } = shapeOf(id);
  let highest = 0;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    highest = Math.max(highest, y);
    // Roofs and arms may reach out a little, but nothing stands on the ground outside of the footprint.
    const outside = Math.min(...footprint.map(([right, front, radius]) => Math.hypot(x - right, z - front) - radius));
    expect(outside, `${x}, ${y}, ${z}`).toBeLessThan(y < 0.1 ? 0.12 : 0.3);
  }
  expect(Math.abs(highest - height)).toBeLessThan(0.2);
});

it("keeps repeated plants light and the whole set within budget", () => {
  const triangles = (id: AssetId) => library.get(id).reduce((sum, { geometry }) => sum + geometry.getAttribute("position").count / 3, 0);
  expect(triangles("grass")).toBeLessThan(60);
  for (const id of ["daisy", "tulip", "lavender", "bluebell", "fern"] as const) expect(triangles(id), id).toBeLessThan(700);
  for (const id of ids) expect(triangles(id), id).toBeLessThan(40_000);
});
