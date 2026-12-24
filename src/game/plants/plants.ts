import type { Environment } from "@/game/environment/environment";
import { MINUTES_PER_DAY } from "@/game/time/clock";
import { clamp, mix, smoothstep } from "@/lib/noise";
import { GROWTH_STAGES, type GrowthStage, type Species, SPECIES, type SpeciesId } from "./species";

/** One living plant. Part of the save, so it must stay JSON-serialisable. */
export interface Plant {
  id: string;
  species: SpeciesId;
  x: number;
  z: number;
  stage: GrowthStage;
  /** Progress through the current stage, from 0 to 1. */
  progress: number;
  /** Water in the soil around it, from 0 to 1. */
  water: number;
  /** From MIN_HEALTH to 1. Plants wilt and recover, but never die. */
  health: number;
  /** Ticks. */
  plantedAt: number;
  updatedAt: number;
}

export const MIN_HEALTH = 0.35;
/** Growth in the worst conditions never stops entirely, so neglect only costs time. */
const SLOWEST = 0.12;
/** Ticks of steady rain that fill dry soil. */
const RAIN_TO_FILL = 150;
/** Smaller plants need less water. */
const SIZE_THIRST: Record<GrowthStage, number> = { seed: 0.35, sprout: 0.5, young: 0.75, mature: 1, flowering: 1 };

export function createPlant(species: SpeciesId, id: string, at: { x: number; z: number }, tick: number, start: Partial<Pick<Plant, "stage" | "progress" | "water">> = {}): Plant {
  return { id, species, x: at.x, z: at.z, stage: "seed", progress: 0, water: 0.7, health: 1, plantedAt: tick, updatedAt: tick, ...start };
}

/** 1 at the best value, falling smoothly to 0 at the edge of what is tolerated. */
const suits = (value: number, { best, tolerance }: { best: number; tolerance: number }) => 1 - smoothstep(0, 1, Math.abs(value - best) / tolerance);

export function lightFit(species: Species, { sunlight, night }: Environment): number {
  return mix(suits(sunlight, species.light), species.nightGrowth, night);
}

/** 1 with enough water, falling once the soil is drier than the species likes. */
export function waterFit(species: Species, water: number): number {
  return mix(SLOWEST, 1, smoothstep(0, species.dryBelow, water));
}

/** How fast a plant develops, where 1 is the pace of its `days`. */
export function growthRate(plant: Plant, environment: Environment): number {
  const species: Species = SPECIES[plant.species];
  // Flowers fade with time alone. Nothing the weather does keeps them open forever.
  if (plant.stage === "flowering") return 1;
  const comfort = mix(SLOWEST, 1, lightFit(species, environment)) * mix(SLOWEST, 1, suits(environment.warmth, species.warmth));
  const { season } = environment;
  return comfort * waterFit(species, plant.water) * plant.health * (plant.stage === "mature" ? season.bloom : season.growth);
}

/** Change in the water level per tick. */
export function waterChange(plant: Plant, { sunlight, rain, season }: Environment): number {
  const used = (SPECIES[plant.species].thirst / MINUTES_PER_DAY) * SIZE_THIRST[plant.stage] * mix(0.3, 1.3, clamp(sunlight)) * season.waterUse;
  return rain / RAIN_TO_FILL - used;
}

function stepPlant(plant: Plant, environment: Environment, tick: number): Plant {
  const ticks = tick - plant.updatedAt;
  if (ticks <= 0) return plant;

  const water = clamp(plant.water + waterChange(plant, environment) * ticks);
  // Wilting takes about three dry days, recovery about one.
  const health = clamp(plant.health + (water < SPECIES[plant.species].dryBelow * 0.4 ? -0.2 : 0.6) * (ticks / MINUTES_PER_DAY), MIN_HEALTH, 1);

  let { stage, progress } = plant;
  progress += (growthRate(plant, environment) * ticks) / (SPECIES[plant.species].days[stage] * MINUTES_PER_DAY);
  if (progress >= 1) {
    progress = 0;
    stage = stage === "flowering" ? "mature" : GROWTH_STAGES[GROWTH_STAGES.indexOf(stage) + 1]!;
  }
  return { ...plant, stage, progress, water, health, updatedAt: tick };
}

export const stepPlants = (plants: readonly Plant[], environment: Environment, tick: number): Plant[] =>
  plants.map((plant) => stepPlant(plant, environment, tick));

/** Adds water to one plant. Nothing calls it yet: it is where a watering action will connect. */
export const waterPlant = (plant: Plant, amount: number): Plant => ({ ...plant, water: clamp(plant.water + amount) });

/** How large each part of a plant is, from 0 to 1. */
export interface PlantForm {
  seedling: number;
  foliage: number;
  bud: number;
  bloom: number;
}

/** What a plant looks like. Continuous from stage to stage, so nothing ever pops into view. */
export function plantForm({ stage, progress: p }: Pick<Plant, "stage" | "progress">): PlantForm {
  switch (stage) {
    case "seed":
      return { seedling: 0.35 * smoothstep(0.55, 1, p), foliage: 0, bud: 0, bloom: 0 };
    case "sprout":
      return { seedling: mix(0.35, 1, p), foliage: 0.4 * smoothstep(0.4, 1, p), bud: 0, bloom: 0 };
    case "young":
      // The first leaves stay until the new ones have outgrown them, so a plant never seems to shrink.
      return { seedling: 1 - smoothstep(0.2, 0.7, p), foliage: mix(0.4, 1, p), bud: 0, bloom: 0 };
    case "mature":
      return { seedling: 0, foliage: 1, bud: p, bloom: 0 };
    case "flowering": {
      const open = smoothstep(0, 0.12, p);
      return { seedling: 0, foliage: 1, bud: 1 - open, bloom: open * (1 - smoothstep(0.88, 1, p)) };
    }
  }
}

export type Moisture = "dry" | "drying" | "watered";

/** How the soil feels, judged by what this species needs. */
export function moistureOf({ species, water }: Pick<Plant, "species" | "water">): Moisture {
  const { dryBelow } = SPECIES[species];
  return water < dryBelow * 0.6 ? "dry" : water < dryBelow * 1.25 ? "drying" : "watered";
}
