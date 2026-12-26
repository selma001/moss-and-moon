import { describe, expect, it } from "vitest";
import { createIsland, PLACES } from "../terrain/island";
import { createLayout } from "../terrain/layout";
import { collect, discover, gather, inspect } from "./actions";
import { KINDS } from "./kinds";
import { createFirstPlants, createMoonrestPlants } from "../plants/first-plants";
import { createPlant } from "../plants/plants";
import { createIslandObjects, createPlantObjects, isBehindGround, pickSizeOf } from "./objects";

const build = (seed: number) => {
  const island = createIsland(seed);
  const layout = createLayout(island, seed);
  return { island, layout, objects: [...createIslandObjects(island, layout), ...createPlantObjects(island, [...createFirstPlants(seed, 0), ...createMoonrestPlants(seed, 0)])] };
};

it("makes plants easier to point at as they grow", () => {
  const plant = createPlant("sunflower", "a", { x: 0, z: 0 }, 0);
  const sizes = (["seed", "young", "mature"] as const).map((stage) => pickSizeOf({ ...plant, stage, progress: 0.5 }));
  expect(sizes[0]).toBeGreaterThan(0.2);
  expect(sizes[1]).toBeGreaterThan(sizes[0]!);
  expect(sizes[2]).toBe(1);
});

describe.each([1, 99, 123456, 4294967295])("island %i", (seed) => {
  const { layout, objects } = build(seed);

  it("has stable, unique ids", () => {
    const ids = objects.map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(build(seed).objects).toEqual(objects);
  });

  it("has every kind of object", () => {
    const names = new Set(objects.map(({ kind }) => kind.name));
    for (const { name } of Object.values(KINDS)) expect(names, name).toContain(name);
  });

  it("points at model copies that exist, each belonging to one object", () => {
    const seen = new Set<string>();
    for (const { id, parts } of objects) {
      for (const { asset, index } of parts) {
        expect(layout.placements[asset]?.[index], `${id}: ${asset} ${index}`).toBeDefined();
        expect(seen.has(`${asset} ${index}`), `${id}: ${asset} ${index}`).toBe(false);
        seen.add(`${asset} ${index}`);
      }
    }
  });

  it("gives every object a shape to point at and a line to light up", () => {
    for (const { id, shapes, outlines } of objects) {
      expect(shapes.length, id).toBeGreaterThan(0);
      expect(outlines.length, id).toBeGreaterThan(0);
      for (const { center, half } of shapes) {
        expect([...center, ...half].every(Number.isFinite), id).toBe(true);
        expect(Math.min(...half), id).toBeGreaterThan(0);
      }
      expect(outlines.flat(2).every(Number.isFinite), id).toBe(true);
    }
  });
});

it("only uses registered actions, and offers discovery exactly where there is a secret", () => {
  for (const kind of Object.values(KINDS)) {
    for (const action of kind.actions) expect([inspect.id, discover.id, collect.id, gather.id]).toContain(action);
    expect((kind.actions as readonly string[]).includes("discover"), kind.name).toBe("secret" in kind);
  }
});

it("knows when the ground is in the way", () => {
  const { island } = build(1);
  const { blossomTree, pond } = PLACES;
  const behindHill = [blossomTree.x - 0.4, island.heightAt(blossomTree.x - 0.4, blossomTree.z - 1.7) + 0.05, blossomTree.z - 1.7] as const;
  expect(isBehindGround(island, [blossomTree.x, 1.6, 20], behindHill)).toBe(true);
  expect(isBehindGround(island, [blossomTree.x, 20, 0], behindHill)).toBe(false);
  expect(isBehindGround(island, [pond.x, 8, 20], [pond.x, 0.3, pond.z])).toBe(false);
});
