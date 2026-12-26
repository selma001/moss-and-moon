import { createMoonrestCreatures } from "@/game/creatures/population";
import { createMoonrestPlants } from "@/game/plants/first-plants";
import { isBridgeOpen } from "@/game/terrain/moonrest";
import type { WorldState } from "./world";

/**
 * Brings Moonrest to life once the way over is open. What already lives there is left alone, so
 * this can be called as often as one likes, and an island whose bridge was just found catches up.
 */
export function settleMoonrest(world: WorldState): WorldState {
  if (!isBridgeOpen(world.discoveries)) return world;
  const newPlants = createMoonrestPlants(world.seed, world.tick).filter(({ id }) => world.plants.every((plant) => plant.id !== id));
  const plants = newPlants.length > 0 ? [...world.plants, ...newPlants] : world.plants;
  const newcomers = createMoonrestCreatures(world.seed, world.tick, plants, world.decorations, world.creatures);
  if (plants === world.plants && newcomers.length === 0) return world;
  return { ...world, plants, creatures: newcomers.length > 0 ? [...world.creatures, ...newcomers] : world.creatures };
}
