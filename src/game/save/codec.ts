import { z } from "zod";
import { MAX_CREATURES } from "@/game/creatures/population";
import { ACTIVITIES, BEHAVIORS, CREATURE_SPECIES_IDS, SPOT_KINDS } from "@/game/creatures/species";
import { isDiscoveryId } from "@/game/discovery/definitions";
import { COVER_IDS, isCoverUnlocked, isReached, MILESTONE_IDS } from "@/game/discovery/milestones";
import { MAX_WARMTH } from "@/game/friendship/bonds";
import { WEATHER_KINDS } from "@/game/environment/weather";
import { LONGEST_REGROWTH } from "@/game/gathering/resources";
import { POCKETS } from "@/game/items/inventory";
import { ITEM_IDS, itemOf } from "@/game/items/items";
import { DECORATION_IDS, MAX_DECORATIONS } from "@/game/placement/decorations";
import { MIN_HEALTH } from "@/game/plants/plants";
import { GROWTH_STAGES, SPECIES_IDS } from "@/game/plants/species";
import type { WorldState } from "@/game/world/world";
import { MIGRATIONS, type Migrations } from "./migrations";

export const SAVE_FORMAT = "moss-and-moon";
export const SAVE_VERSION = 7;

const envelopeSchema = z.object({
  format: z.literal(SAVE_FORMAT),
  version: z.int().positive(),
  savedAt: z.number().nonnegative(),
  world: z.unknown(),
});

const tick = z.int().nonnegative();
const share = z.number().min(0).max(1);
const id = z.string().min(1).max(80);
const isUnique = (ids: readonly string[]) => new Set(ids).size === ids.length;

const weatherSchema = z.object({
  kind: z.enum(WEATHER_KINDS),
  previous: z.enum(WEATHER_KINDS),
  startedAt: tick,
  endsAt: tick,
  spell: z.int().nonnegative(),
});

/** Wider than any island. Keeps a damaged position from sending a creature into the sky. */
const coordinate = z.number().min(-12).max(12);
/** No plan lasts longer than this, so nobody can be stuck in one. */
const LONGEST_PLAN = 400;

const creatureSchema = z
  .object({
    id,
    species: z.enum(CREATURE_SPECIES_IDS),
    name: z.string().min(1).max(40),
    personality: z.object({ curiosity: share, playfulness: share, shyness: share, sociability: share, liveliness: share }),
    favorite: z.enum(SPOT_KINDS),
    behavior: z.enum(BEHAVIORS),
    activity: z.enum(ACTIVITIES),
    purpose: z.enum(["visit", "play", "rest", "shelter", "sleep", "hide"]),
    spot: z.string().max(120).nullable(),
    focus: z.string().max(80).nullable(),
    x: coordinate,
    z: coordinate,
    heading: z.number(),
    path: z.array(z.tuple([coordinate, coordinate])).max(400),
    speed: z.number().min(0).max(5),
    energy: share,
    turn: z.int().nonnegative(),
    busyUntil: tick,
    spawnedAt: tick,
    updatedAt: tick,
    until: tick,
  })
  .refine(({ path, speed }) => path.length === 0 || (path.length > 1 && speed > 0), "A journey needs a path and a speed")
  .refine(({ updatedAt, until }) => until >= updatedAt && until - updatedAt <= LONGEST_PLAN, "A plan has an impossible length");

const plantSchema = z.object({
  id,
  species: z.enum(SPECIES_IDS),
  x: z.number(),
  z: z.number(),
  stage: z.enum(GROWTH_STAGES),
  progress: share,
  water: share,
  health: z.number().min(MIN_HEALTH).max(1),
  plantedAt: tick,
  updatedAt: tick,
});

const stackSchema = z
  .object({ item: z.enum(ITEM_IDS), count: z.int().positive() })
  .refine(({ item, count }) => count <= itemOf(item).maxStack, "A pocket holds more than fits");

const gatheredSchema = z
  .object({ objectId: id, gatheredAt: tick, readyAt: tick })
  .refine(({ gatheredAt, readyAt }) => readyAt >= gatheredAt && readyAt - gatheredAt <= LONGEST_REGROWTH, "Something takes impossibly long to grow back");

const decorationSchema = z.object({ id, item: z.enum(DECORATION_IDS), x: coordinate, z: coordinate, turn: z.number().min(-10).max(10) });

const discoverySchema = z.object({
  id: id.refine(isDiscoveryId, "There is no such discovery"),
  tick,
  about: id.optional(),
  isEarlier: z.boolean().optional(),
});

const journalSchema = z
  .object({
    milestones: z.array(z.object({ id: z.enum(MILESTONE_IDS), tick })).refine((reached) => isUnique(reached.map((milestone) => milestone.id)), "A milestone is listed twice"),
    read: z.int().nonnegative(),
    title: z.enum(MILESTONE_IDS).nullable(),
    cover: z.enum(COVER_IDS),
  })
  .refine((journal) => (journal.title === null || isReached(journal, journal.title)) && isCoverUnlocked(journal, journal.cover), "The journal shows a reward that was never unlocked");

const warmth = z.number().min(0).max(MAX_WARMTH);

const bondSchema = z.object({
  creature: id,
  warmth,
  metAt: tick,
  visits: z.int().positive(),
  lastVisitAt: tick,
  gifts: z.array(z.object({ item: z.enum(ITEM_IDS), count: z.int().positive(), firstAt: tick, lastAt: tick })).refine((gifts) => isUnique(gifts.map(({ item }) => item)), "A gift is listed twice"),
});

const friendshipSchema = z
  .object({ between: z.tuple([id, id]), warmth, since: tick, lastAt: tick })
  .refine(({ between: [first, second] }) => first < second, "A friendship needs two creatures, in order");

const worldSchema: z.ZodType<WorldState> = z.object({
  seed: z.int().nonnegative(),
  islandName: z.string().min(1).max(40),
  createdAt: z.number().nonnegative(),
  tick,
  lastSimulatedAt: z.number().nonnegative(),
  weather: weatherSchema,
  plants: z.array(plantSchema).refine((plants) => isUnique(plants.map((plant) => plant.id)), "Two plants share an id"),
  creatures: z.array(creatureSchema).max(MAX_CREATURES).refine((creatures) => isUnique(creatures.map((creature) => creature.id)), "Two creatures share an id"),
  bonds: z.array(bondSchema).max(MAX_CREATURES).refine((bonds) => isUnique(bonds.map(({ creature }) => creature)), "A creature remembers the player twice"),
  friendships: z.array(friendshipSchema).max((MAX_CREATURES * (MAX_CREATURES - 1)) / 2).refine((friendships) => isUnique(friendships.map(({ between }) => between.join())), "Two creatures are friends twice"),
  discoveries: z.array(discoverySchema).refine((found) => isUnique(found.map((discovery) => discovery.id)), "A discovery is listed twice"),
  journal: journalSchema,
  inventory: z.array(stackSchema).max(POCKETS),
  gathered: z.array(gatheredSchema).refine((entries) => isUnique(entries.map(({ objectId }) => objectId)), "Something was gathered twice at once"),
  decorations: z.array(decorationSchema).max(MAX_DECORATIONS).refine((placed) => isUnique(placed.map((decoration) => decoration.id)), "Two decorations share an id"),
});

export interface SaveEnvelope {
  format: typeof SAVE_FORMAT;
  version: number;
  savedAt: number;
  world: WorldState;
}

export type DecodeResult =
  | { ok: true; world: WorldState }
  | { ok: false; reason: "invalid" | "newer-version"; detail: string };

export function encodeSave(world: WorldState, savedAt: number): SaveEnvelope {
  return { format: SAVE_FORMAT, version: SAVE_VERSION, savedAt, world };
}

export function decodeSave(
  raw: unknown,
  migrations: Migrations = MIGRATIONS,
  currentVersion: number = SAVE_VERSION,
): DecodeResult {
  const envelope = envelopeSchema.safeParse(raw);
  if (!envelope.success) return { ok: false, reason: "invalid", detail: z.prettifyError(envelope.error) };

  const { version } = envelope.data;
  if (version > currentVersion) {
    return { ok: false, reason: "newer-version", detail: `Save is v${version}; this build reads v${currentVersion}.` };
  }

  let payload = envelope.data.world;
  for (let from = version; from < currentVersion; from++) {
    const migrate = migrations[from];
    if (!migrate) return { ok: false, reason: "invalid", detail: `No migration from v${from}.` };
    try {
      payload = migrate(payload);
    } catch (error) {
      return { ok: false, reason: "invalid", detail: `Migration from v${from} failed: ${String(error)}` };
    }
  }

  const world = worldSchema.safeParse(payload);
  if (!world.success) return { ok: false, reason: "invalid", detail: z.prettifyError(world.error) };
  return { ok: true, world: world.data };
}
