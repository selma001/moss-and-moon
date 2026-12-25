import { createWeather, type WeatherState } from "@/game/environment/weather";
import type { Creature } from "@/game/creatures/creature";
import { createFirstCreatures } from "@/game/creatures/population";
import type { Discovery } from "@/game/discovery/discoveries";
import { type Journal, NEW_JOURNAL } from "@/game/discovery/milestones";
import type { Bond } from "@/game/friendship/bonds";
import type { Friendship } from "@/game/friendship/friendships";
import type { Gathered } from "@/game/gathering/gathering";
import { EMPTY_INVENTORY, type Inventory } from "@/game/items/inventory";
import type { Decoration } from "@/game/placement/decorations";
import { createFirstPlants } from "@/game/plants/first-plants";
import type { Plant } from "@/game/plants/plants";
import { createRng } from "@/lib/random";

/** The complete persistent state of an island. Must stay JSON-serialisable. */
export interface WorldState {
  seed: number;
  islandName: string;
  /** Epoch ms. */
  createdAt: number;
  /** Simulation steps since the island was created. One tick is one in-game minute. */
  tick: number;
  /** Epoch ms up to which the world has been simulated. */
  lastSimulatedAt: number;
  weather: WeatherState;
  plants: readonly Plant[];
  creatures: readonly Creature[];
  /** What each creature remembers of the player, once they have met. */
  bonds: readonly Bond[];
  /** Creatures who know each other. */
  friendships: readonly Friendship[];
  /** What the player has found out, oldest first. */
  discoveries: readonly Discovery[];
  journal: Journal;
  /** What the player carries. */
  inventory: Inventory;
  /** What the player has taken from, until it is ready again. */
  gathered: readonly Gathered[];
  /** What the player has placed, oldest first. */
  decorations: readonly Decoration[];
}

/** What an island has before the player gathers, makes or places anything. */
export const UNTOUCHED = { inventory: EMPTY_INVENTORY, gathered: [], decorations: [] } as const satisfies Pick<WorldState, "inventory" | "gathered" | "decorations">;

const NAME_STARTS = ["Fern", "Moss", "Willow", "Clover", "Hazel", "Thistle", "Briar", "Dew", "Lark", "Bramble"] as const;
const NAME_ENDS = ["hollow", "rest", "mere", "nook", "drift", "wick", "haven", "dell"] as const;

export function nameIsland(seed: number): string {
  const rng = createRng(seed, "island-name");
  return rng.pick(NAME_STARTS) + rng.pick(NAME_ENDS);
}

export function createWorld(seed: number, now: number): WorldState {
  const plants = createFirstPlants(seed, 0);
  return {
    seed,
    islandName: nameIsland(seed),
    createdAt: now,
    tick: 0,
    lastSimulatedAt: now,
    weather: createWeather(seed, 0),
    plants,
    creatures: createFirstCreatures(seed, 0, plants),
    bonds: [],
    friendships: [],
    discoveries: [],
    journal: NEW_JOURNAL,
    ...UNTOUCHED,
  };
}
