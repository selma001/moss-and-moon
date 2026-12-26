import { stepCreatures, type Surroundings } from "@/game/creatures/behavior";
import { type Habitat, habitatOf } from "@/game/creatures/habitat";
import { type Environment, sampleEnvironment } from "@/game/environment/environment";
import { stepFriendships } from "@/game/friendship/friendships";
import { stepWeather } from "@/game/environment/weather";
import { stepPlants } from "@/game/plants/plants";
import { isBridgeOpen } from "@/game/terrain/moonrest";
import type { WorldState } from "@/game/world/world";

export interface SimulationConfig {
  /** Real milliseconds per tick. Raise it for a slower world. */
  msPerTick: number;
  /** Longest absence that is simulated. Anything beyond it is dropped. */
  maxCatchUpMs: number;
}

/** One in-game minute per real second: a full day lasts 24 real minutes. */
export const DEFAULT_SIMULATION: SimulationConfig = {
  msPerTick: 1000,
  maxCatchUpMs: 8 * 60 * 60 * 1000,
};

export interface AdvanceResult {
  world: WorldState;
  ticks: number;
  /** Real time beyond the catch-up cap that was not simulated. */
  skippedMs: number;
}

/**
 * Plants change over hours, so they are stepped every tenth tick. It is always the
 * same ticks of the world clock, however the time is divided into advances.
 */
export const PLANT_INTERVAL = 10;

/**
 * One fixed step. Every simulation system is called from here, in a fixed order:
 * clock, weather, environment, plants, creatures, friendships. Each reads only what earlier ones produced.
 */
function stepWorld(world: WorldState, habitat: Habitat): WorldState {
  const tick = world.tick + 1;
  const weather = stepWeather(world.weather, world.seed, tick);
  let sampled: Environment | undefined;
  const environment = () => (sampled ??= sampleEnvironment(weather, tick));
  const plants = tick % PLANT_INTERVAL === 0 ? stepPlants(world.plants, environment(), tick) : world.plants;
  const creatures = stepCreatures(world.creatures, { seed: world.seed, tick, habitat, environment, plants, friendships: world.friendships });
  const friendships = creatures === world.creatures ? world.friendships : stepFriendships(world.friendships, creatures, tick);
  return { ...world, tick, weather, plants, creatures, friendships };
}

/** What creatures can perceive at this moment, for things that happen between steps. */
export function surroundingsOf({ seed, tick, weather, plants, decorations, friendships, discoveries }: WorldState): Surroundings {
  return { seed, tick, habitat: habitatOf(seed, plants, decorations, isBridgeOpen(discoveries)), environment: () => sampleEnvironment(weather, tick), plants, friendships };
}

/**
 * Brings the world up to `now`. Live play and offline progression share this
 * path, so many small advances and one large advance give the same result.
 */
export function advanceWorld(
  world: WorldState,
  now: number,
  config: SimulationConfig = DEFAULT_SIMULATION,
): AdvanceResult {
  const elapsed = now - world.lastSimulatedAt;

  // The device clock moved backwards: re-anchor rather than freeze until it catches up.
  if (elapsed < 0) return { world: { ...world, lastSimulatedAt: now }, ticks: 0, skippedMs: 0 };

  const simulated = Math.min(elapsed, config.maxCatchUpMs);
  const ticks = Math.floor(simulated / config.msPerTick);
  const skippedMs = elapsed - simulated;
  if (ticks === 0 && skippedMs === 0) return { world, ticks: 0, skippedMs: 0 };

  let next = world;
  // Plants and decorations neither move nor appear while stepping, so one habitat serves every step.
  const habitat = ticks > 0 ? habitatOf(world.seed, world.plants, world.decorations, isBridgeOpen(world.discoveries)) : undefined;
  for (let i = 0; habitat && i < ticks; i++) next = stepWorld(next, habitat);

  // Keep the partial tick for next time, unless time was skipped.
  const lastSimulatedAt = skippedMs > 0 ? now : world.lastSimulatedAt + ticks * config.msPerTick;
  return { world: { ...next, lastSimulatedAt }, ticks, skippedMs };
}

/** Fractional tick for smooth rendering between simulation steps. */
export function visualTick(world: WorldState, now: number, config: SimulationConfig = DEFAULT_SIMULATION): number {
  const partial = (now - world.lastSimulatedAt) / config.msPerTick;
  return world.tick + Math.min(Math.max(partial, 0), 1);
}
