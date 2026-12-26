import type { AssetId } from "@/game/assets/manifest";
import { habitatOf } from "@/game/creatures/habitat";
import type { Plant } from "@/game/plants/plants";
import { groundOf } from "@/game/terrain/ground";
import { PLACES } from "@/game/terrain/island";
import { isBridgeOpen } from "@/game/terrain/moonrest";
import { type Decoration, type DecorationId, footprintAt, MAX_DECORATIONS, type Patch, type Pose, shapeOf } from "./decorations";

/** The parts of the world that decide where something may stand. */
export interface Site {
  seed: number;
  plants: readonly Plant[];
  decorations: readonly Decoration[];
  /** Left out, the way to Moonrest is closed. */
  discoveries?: readonly { id: string }[];
}

export type Refusal = "edge" | "water" | "building" | "path" | "landing" | "obstacle" | "plant" | "decoration" | "slope" | "blocks-way" | "too-many";
export type Verdict = { ok: true } | { ok: false; reason: Refusal };

/** Outside this share of the way to the coast, the ground is too close to the edge. */
const MAX_REACH = 0.97;
/** Difference in height that a decoration can stand on, for every unit of width. */
const STEEPEST = 0.75;
const PATH_WIDTH = 0.2;
/** Kept free at both ends of the way to Moonrest, whether it can be seen yet or not. */
const LANDING_WIDTH = 0.36;
const TIGHT = 0.02;

/** Half the size of the buildings, with a little room for eaves and pickets. */
const BUILDINGS = [
  { ...PLACES.cottage, halfX: 1.32, halfZ: 1.48 },
  { ...PLACES.garden, halfX: 0.9, halfZ: 0.7 },
  { ...PLACES.bridge, halfX: 1.02, halfZ: 0.42 },
];
/** How much room natural things take up at the ground, before scaling. */
const OBSTACLES: Partial<Record<AssetId, number>> = { "round-tree": 0.22, conifer: 0.55, birch: 0.16, bush: 0.55, rock: 1, lantern: 0.13, "blossom-tree": 0.5, reeds: 0.18, toadstool: 0.14, glowcap: 0.14, waystone: 0.28, "silver-willow": 0.2, moonstones: 0.42 };
const PLANT_ROOM = 0.24;

const overlaps = (a: Patch, b: Patch) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2 < (a.radius + b.radius - TIGHT) ** 2;

function touchesBuilding(patch: Patch, { x, z, turn, halfX, halfZ }: (typeof BUILDINGS)[number]) {
  const [dx, dz, cos, sin] = [patch.x - x, patch.z - z, Math.cos(turn), Math.sin(turn)];
  const right = Math.max(Math.abs(dx * cos - dz * sin) - halfX, 0);
  const front = Math.max(Math.abs(dx * sin + dz * cos) - halfZ, 0);
  return Math.hypot(right, front) < patch.radius;
}

const natural = new WeakMap<object, Patch[]>();
function obstaclesOn(seed: number): Patch[] {
  const { layout } = groundOf(seed);
  let known = natural.get(layout);
  if (!known) {
    known = Object.entries(OBSTACLES).flatMap(([asset, radius]) => (layout.placements[asset as AssetId] ?? []).map(({ x, z, scale }) => ({ x, z, radius: radius * scale })));
    natural.set(layout, known);
  }
  return known;
}

/** Whether something may stand here. Used for the preview and again when it is really placed. */
export function checkPlacement({ seed, plants, decorations, discoveries = [] }: Site, item: DecorationId, pose: Pose): Verdict {
  const no = (reason: Refusal): Verdict => ({ ok: false, reason });
  if (![pose.x, pose.z, pose.turn].every(Number.isFinite)) return no("edge");
  if (decorations.length >= MAX_DECORATIONS) return no("too-many");

  const { island } = groundOf(seed);
  const { isFlat = false } = shapeOf(item);
  const patches = footprintAt(item, pose);
  const rim = patches.flatMap(({ x, z, radius }) => Array.from({ length: 8 }, (_, i) => [x + Math.cos((i * Math.PI) / 4) * radius, z + Math.sin((i * Math.PI) / 4) * radius] as const));

  if (rim.some(([x, z]) => island.reachAt(x, z) > MAX_REACH)) return no("edge");
  const isOpen = isBridgeOpen(discoveries);
  if (!isOpen && patches.some(({ x, z }) => island.moonrest.reachAt(x, z) < 1)) return no("edge");
  if (rim.some(([x, z]) => island.pondReachAt(x, z) < 1.04 || island.streamReachAt(x, z) < 1.25)) return no("water");
  if (patches.some((patch) => BUILDINGS.some((building) => touchesBuilding(patch, building)))) return no("building");
  if (!isFlat && patches.some(({ x, z, radius }) => island.pathDistanceAt(x, z) < PATH_WIDTH + radius)) return no("path");
  const { crossing } = island;
  const isOnLanding = patches.some(({ x, z, radius }) => {
    const [along, across] = crossing.at(x, z);
    return along > -0.5 - radius && along < crossing.length + 0.4 + radius && across < LANDING_WIDTH + radius;
  });
  if (isOnLanding) return no("landing");
  if (patches.some((patch) => obstaclesOn(seed).some((thing) => overlaps(patch, thing)))) return no("obstacle");
  if (patches.some((patch) => plants.some(({ x, z }) => overlaps(patch, { x, z, radius: PLANT_ROOM })))) return no("plant");
  const taken = decorations.flatMap((other) => footprintAt(other.item, other));
  if (patches.some((patch) => taken.some((other) => overlaps(patch, other)))) return no("decoration");

  const heights = rim.map(([x, z]) => island.heightAt(x, z));
  const width = 2 * Math.max(...rim.map(([x, z]) => Math.hypot(x - pose.x, z - pose.z)));
  if (Math.max(...heights) - Math.min(...heights) > STEEPEST * width) return no("slope");

  // Everybody must still be able to get everywhere.
  if (!isFlat && !habitatOf(seed, plants, decorations, isOpen).staysOpen(patches)) return no("blocks-way");
  return { ok: true };
}

/** Whole degrees are plenty, and keep saves tidy. */
const tidy = (turn: number) => Math.round((((turn % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) * 1000) / 1000;
const round = (value: number) => Math.round(value * 1000) / 1000;

export type PlaceResult = { ok: true; decorations: readonly Decoration[]; placed: Decoration } | { ok: false; reason: Refusal };

export function addDecoration(site: Site, item: DecorationId, pose: Pose): PlaceResult {
  const at: Pose = { x: round(pose.x), z: round(pose.z), turn: tidy(pose.turn) };
  const verdict = checkPlacement(site, item, at);
  if (!verdict.ok) return verdict;
  const highest = Math.max(0, ...site.decorations.map(({ id }) => Number(id.replace(/^\D+/, "")) || 0));
  const placed: Decoration = { id: `placed-${highest + 1}`, item, ...at };
  return { ok: true, decorations: [...site.decorations, placed], placed };
}

/** The nearest place where something fits, looking outwards from a point. */
export function findRoom(site: Site, item: DecorationId, { x, z, turn }: Pose): Pose | undefined {
  for (let distance = 0; distance < 6; distance += 0.25) {
    const steps = Math.max(Math.ceil(distance * 10), 1);
    for (let i = 0; i < steps; i++) {
      const angle = (i / steps) * Math.PI * 2 + Math.PI / 2;
      const pose = { x: x + Math.cos(angle) * distance, z: z + Math.sin(angle) * distance, turn };
      if (checkPlacement(site, item, pose).ok) return pose;
    }
  }
  return undefined;
}
