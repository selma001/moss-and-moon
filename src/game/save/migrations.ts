import type { Creature } from "@/game/creatures/creature";
import { createFirstCreatures } from "@/game/creatures/population";
import { rememberVersion4, type Version4 } from "@/game/discovery/history";
import { createWeather } from "@/game/environment/weather";
import { visit } from "@/game/friendship/bonds";
import { createFirstPlants } from "@/game/plants/first-plants";
import type { Plant } from "@/game/plants/plants";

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
  /** Version 3 brought creatures. They move in at the island's current time, among the plants that are there. */
  2: (world) => {
    const old = world as { seed: number; tick: number; plants: Plant[] };
    return { ...old, creatures: createFirstCreatures(old.seed, old.tick, old.plants) };
  },
  /** Version 4 brought the satchel, gathering and decorations. Everything starts out empty and untouched. */
  3: (world) => ({ ...(world as object), inventory: [], gathered: [], decorations: [] }),
  /**
   * Version 5 brought the journal. The secrets that were found become discoveries like any other, with
   * their old dates, and whatever the island itself proves about the past is written down too.
   */
  4: (world) => ({ ...(world as object), discoveries: rememberVersion4(world as Version4), journal: { milestones: [], read: 0, title: null, cover: "moss" } }),
  /**
   * Version 6 brought friendship. Whoever the player had met remembers that one meeting: nothing is
   * known about later visits, so none are invented. The creatures start getting to know each other now.
   */
  5: (world) => {
    const old = world as { discoveries: { id: string; tick: number }[]; creatures: Creature[] };
    const bonds = old.discoveries.flatMap(({ id, tick }) => {
      const creature = old.creatures.find((other) => id === `creature:${other.id}`);
      return creature ? visit([], { ...creature, behavior: "idle" }, tick) : [];
    });
    return { ...old, bonds, friendships: [] };
  },
  /**
   * Version 7 brought Moonrest, with plants, items, creatures and discoveries of its own. Nothing about
   * an older island changes: the number is only there so that an older game does not mistake them for damage.
   */
  6: (world) => world,
};
