import { createWeather } from "@/game/environment/weather";
import { createFirstPlants } from "@/game/plants/first-plants";

/** Upgrades a world payload from the version it is keyed by to the next one. */
export type Migrations = Readonly<Record<number, (world: unknown) => unknown>>;

/**
 * Add an entry, and raise SAVE_VERSION, whenever the shape of WorldState changes.
 * The result is validated afterwards, so a migration may trust its input to be roughly right.
 */
export const MIGRATIONS: Migrations = {
  /**
   * Version 2 brought weather, plants and lasting discoveries. If a later version changes the
   * shape of a plant or of the weather, copy today's shape into this step first: the next
   * migration will expect to receive it.
   */
  1: (world) => {
    const old = world as { seed: number; tick: number };
    return { ...old, weather: createWeather(old.seed, old.tick), plants: createFirstPlants(old.seed, old.tick), discoveries: [] };
  },
};
