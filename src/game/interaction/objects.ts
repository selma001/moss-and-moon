import type { AssetId } from "@/game/assets/manifest";
import type { Island, Point } from "@/game/terrain/island";
import { type Plant, plantForm } from "@/game/plants/plants";
import type { SpeciesId } from "@/game/plants/species";
import { PLACES, WATER_LEVEL } from "@/game/terrain/island";
import type { Layout, Placement } from "@/game/terrain/layout";
import { type KindId, KINDS, type ObjectKind } from "./kinds";

type Vec3 = readonly [x: number, y: number, z: number];

/** A simple solid that stands in for the detailed model when finding what is under the pointer. */
export interface PickShape {
  form: "ball" | "box";
  center: Vec3;
  /** Half the width, height and depth. */
  half: Vec3;
  /** Rotation around the vertical axis. */
  turn: number;
}

/** Something on the island that can be hovered, selected and acted on. */
export interface WorldObject {
  /** The same every time this island is opened. */
  id: string;
  kind: ObjectKind;
  shapes: readonly PickShape[];
  /** The model copies it is drawn with. Empty for things with a renderer of their own, such as water. */
  parts: readonly { asset: AssetId; index: number }[];
  /** Closed lines on the ground around it, for the selection light. */
  outlines: readonly (readonly Point[])[];
  /** Where it stands, for things whose size changes. Their shapes are given at full size. */
  base?: Vec3;
  /** It walks about. Its shapes and outlines are given around the origin, and whoever draws it says where it is. */
  moves?: boolean;
  /** It stands on Moonrest, out of reach until the way over is open. */
  isOnMoonrest?: boolean;
}

type LocalShape = Pick<PickShape, "form" | "center" | "half">;
const ball = (center: Vec3, half: Vec3): LocalShape => ({ form: "ball", center, half });
const box = (center: Vec3, half: Vec3): LocalShape => ({ form: "box", center, half });
/** Small plants get a little extra room, so they are easy to point at. */
const plant = (radius: number, height: number) => [box([0, height / 2, 0], [radius, height / 2, radius])];

interface Body {
  shapes: readonly LocalShape[];
  /** Distance from the middle to the selection light. */
  radius: number;
}

/** Sizes follow the built-in models, before scaling. */
const BODIES = {
  cottage: { radius: 1.42, shapes: [box([0, 0.6, 0.05], [1.02, 0.85, 1.12]), box([0, 1.65, 0.05], [0.62, 0.45, 1.15])] },
  garden: { radius: 1.12, shapes: [box([0, 0.12, 0], [0.86, 0.26, 0.65])] },
  bridge: { radius: 0.98, shapes: [box([0, 0.2, 0], [0.82, 0.3, 0.34])] },
  lantern: { radius: 0.3, shapes: [box([0, 0.35, 0], [0.09, 0.45, 0.09]), box([0, 0.84, 0], [0.15, 0.22, 0.15])] },
  "blossom-tree": { radius: 0.85, shapes: [box([0, 0.8, 0], [0.34, 0.95, 0.34]), ball([0, 2.3, 0], [1.68, 0.95, 1.3])] },
  "round-tree": { radius: 0.62, shapes: [box([0, 0.5, 0], [0.15, 0.6, 0.15]), ball([0, 1.6, 0], [0.98, 0.82, 0.95])] },
  conifer: { radius: 0.78, shapes: [ball([0, 0.75, 0], [0.68, 0.75, 0.66]), ball([0, 1.65, 0], [0.34, 0.95, 0.34])] },
  birch: { radius: 0.48, shapes: [box([0, 0.5, 0], [0.11, 0.6, 0.11]), ball([0, 1.75, 0], [0.52, 0.92, 0.46])] },
  bush: { radius: 0.72, shapes: [ball([0, 0.2, -0.05], [0.6, 0.38, 0.52])] },
  rock: { radius: 1.4, shapes: [ball([0.05, 0.5, 0], [1.12, 0.92, 0.88])] },
  reeds: { radius: 0.42, shapes: [box([0.05, 0.35, 0.05], [0.27, 0.4, 0.27])] },
  daisy: { radius: 0.3, shapes: plant(0.17, 0.3) },
  tulip: { radius: 0.3, shapes: plant(0.17, 0.42) },
  lavender: { radius: 0.3, shapes: plant(0.17, 0.42) },
  bluebell: { radius: 0.3, shapes: plant(0.18, 0.34) },
  fern: { radius: 0.4, shapes: plant(0.33, 0.14) },
  toadstool: { radius: 0.32, shapes: plant(0.19, 0.3) },
  glowcap: { radius: 0.32, shapes: plant(0.19, 0.3) },
  waystone: { radius: 0.5, shapes: [box([0, 0.42, 0], [0.26, 0.46, 0.16])] },
  "silver-willow": { radius: 0.6, shapes: [box([0, 0.5, 0], [0.14, 0.6, 0.14]), ball([0, 1.25, 0], [0.82, 0.75, 0.82])] },
  moonstones: { radius: 0.55, shapes: [box([0, 0.26, 0], [0.36, 0.32, 0.26])] },
  "lily-pad": { radius: 0.3, shapes: [box([0.05, 0.03, 0], [0.24, 0.05, 0.2])] },
} satisfies Partial<Record<AssetId, Body>>;
type BodyId = keyof typeof BODIES;

/** Turns a point the way Three.js turns an object around its vertical axis. */
function rotate([x, y, z]: Vec3, turn: number): Vec3 {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return [x * cos + z * sin, y, z * cos - x * sin];
}

function placeShapes(asset: BodyId, { x, y, z, turn, scale }: Placement): PickShape[] {
  return BODIES[asset].shapes.map(({ form, center, half }) => {
    const [cx, cy, cz] = rotate(center, turn);
    return {
      form,
      center: [x + cx * scale, y + cy * scale, z + cz * scale],
      half: [half[0] * scale, half[1] * scale, half[2] * scale],
      turn,
    };
  });
}

export function circle(x: number, z: number, radius: number): Point[] {
  const steps = Math.max(Math.round(radius * 40), 32);
  return Array.from({ length: steps }, (_, i) => {
    const angle = (i / steps) * Math.PI * 2;
    return [x + Math.cos(angle) * radius, z + Math.sin(angle) * radius];
  });
}

/** Every object of the island that can be interacted with. Pure, so the same island always gives the same objects. */
export function createIslandObjects(island: Island, { placements, clusters }: Layout): WorldObject[] {
  const objects: WorldObject[] = [];
  const counts = new Map<KindId, number>();
  const nextId = (kind: KindId) => {
    const count = (counts.get(kind) ?? 0) + 1;
    counts.set(kind, count);
    return `${kind}-${count}`;
  };

  /** One object made of one or more copies of a model. */
  const addCopies = (kind: KindId, asset: BodyId, start: number, count: number) => {
    const copies = (placements[asset] ?? []).slice(start, start + count);
    if (copies.length === 0) return;
    const x = copies.reduce((sum, copy) => sum + copy.x, 0) / copies.length;
    const z = copies.reduce((sum, copy) => sum + copy.z, 0) / copies.length;
    const radius = Math.max(...copies.map((copy) => Math.hypot(copy.x - x, copy.z - z) + BODIES[asset].radius * copy.scale));
    objects.push({
      id: nextId(kind),
      kind: KINDS[kind],
      shapes: copies.flatMap((copy) => placeShapes(asset, copy)),
      parts: copies.map((_, i) => ({ asset, index: start + i })),
      outlines: [circle(x, z, radius)],
      ...(island.moonrest.reachAt(x, z) < 1.1 && { isOnMoonrest: true }),
    });
  };

  for (const asset of ["cottage", "garden", "bridge", "lantern", "blossom-tree", "round-tree", "conifer", "birch", "bush", "rock", "reeds", "waystone", "silver-willow", "moonstones"] as const) {
    placements[asset]?.forEach((_, i) => addCopies(asset, asset, i, 1));
  }
  // Plants that were sown together are one object. Picking single daisies would be fiddly.
  for (const { kind, asset, start, count } of clusters) addCopies(kind, asset, start, count);

  addCopies("lily-pads", "lily-pad", 0, Infinity);
  const lilies = objects.at(-1)!;
  objects[objects.length - 1] = {
    ...lilies,
    parts: [...lilies.parts, ...(placements["water-lily"] ?? []).map((_, index) => ({ asset: "water-lily" as const, index }))],
  };

  objects.push(createPond(island), createStream(island), createWaterfall(island));
  return objects;
}

function createPond(island: Island): WorldObject {
  const { x, z, radius } = PLACES.pond;
  const shore = Array.from({ length: 96 }, (_, i): Point => {
    const angle = (i / 96) * Math.PI * 2;
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
    // Reach grows evenly with distance along any one direction.
    const distance = 1.04 / island.pondReachAt(x + dx, z + dz);
    return [x + dx * distance, z + dz * distance];
  });
  // Wider than the pond in places. The banks hide the rest from the pointer.
  const half: Vec3 = [radius * 1.3, 0.02, radius * 1.14];
  return { id: "pond", kind: KINDS.pond, shapes: [{ form: "ball", center: [x, WATER_LEVEL, z], half, turn: 0 }], parts: [], outlines: [shore] };
}

function createStream(island: Island): WorldObject {
  const shapes: PickShape[] = [];
  const outlines: Point[][] = [];
  for (const channel of island.streams) {
    const [left, right]: [Point[], Point[]] = [[], []];
    channel.forEach((point, i) => {
      if (island.pondReachAt(point.x, point.z) < 1) return;
      const [before, after] = [channel[Math.max(i - 1, 0)]!, channel[Math.min(i + 1, channel.length - 1)]!];
      const [dx, dz] = [after.x - before.x, after.z - before.z];
      const length = Math.hypot(dx, dz);
      const [nx, nz] = [(-dz / length) * point.halfWidth * 1.2, (dx / length) * point.halfWidth * 1.2];
      left.push([point.x + nx, point.z + nz]);
      right.unshift([point.x - nx, point.z - nz]);
      shapes.push({
        form: "box",
        center: [point.x, point.level, point.z],
        half: [length / 2 + 0.02, 0.03, point.halfWidth * 1.1],
        turn: Math.atan2(-dz, dx),
      });
    });
    outlines.push([...left, ...right]);
  }
  return { id: "stream", kind: KINDS.stream, shapes, parts: [], outlines };
}

function createWaterfall(island: Island): WorldObject {
  const [previous, lip] = island.streams[1].slice(-2) as [Island["streams"][1][number], Island["streams"][1][number]];
  const angle = Math.atan2(lip.z - previous.z, lip.x - previous.x);
  const [x, z] = [lip.x + Math.cos(angle) * 0.42, lip.z + Math.sin(angle) * 0.42];
  return {
    id: "waterfall",
    kind: KINDS.waterfall,
    shapes: [{ form: "box", center: [x, lip.level - 1.45, z], half: [0.26, 1.45, 0.34], turn: -angle }],
    parts: [],
    outlines: [circle(lip.x, lip.z, 0.42)],
  };
}

/** Height and half the width of each species, fully grown. */
const PLANT_SIZES: Record<SpeciesId, readonly [height: number, half: number]> = {
  moonbell: [0.85, 0.24],
  sunflower: [1.28, 0.26],
  foxglove: [0.95, 0.22],
  poppy: [0.52, 0.2],
  hydrangea: [0.57, 0.36],
  starflower: [0.62, 0.24],
  cloudberry: [0.36, 0.32],
};

/** Every plant is an object of its own, under the same id as in the world. */
export function createPlantObjects(island: Island, plants: readonly Plant[]): WorldObject[] {
  return plants.map(({ id, species, x, z }) => {
    const [height, half] = PLANT_SIZES[species];
    const y = island.heightAt(x, z);
    return {
      id,
      // The one the island began with hides a secret.
      kind: id === "sprout" ? KINDS.sprout : KINDS[species],
      shapes: [{ form: "box", center: [x, y + height / 2, z], half: [half, height / 2, half], turn: 0 }],
      parts: [],
      outlines: [circle(x, z, half + 0.16)],
      base: [x, y, z],
    };
  });
}

/** How much of its full size a plant fills. Seeds count as larger than they are, so they can be pointed at. */
export const pickSizeOf = (plant: Plant) => Math.max(plantForm(plant).foliage, 0.36);

/** Whether a hill or bank stands between the viewer and a point. */
export function isBehindGround(island: Island, [fx, fy, fz]: Vec3, [tx, ty, tz]: Vec3): boolean {
  const highest = 2;
  const steps = 28;
  // Only the last stretch of the line runs low enough to meet the ground.
  const from = fy > highest && fy > ty ? Math.min((fy - highest) / (fy - ty), 1) : 0;
  for (let i = 0; i <= steps; i++) {
    const t = from + (1 - from) * (i / steps);
    const [x, y, z] = [fx + (tx - fx) * t, fy + (ty - fy) * t, fz + (tz - fz) * t];
    if (island.reachAt(x, z) < 1 && y < island.heightAt(x, z) - 0.05) return true;
  }
  return false;
}
