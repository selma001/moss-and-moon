import { z } from "zod";
import { WEATHER_KINDS } from "@/game/environment/weather";
import { MIN_HEALTH } from "@/game/plants/plants";
import { GROWTH_STAGES, SPECIES_IDS } from "@/game/plants/species";
import type { WorldState } from "@/game/world/world";
import { MIGRATIONS, type Migrations } from "./migrations";

export const SAVE_FORMAT = "moss-and-moon";
export const SAVE_VERSION = 2;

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

const worldSchema: z.ZodType<WorldState> = z.object({
  seed: z.int().nonnegative(),
  islandName: z.string().min(1).max(40),
  createdAt: z.number().nonnegative(),
  tick,
  lastSimulatedAt: z.number().nonnegative(),
  weather: weatherSchema,
  plants: z.array(plantSchema).refine((plants) => isUnique(plants.map((plant) => plant.id)), "Two plants share an id"),
  discoveries: z.array(z.object({ objectId: id, tick })).refine((found) => isUnique(found.map(({ objectId }) => objectId)), "A discovery is listed twice"),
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
