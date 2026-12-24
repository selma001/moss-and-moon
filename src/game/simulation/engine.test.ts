import { describe, expect, it } from "vitest";
import { createWorld } from "@/game/world/world";
import { advanceWorld, DEFAULT_SIMULATION, PLANT_INTERVAL, visualTick, type SimulationConfig } from "./engine";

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

describe("the living world", () => {
  const HOUR = 3_600_000;
  const away = (hours: number) => advanceWorld(world, T0 + hours * HOUR).world;

  it("is exactly the same whether the player watched, hid the tab or was away", () => {
    const end = T0 + 3 * HOUR;
    let live = world;
    let hidden = world;
    for (let at = T0; at < end; at += 1730) live = advanceWorld(live, at).world;
    for (let at = T0; at < end; at += 61_000) hidden = advanceWorld(hidden, at).world;
    const offline = advanceWorld(world, end).world;
    expect(advanceWorld(live, end).world).toEqual(offline);
    expect(advanceWorld(hidden, end).world).toEqual(offline);
  });

  it("gives each seed its own weather and growth, every time the same", () => {
    expect(away(2)).toEqual(away(2));
    const other = advanceWorld(createWorld(43, T0), T0 + 2 * HOUR).world;
    expect(other.weather).not.toEqual(away(2).weather);
    expect(other.plants).not.toEqual(away(2).plants);
  });

  it("goes on while the player is away: plants grow, drink and are rained on, and the weather turns", () => {
    const before = JSON.stringify(world);
    const after = away(2);
    expect(after.weather.spell).toBeGreaterThan(5);
    expect(after.plants.every(({ updatedAt }) => updatedAt === after.tick - (after.tick % PLANT_INTERVAL))).toBe(true);
    after.plants.forEach((plant, i) => {
      expect([plant.stage, plant.progress]).not.toEqual([world.plants[i]!.stage, world.plants[i]!.progress]);
      expect(plant.water).not.toBe(world.plants[i]!.water);
    });
    expect(JSON.stringify(world)).toBe(before);
  });

  it("simulates at most eight hours, however long the absence", () => {
    const { world: capped, ticks } = advanceWorld(world, T0 + 200 * HOUR);
    expect(ticks).toBe(DEFAULT_SIMULATION.maxCatchUpMs / DEFAULT_SIMULATION.msPerTick);
    expect({ ...capped, lastSimulatedAt: 0 }).toEqual({ ...away(8), lastSimulatedAt: 0 });
  });

  it("keeps the list of plants between plant steps, so nothing redraws for no reason", () => {
    const nine = advanceWorld(world, T0 + 9000).world;
    expect(nine.plants).toBe(world.plants);
    expect(advanceWorld(nine, T0 + 10_000).world.plants).not.toBe(world.plants);
  });

  it("stays healthy for a whole year without any care", () => {
    const year = advanceWorld(world, T0 + 28 * 1440, { msPerTick: 1, maxCatchUpMs: Infinity }).world;
    expect(year.plants).toHaveLength(world.plants.length);
    for (const { progress, water, health } of year.plants) {
      for (const value of [progress, water]) expect(value >= 0 && value <= 1).toBe(true);
      expect(health).toBeGreaterThan(0.34);
    }
  });
});

describe("visualTick", () => {
  it("interpolates and never runs more than one tick ahead", () => {
    expect(visualTick(world, T0 + 500, config)).toBe(0.5);
    expect(visualTick(world, T0 + 9000, config)).toBe(1);
    expect(visualTick(world, T0 - 9000, config)).toBe(0);
  });
});
