import { createIsland, PLACES } from "@/game/terrain/island";
import { createRng } from "@/lib/random";
import { createPlant, type Plant } from "./plants";
import type { GrowthStage, SpeciesId } from "./species";

type Spot = readonly [id: string, species: SpeciesId, x: number, z: number, stage: GrowthStage];

/** The plants every island begins with. They stand apart from the flower patches, at different ages. */
const FIRST_PLANTS: readonly Spot[] = [
  ["sprout", "moonbell", PLACES.sprout.x, PLACES.sprout.z, "young"],
  ["moonbell-1", "moonbell", 2.05, -1.75, "sprout"],
  ["sunflower-1", "sunflower", -2.5, 1.5, "mature"],
  ["sunflower-2", "sunflower", -2.05, 1.65, "young"],
  ["sunflower-3", "sunflower", -2.8, 1.75, "seed"],
  ["foxglove-1", "foxglove", 0.8, -1.5, "young"],
  ["foxglove-2", "foxglove", 1.2, -1.3, "flowering"],
  ["foxglove-3", "foxglove", 1.25, -0.9, "sprout"],
  ["poppy-1", "poppy", -0.65, 4.0, "flowering"],
  ["poppy-2", "poppy", -0.3, 4.3, "young"],
  ["poppy-3", "poppy", -0.95, 4.35, "sprout"],
  ["poppy-4", "poppy", -0.6, 4.6, "seed"],
  ["hydrangea-1", "hydrangea", 1.75, 4.0, "mature"],
  ["hydrangea-2", "hydrangea", 2.45, 3.95, "sprout"],
];

/** Keeps plants clear of the edge where a seed gives a narrow coast. */
const MAX_REACH = 0.88;

export function createFirstPlants(seed: number, tick: number): Plant[] {
  const island = createIsland(seed);
  return FIRST_PLANTS.map(([id, species, x, z, stage]) => {
    const rng = createRng(seed, `plant-${id}`);
    const pull = Math.min(MAX_REACH / island.reachAt(x, z), 1);
    return createPlant(species, id, { x: x * pull, z: z * pull }, tick, { stage, progress: rng.range(0.2, 0.6), water: rng.range(0.55, 0.9) });
  });
}
