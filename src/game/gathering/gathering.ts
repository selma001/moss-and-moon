import { kindWithinReach } from "@/game/interaction/standing";
import { addItems, type Inventory } from "@/game/items/inventory";
import type { ItemCount } from "@/game/items/items";
import type { Plant } from "@/game/plants/plants";
import { type Resource, RESOURCES } from "./resources";

/** Something the player has taken from, until it is ready again. Part of the save. */
export interface Gathered {
  objectId: string;
  /** Ticks. */
  gatheredAt: number;
  readyAt: number;
}

/** The parts of the world that gathering reads and changes. */
export interface GatheringGround {
  seed: number;
  tick: number;
  plants: readonly Plant[];
  inventory: Inventory;
  gathered: readonly Gathered[];
  /** Left out, only the island itself can be reached. */
  discoveries?: readonly { id: string }[];
}

export type Harvest =
  | { status: "ready"; resource: Resource }
  /** Taken from a while ago. */
  | { status: "regrowing"; resource: Resource; ticksLeft: number }
  /** A plant at the wrong stage of growth. */
  | { status: "too-early"; resource: Resource };

export type GatherResult =
  | { ok: true; items: readonly ItemCount[]; note: string; inventory: Inventory; gathered: readonly Gathered[] }
  | { ok: false; reason: "nothing-here" | "not-ready" | "full" };

/** How things stand with one object. Undefined for anything that has nothing to give, or does not exist. */
export function harvestOf({ seed, tick, plants, gathered, discoveries = [] }: Omit<GatheringGround, "inventory">, objectId: string): Harvest | undefined {
  const plant = plants.find(({ id }) => id === objectId);
  const kind = plant ? plant.species : kindWithinReach({ seed, discoveries }, objectId);
  const resource = kind && RESOURCES[kind];
  if (!resource) return undefined;
  if (plant && resource.stages && !resource.stages.includes(plant.stage)) return { status: "too-early", resource };
  const last = gathered.find((entry) => entry.objectId === objectId);
  return last && last.readyAt > tick ? { status: "regrowing", resource, ticksLeft: last.readyAt - tick } : { status: "ready", resource };
}

/** Takes what an object has to give. Either everything goes into the satchel, or nothing changes. */
export function gather(ground: GatheringGround, objectId: string): GatherResult {
  const harvest = harvestOf(ground, objectId);
  if (!harvest) return { ok: false, reason: "nothing-here" };
  if (harvest.status !== "ready") return { ok: false, reason: "not-ready" };
  const { yields, regrows, note } = harvest.resource;
  const change = addItems(ground.inventory, yields);
  if (!change.ok) return { ok: false, reason: "full" };
  const { tick } = ground;
  // Whatever has grown back meanwhile no longer needs to be remembered.
  const waiting = ground.gathered.filter((entry) => entry.readyAt > tick && entry.objectId !== objectId);
  return { ok: true, items: yields, note, inventory: change.inventory, gathered: [...waiting, { objectId, gatheredAt: tick, readyAt: tick + regrows }] };
}

/** How far something has grown back, from 0 just after gathering to 1. */
export const regrowthOf = ({ gatheredAt, readyAt }: Gathered, tick: number) => Math.min(Math.max((tick - gatheredAt) / Math.max(readyAt - gatheredAt, 1), 0), 1);
