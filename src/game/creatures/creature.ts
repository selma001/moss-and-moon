import type { Point } from "@/game/terrain/island";
import { clamp, smoothstep } from "@/lib/noise";
import { type Activity, type Behavior, CREATURE_SPECIES, type CreatureSpeciesId, type Personality, type SpotKind } from "./species";

/**
 * One inhabitant. It holds a single plan at a time: what it is doing, from `updatedAt` to
 * `until`, and the path it walks meanwhile. Where it is at any moment follows from that,
 * so nothing has to be stepped or saved in between.
 */
export interface Creature {
  id: string;
  species: CreatureSpeciesId;
  name: string;
  personality: Personality;
  /** The kind of place this one is fondest of. */
  favorite: SpotKind;
  behavior: Behavior;
  activity: Activity;
  /** What a journey is for: decides what happens on arrival. */
  purpose: "visit" | "play" | "rest" | "shelter" | "sleep" | "hide";
  /** The spot it is at or heading for. A spot that no longer exists is ignored. */
  spot: string | null;
  /** The object or creature its attention is on. */
  focus: string | null;
  /** Where the current plan began. */
  x: number;
  z: number;
  /** Direction it faces when standing. 0 looks towards +z, a quarter turn towards +x. */
  heading: number;
  /** Points to walk through, starting at x and z. Empty when it stays where it is. */
  path: readonly Point[];
  /** Units per second along the path. */
  speed: number;
  /** From 0 (exhausted) to 1, when the plan began. */
  energy: number;
  /** Counts decisions. Together with the seed and id it gives each one its own random stream. */
  turn: number;
  /** Until then it takes no notice of others, so nobody greets twice in a row. */
  busyUntil: number;
  spawnedAt: number;
  /** When the current plan began. */
  updatedAt: number;
  /** When it will decide what to do next. */
  until: number;
}

export interface Whereabouts {
  x: number;
  z: number;
  heading: number;
  isMoving: boolean;
  /** Steps or hops taken on this path so far, with fractions. */
  strides: number;
}

/** Seconds to get going, and to come to a halt. */
const EASE = 1;
const STRIDE = { walk: 0.2, hop: 0.36, float: 0.6 } as const;

export const headingTo = (fromX: number, fromZ: number, toX: number, toZ: number) => Math.atan2(toX - fromX, toZ - fromZ);

export function lengthOf(path: readonly Point[]): number {
  let length = 0;
  for (let i = 1; i < path.length; i++) length += Math.hypot(path[i]![0] - path[i - 1]![0], path[i]![1] - path[i - 1]![1]);
  return length;
}

/** Whole ticks needed to walk a path. */
export const travelTime = (length: number, speed: number) => Math.ceil(length / speed + EASE);

/** Distance covered after `time`, with a soft start and stop. */
function distanceAfter(time: number, length: number, speed: number): number {
  const total = length / speed + EASE;
  const t = clamp(time, 0, total);
  if (length < speed * EASE) return length * smoothstep(0, 1, t / total);
  if (t < EASE) return (speed * t * t) / (2 * EASE);
  if (t > total - EASE) return length - (speed * (total - t) ** 2) / (2 * EASE);
  return speed * (t - EASE / 2);
}

/** Where a creature is at a moment of the world clock. Accepts fractions, for smooth drawing. */
export function whereaboutsAt({ species, x, z, heading, path, speed, updatedAt }: Creature, tick: number): Whereabouts {
  if (path.length < 2) return { x, z, heading, isMoving: false, strides: 0 };
  const length = lengthOf(path);
  const { gait } = CREATURE_SPECIES[species];
  let distance = distanceAfter(tick - updatedAt, length, speed);
  const isMoving = distance < length - 1e-4;
  // A whole number of strides, so it always lands on its feet.
  const stride = length / Math.max(Math.round(length / STRIDE[gait]), 1);
  // Hoppers cover ground in the air and hardly any on landing.
  if (gait === "hop") distance -= ((stride * 0.8) / (Math.PI * 2)) * Math.sin((distance / stride) * Math.PI * 2);

  let left = distance;
  for (let i = 1; i < path.length; i++) {
    const [[ax, az], [bx, bz]] = [path[i - 1]!, path[i]!];
    const span = Math.hypot(bx - ax, bz - az);
    if (left > span && i < path.length - 1) {
      left -= span;
      continue;
    }
    const t = span > 0 ? Math.min(left / span, 1) : 1;
    return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, heading: isMoving ? headingTo(ax, az, bx, bz) : heading, isMoving, strides: distance / stride };
  }
  return { x, z, heading, isMoving: false, strides: 0 };
}

/** Where it will end up if nothing interrupts it. */
export const destinationOf = ({ path, x, z }: Creature): Point => path.at(-1) ?? [x, z];

/** Energy gained or lost per second. */
const EFFORT: Record<Behavior, number> = {
  idle: 0, notice: 0, interact: -0.001, approach: -0.003, wander: -0.003, explore: -0.003, play: -0.005, flee: -0.005, rest: 0.018, sleep: 0.012, wake: 0,
};

export const energyAt = ({ energy, behavior, updatedAt }: Creature, tick: number) => clamp(energy + EFFORT[behavior] * (tick - updatedAt));
