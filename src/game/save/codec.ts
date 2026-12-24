import { z } from "zod";
import type { WorldState } from "@/game/world/world";

export const SAVE_FORMAT = "moss-and-moon";
export const SAVE_VERSION = 1;

/** Upgrades a world payload from the version it is keyed by to the next one. */
export type Migrations = Readonly<Record<number, (world: unknown) => unknown>>;

/** Add an entry (and raise SAVE_VERSION) whenever the shape of WorldState changes. */
const MIGRATIONS: Migrations = {};

const envelopeSchema = z.object({
  format: z.literal(SAVE_FORMAT),
  version: z.int().positive(),
  savedAt: z.number().nonnegative(),
  world: z.unknown(),
});

const worldSchema: z.ZodType<WorldState> = z.object({
  seed: z.int().nonnegative(),
  islandName: z.string().min(1).max(40),
  createdAt: z.number().nonnegative(),
  tick: z.int().nonnegative(),
  lastSimulatedAt: z.number().nonnegative(),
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
