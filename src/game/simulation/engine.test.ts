import { describe, expect, it } from "vitest";
import { createWorld } from "@/game/world/world";
import { advanceWorld, visualTick, type SimulationConfig } from "./engine";

const T0 = 1_800_000_000_000;
const config: SimulationConfig = { msPerTick: 1000, maxCatchUpMs: 60_000 };
const world = createWorld(42, T0);

describe("advanceWorld", () => {
  it("gives the same world for one long advance and many uneven short ones", () => {
    const once = advanceWorld(world, T0 + 50_300, config).world;
    let stepped = world;
    for (let at = 0; at < 50_300; at += 137) stepped = advanceWorld(stepped, T0 + at, config).world;
    stepped = advanceWorld(stepped, T0 + 50_300, config).world;
    expect(stepped).toEqual(once);
    expect(once.tick).toBe(50);
  });

  it("keeps the partial tick instead of losing it", () => {
    const first = advanceWorld(world, T0 + 1600, config).world;
    expect(first.tick).toBe(1);
    expect(advanceWorld(first, T0 + 2000, config).world.tick).toBe(2);
  });

  it("returns the same object when nothing changed", () => {
    expect(advanceWorld(world, T0 + 999, config).world).toBe(world);
  });

  it("caps a long absence and reports the skipped time", () => {
    const result = advanceWorld(world, T0 + 90_000, config);
    expect(result).toMatchObject({ ticks: 60, skippedMs: 30_000 });
    expect(result.world.lastSimulatedAt).toBe(T0 + 90_000);
    expect(advanceWorld(result.world, T0 + 90_000, config).ticks).toBe(0);
  });

  it("re-anchors when the device clock moves backwards", () => {
    const back = advanceWorld(world, T0 - 5000, config);
    expect(back.ticks).toBe(0);
    expect(advanceWorld(back.world, T0 - 3000, config).ticks).toBe(2);
  });

  it("follows the configured pace", () => {
    expect(advanceWorld(world, T0 + 10_000, { ...config, msPerTick: 2500 }).ticks).toBe(4);
  });

  it("does not modify its input", () => {
    expect(() => advanceWorld(Object.freeze({ ...world }), T0 + 5000, config)).not.toThrow();
  });
});

describe("visualTick", () => {
  it("interpolates and never runs more than one tick ahead", () => {
    expect(visualTick(world, T0 + 500, config)).toBe(0.5);
    expect(visualTick(world, T0 + 9000, config)).toBe(1);
    expect(visualTick(world, T0 - 9000, config)).toBe(0);
  });
});
