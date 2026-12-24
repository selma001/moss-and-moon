import { createWeather, type WeatherState } from "@/game/environment/weather";
import type { Creature } from "@/game/creatures/creature";
import { createFirstCreatures } from "@/game/creatures/population";
import { createFirstPlants } from "@/game/plants/first-plants";
import type { Plant } from "@/game/plants/plants";
import { createRng } from "@/lib/random";
import type { Discovery } from "./discoveries";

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
  /** What the player has found, oldest first. */
  discoveries: readonly Discovery[];
}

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
    discoveries: [],
  };
}
