import { describe, expect, it } from "vitest";
import type { Environment } from "@/game/environment/environment";
import { SEASON_EFFECTS } from "@/game/environment/seasons";
import { createIsland } from "@/game/terrain/island";
import { createLayout, isOpenGround } from "@/game/terrain/layout";
import { MINUTES_PER_DAY } from "@/game/time/clock";
import { createFirstPlants, createMoonrestPlants } from "./first-plants";
import { createPlant, growthRate, MIN_HEALTH, moistureOf, type Plant, plantForm, stepPlants, waterChange, waterPlant } from "./plants";
import { GROWTH_STAGES, SPECIES, SPECIES_IDS, type SpeciesId } from "./species";

const day: Environment = { sunlight: 1, night: 0, rain: 0, wind: 1, warmth: 0.55, season: SEASON_EFFECTS.spring };
const night: Environment = { ...day, sunlight: 0, night: 1, warmth: 0.45 };
const cloudy: Environment = { ...day, sunlight: 0.5 };
const rain: Environment = { ...day, sunlight: 0.35, rain: 1 };
const plant = (species: SpeciesId, change: Partial<Plant> = {}): Plant => ({ ...createPlant(species, "p", { x: 0, z: 0 }, 0), ...change });
/** Steps one plant through a constant environment, keeping its soil at `water` if given. */
function live(start: Plant, environment: Environment, ticks: number, water?: number): Plant {
  let now = start;
  for (let tick = start.updatedAt + 10; tick <= start.updatedAt + ticks; tick += 10) {
    now = stepPlants([water === undefined ? now : { ...now, water }], environment, tick)[0]!;
  }
  return now;
}

describe("growth", () => {
  it("passes through every stage in order, then rests and flowers again", () => {
    let now = plant("poppy");
    const stages = [now.stage];
    for (let tick = 10; tick < MINUTES_PER_DAY * 12; tick += 10) {
      now = stepPlants([{ ...now, water: 1 }], day, tick)[0]!;
      if (now.stage !== stages.at(-1)) stages.push(now.stage);
    }
    expect(stages.slice(0, 7)).toEqual([...GROWTH_STAGES, "mature", "flowering"]);
  });

  it("differs between species", () => {
    const after = (species: SpeciesId) => {
      const { stage, progress } = live(plant(species), day, MINUTES_PER_DAY * 1.2, 1);
      return GROWTH_STAGES.indexOf(stage) + progress;
    };
    expect(after("poppy")).toBeGreaterThan(after("sunflower"));
    expect(after("sunflower")).toBeGreaterThan(after("hydrangea"));
    expect(new Set(SPECIES_IDS.map(after)).size).toBe(SPECIES_IDS.length);
  });

  it("follows each species' taste for light", () => {
    const rate = (species: SpeciesId, environment: Environment) => growthRate(plant(species, { water: 1 }), environment);
    expect(rate("sunflower", day)).toBeGreaterThan(rate("sunflower", cloudy));
    expect(rate("foxglove", cloudy)).toBeGreaterThan(rate("foxglove", day));
    expect(rate("moonbell", night)).toBeGreaterThan(rate("moonbell", day));
    expect(rate("sunflower", day)).toBeGreaterThan(rate("sunflower", night));
  });

  it("slows in winter and in unsuitable warmth, but never stops", () => {
    for (const species of SPECIES_IDS) {
      const usual = growthRate(plant(species, { water: 1 }), day);
      const winter = growthRate(plant(species, { water: 1 }), { ...day, warmth: 0.16, season: SEASON_EFFECTS.winter });
      expect(winter).toBeLessThan(usual * 0.5);
      expect(winter).toBeGreaterThan(0);
    }
  });

  it("opens flowers readily in spring and rarely in winter", () => {
    const grown = plant("poppy", { stage: "mature", water: 1 });
    expect(growthRate(grown, day)).toBeGreaterThan(growthRate(grown, { ...day, season: SEASON_EFFECTS.winter }) * 5);
  });
});

describe("water", () => {
  it("is used up faster by thirsty species, large plants, sun and summer", () => {
    const grown = (species: SpeciesId) => plant(species, { stage: "mature" });
    const use = (p: Plant, environment = day) => -waterChange(p, environment);
    expect(use(grown("hydrangea"))).toBeGreaterThan(use(grown("poppy")));
    expect(use(grown("poppy"))).toBeGreaterThan(use(plant("poppy")));
    expect(use(grown("poppy"))).toBeGreaterThan(use(grown("poppy"), night));
    expect(use(grown("poppy"), { ...day, season: SEASON_EFFECTS.summer })).toBeGreaterThan(use(grown("poppy")));
    expect(use(plant("moonbell"), night)).toBeGreaterThan(0);
  });

  it("comes back with rain, and never overflows", () => {
    expect(live(plant("hydrangea", { water: 0 }), rain, 60).water).toBeGreaterThan(0.3);
    expect(live(plant("hydrangea", { water: 0 }), rain, 600).water).toBe(1);
  });

  it("slows growth when it runs short", () => {
    for (const species of SPECIES_IDS) {
      const rate = (water: number) => growthRate(plant(species, { water }), day);
      expect(rate(SPECIES[species].dryBelow)).toBeCloseTo(rate(1));
      expect(rate(0)).toBeLessThan(rate(1) * 0.2);
      expect(rate(0)).toBeGreaterThan(0);
    }
  });

  it("wilts dry plants without ever killing them, and they recover", () => {
    const wilted = live(plant("sunflower"), day, MINUTES_PER_DAY * 20, 0);
    expect(wilted.health).toBe(MIN_HEALTH);
    expect(live(wilted, day, MINUTES_PER_DAY * 1.5, 1).health).toBe(1);
  });

  it("reads as dry, drying or watered by what the species needs", () => {
    expect([0.1, 0.45, 0.9].map((water) => moistureOf({ species: "hydrangea", water }))).toEqual(["dry", "drying", "watered"]);
    expect(moistureOf({ species: "poppy", water: 0.45 })).toBe("watered");
  });

  it("is ready for a watering action", () => {
    expect(waterPlant(plant("poppy", { water: 0.2 }), 0.5).water).toBeCloseTo(0.7);
    expect(waterPlant(plant("poppy", { water: 0.8 }), 0.5).water).toBe(1);
  });
});

describe("bookkeeping", () => {
  it("records when it was updated, and does nothing twice", () => {
    const once = stepPlants([plant("poppy")], day, 10);
    expect(once[0]).toMatchObject({ plantedAt: 0, updatedAt: 10 });
    expect(stepPlants(once, day, 10)[0]).toBe(once[0]);
  });

  it("changes its shape smoothly through a whole life", () => {
    const life = [...GROWTH_STAGES, "mature"] as const;
    let previous = plantForm({ stage: "seed", progress: 0 });
    for (const stage of life) {
      for (let i = 0; i <= 200; i++) {
        const now = plantForm({ stage, progress: i / 200 });
        for (const part of ["seedling", "foliage", "bud", "bloom"] as const) expect(Math.abs(now[part] - previous[part]), `${stage} ${i} ${part}`).toBeLessThan(0.08);
        previous = now;
      }
    }
  });
});

it("never shrinks on the way to its first flower", () => {
  // Heights of the seedling and of a small species' foliage, in the models.
  const height = (stage: Plant["stage"], progress: number) => {
    const { seedling, foliage } = plantForm({ stage, progress });
    return Math.max(seedling * 0.24, foliage * 0.36);
  };
  let tallest = 0;
  for (const stage of GROWTH_STAGES) {
    for (let i = 0; i <= 50; i++) {
      expect(height(stage, i / 50), `${stage} ${i}`).toBeGreaterThan(tallest - 0.03);
      tallest = Math.max(tallest, height(stage, i / 50));
    }
  }
});

describe("the first plants", () => {
  it("stand on open ground, clear of other things, on many islands", () => {
    for (let seed = 1; seed <= 25; seed++) {
      const island = createIsland(seed);
      const { placements } = createLayout(island, seed);
      const solid = (["rock", "bush", "lantern", "round-tree", "conifer", "birch"] as const).flatMap((asset) => placements[asset] ?? []);
      for (const { id, x, z } of createFirstPlants(seed, 0)) {
        if (id !== "sprout") expect(isOpenGround(island, x, z), `${id} on ${seed}`).toBe(true);
        for (const other of solid) expect(Math.hypot(other.x - x, other.z - z), `${id} on ${seed}`).toBeGreaterThan(0.25);
      }
    }
  });

  it("have unique ids, every species, and the same start every time", () => {
    const plants = [...createFirstPlants(3, 50), ...createMoonrestPlants(3, 50)];
    expect(new Set(plants.map(({ id }) => id)).size).toBe(plants.length);
    expect(new Set(plants.map(({ species }) => species)).size).toBe(SPECIES_IDS.length);
    expect(plants.every(({ plantedAt, updatedAt }) => plantedAt === 50 && updatedAt === 50)).toBe(true);
    expect([...createFirstPlants(3, 50), ...createMoonrestPlants(3, 50)]).toEqual(plants);
  });
});
