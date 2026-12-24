import { describe, expect, it } from "vitest";
import { ISLAND_BOUNDS } from "@/game/camera/limits";
import { createIsland, PLACES, WATER_LEVEL } from "./island";
import { createLayout, isOpenGround, scatterGrass } from "./layout";

const SEEDS = Array.from({ length: 40 }, (_, i) => i * 104729 + 1);

describe("island", () => {
  it("is fully determined by the seed", () => {
    const [a, b, c] = [createIsland(3), createIsland(3), createIsland(4)];
    expect(createLayout(a, 3)).toEqual(createLayout(b, 3));
    expect(createLayout(a, 3)).not.toEqual(createLayout(c, 4));
  });

  it("keeps the ground above the rock and inside the camera bounds", () => {
    for (const seed of SEEDS.slice(0, 8)) {
      const island = createIsland(seed);
      for (let angle = 0; angle < 6.28; angle += 0.13) {
        const edge = island.edgeAt(angle);
        expect(edge).toBeLessThan(ISLAND_BOUNDS.radius);
        for (let reach = 0; reach <= 1; reach += 0.05) {
          const x = Math.cos(angle) * edge * reach;
          const z = Math.sin(angle) * edge * reach;
          expect(island.heightAt(x, z)).toBeGreaterThan(island.rootAt(x, z));
        }
      }
    }
  });

  it("runs water downhill from the spring, through the pond, to the coast", () => {
    for (const seed of SEEDS) {
      const island = createIsland(seed);
      const [inflow, outflow] = island.streams;
      for (const stream of [inflow, outflow]) {
        stream.slice(1).forEach((point, i) => expect(point.level).toBeLessThanOrEqual(stream[i]!.level));
      }
      expect(inflow[0]!.level).toBeGreaterThan(WATER_LEVEL + 0.3);
      expect(inflow.at(-1)!.level).toBeCloseTo(WATER_LEVEL, 1);
      expect(island.pondReachAt(inflow.at(-1)!.x, inflow.at(-1)!.z)).toBeLessThan(1);
      expect(island.pondReachAt(outflow[0]!.x, outflow[0]!.z)).toBeLessThan(1);
      expect(island.reachAt(outflow.at(-1)!.x, outflow.at(-1)!.z)).toBeCloseTo(1);
    }
  });

  it("holds the water in: beds lie below the surface and the pond has a shore", () => {
    for (const seed of SEEDS) {
      const island = createIsland(seed);
      for (const point of island.streams.flat()) expect(island.heightAt(point.x, point.z)).toBeLessThan(point.level);
      expect(island.heightAt(PLACES.pond.x, PLACES.pond.z)).toBeLessThan(WATER_LEVEL - 0.2);
      for (let angle = 0; angle < 6.28; angle += 0.05) {
        let distance = 1;
        const at = () => [PLACES.pond.x + Math.cos(angle) * distance, PLACES.pond.z + Math.sin(angle) * distance] as const;
        while (island.pondReachAt(...at()) < 1.14) distance += 0.01;
        // The stream mouths are open on purpose.
        if (island.streamReachAt(...at()) > 3.4) expect(island.heightAt(...at())).toBeGreaterThan(WATER_LEVEL);
      }
    }
  });
});

describe("layout", () => {
  it("stands every tree, rock and flower on dry land, on every seed", () => {
    for (const seed of SEEDS) {
      const island = createIsland(seed);
      const { placements } = createLayout(island, seed);
      for (const asset of ["round-tree", "conifer", "birch", "blossom-tree", "bush", "rock", "daisy", "tulip", "lavender", "bluebell", "lantern"] as const) {
        for (const { x, y, z } of placements[asset]!) {
          expect(island.reachAt(x, z), `${asset} at ${x}, ${z}`).toBeLessThan(0.94);
          expect(island.pondReachAt(x, z), `${asset} at ${x}, ${z}`).toBeGreaterThan(1);
          expect(island.streamReachAt(x, z), `${asset} at ${x}, ${z}`).toBeGreaterThan(1);
          expect(Number.isFinite(y)).toBe(true);
        }
      }
    }
  });

  it("adds grass without moving the tufts already there", () => {
    const island = createIsland(3);
    const few = scatterGrass(island, 3, 200);
    expect(few).toHaveLength(200);
    expect(scatterGrass(island, 3, 500).slice(0, 200)).toEqual(few);
    expect(few.every(({ x, z }) => isOpenGround(island, x, z))).toBe(true);
  });
});
