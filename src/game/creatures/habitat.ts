import type { KindId } from "@/game/interaction/kinds";
import { createIslandObjects } from "@/game/interaction/objects";
import type { Plant } from "@/game/plants/plants";
import { type Decoration, obstaclesOf, type Patch } from "@/game/placement/decorations";
import { groundOf } from "@/game/terrain/ground";
import { type Island, PLACES, type Point } from "@/game/terrain/island";
import type { Layout } from "@/game/terrain/layout";
import { isGlowing } from "@/game/plants/species";
import { createRng } from "@/lib/random";
import type { SpotKind } from "./species";

/** A place to stand, next to something worth visiting. */
export interface Spot {
  id: string;
  kind: SpotKind;
  /** The object it belongs to, under the id used for interaction. Null for open ground. */
  objectId: string | null;
  x: number;
  z: number;
  /** What to look at from here. */
  facing: Point;
  /** Cover from the rain, from 0 to 1. */
  shelter: number;
  /** Open to the wind, from 0 to 1. */
  exposure: number;
  /** Behind the cottage or a tree, where the player rarely sees anyone. */
  isHidden: boolean;
}

/** Everything creatures know about the island. Worked out from the seed, the plants and the decorations, and never saved. */
export interface Habitat {
  spots: readonly Spot[];
  spotById(id: string): Spot | undefined;
  isWalkable(x: number, z: number): boolean;
  /** The nearest place a creature can stand and walk from. */
  nearestWalkable(x: number, z: number): Point;
  /** A route around every obstacle, starting at the given point. Null if there is none. */
  routeTo(spot: Spot, x: number, z: number): Point[] | null;
  /** Whether this is a bridge, where standing about would block the way. */
  isOnBridge(x: number, z: number): boolean;
  /** Whether every part of the island could still be reached with these patches of ground taken. */
  staysOpen(patches: readonly Patch[]): boolean;
}

/** Size of a square of the walking map. */
const CELL = 0.2;
/** Squares to the left of the middle of the island, and in all. */
const [LEFT, COLUMNS] = [35, 88];
/** Squares behind the middle of the island, and in all. They reach past Moonrest. */
const [BEHIND, ROWS] = [44, 73];
const CELLS = COLUMNS * ROWS;
const UNREACHED = -1;

const cellOf = (x: number, z: number) => {
  const [column, row] = [Math.floor(x / CELL + LEFT), Math.floor(z / CELL + BEHIND)];
  return column < 0 || row < 0 || column >= COLUMNS || row >= ROWS ? UNREACHED : row * COLUMNS + column;
};
const centerOf = (cell: number): Point => [((cell % COLUMNS) + 0.5 - LEFT) * CELL, (Math.floor(cell / COLUMNS) + 0.5 - BEHIND) * CELL];

const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

/** Position on the bridge: along the deck and across it. */
function onBridge(x: number, z: number): Point {
  const { bridge } = PLACES;
  const [dx, dz, cos, sin] = [x - bridge.x, z - bridge.z, Math.cos(bridge.turn), Math.sin(bridge.turn)];
  return [dx * cos - dz * sin, dx * sin + dz * cos];
}

const isOnFootbridge = (x: number, z: number) => {
  const [along, across] = onBridge(x, z);
  return Math.abs(along) < 1 && Math.abs(across) < 0.35;
};

/** Half the width of the way across the floating stones. */
const STONE_WAY = 0.2;
/** The way begins a little inland, so that it always joins open ground. */
const isOnCrossing = ({ crossing }: Island, x: number, z: number, margin = 0) => {
  const [along, across] = crossing.at(x, z);
  return along > -0.3 - margin && along < crossing.length + 0.2 + margin && across < STONE_WAY + margin;
};

/** Height of whatever a creature stands on: the ground, the deck of the bridge, or the floating stones. */
export function createSurface(island: Island, { placements }: Layout): (x: number, z: number) => number {
  const deck = placements.bridge?.[0]?.y ?? 0;
  return (x, z) => {
    const [passed, aside] = island.crossing.at(x, z);
    if (passed > 0 && passed < island.crossing.length && aside < 0.35) return Math.max(island.reachAt(x, z) < 1 ? island.heightAt(x, z) : 0, island.crossing.heightAt(passed));
    const ground = island.heightAt(x, z);
    const [along, across] = onBridge(x, z);
    if (Math.abs(along) > 0.8 || Math.abs(across) > 0.3) return ground;
    return Math.max(ground, deck + 0.2 * (1 - (along / 0.78) ** 2) + 0.03);
  };
}

/** How far creatures keep from the middle of things, before scaling. They include half a creature. */
const KEEP_AWAY = { "round-tree": 0.36, conifer: 0.5, birch: 0.32, bush: 0.58, rock: 1.05, lantern: 0.26, "blossom-tree": 0.6, reeds: 0.22, toadstool: 0.2, glowcap: 0.2, waystone: 0.36, "silver-willow": 0.36, moonstones: 0.5 } as const;

/** Half a creature, kept clear around whatever the player has placed. */
const BESIDE_DECORATION = 0.18;
/** Corners this small, in squares, may be lost behind a decoration. */
const LOST_CORNER = 8;

function createWalkable(island: Island, { placements }: Layout, plants: readonly Pick<Plant, "x" | "z">[], obstacles: readonly Patch[], isMoonrestOpen: boolean) {
  const solid = [
    { x: PLACES.cottage.x, z: PLACES.cottage.z, radius: 1.5 },
    { x: PLACES.garden.x, z: PLACES.garden.z, radius: 1.08 },
    ...Object.entries(KEEP_AWAY).flatMap(([asset, radius]) =>
      (placements[asset as keyof typeof KEEP_AWAY] ?? []).map(({ x, z, scale }) => ({ x, z, radius: radius * scale + (asset === "rock" ? 0.12 : 0) })),
    ),
    ...plants.map(({ x, z }) => ({ x, z, radius: 0.24 })),
    ...obstacles.map(({ x, z, radius }) => ({ x, z, radius: radius + BESIDE_DECORATION })),
  ];
  return (x: number, z: number) => {
    const [along, across] = onBridge(x, z);
    if (Math.abs(along) < 0.95 && Math.abs(across) < 0.17) return true;
    if (isMoonrestOpen && isOnCrossing(island, x, z)) return true;
    return (
      island.reachAt(x, z) < 0.92 &&
      island.pondReachAt(x, z) > 1.07 &&
      island.streamReachAt(x, z) > 1.75 &&
      solid.every((thing) => (x - thing.x) ** 2 + (z - thing.z) ** 2 > thing.radius ** 2)
    );
  };
}

/** Which objects make which kind of place, and how much cover they give. */
const VISITED: Partial<Record<KindId, readonly [kind: SpotKind, shelter: number]>> = {
  daisy: ["flower", 0], tulip: ["flower", 0], lavender: ["flower", 0], bluebell: ["flower", 0],
  toadstool: ["mushroom", 0], glowcap: ["glow", 0], "glowcap-ring": ["glow", 0.3],
  "round-tree": ["tree", 0.9], conifer: ["tree", 1], birch: ["tree", 0.6], bush: ["tree", 0.5],
  "blossom-tree": ["curiosity", 1], lantern: ["curiosity", 0], rock: ["stone", 0.1],
  waystone: ["curiosity", 0], "silver-willow": ["tree", 0.8], moonstones: ["glow", 0],
};
/** Degrees around an object. Beside it comes first, so both can be seen from the front of the island. */
const SIDES = [15, 165, 55, 125, -25, 205, 270] as const;

export function createHabitat(seed: number, plants: readonly Pick<Plant, "id" | "species" | "x" | "z">[], decorations: readonly Decoration[] = [], isMoonrestOpen = false): Habitat {
  const { island, layout } = groundOf(seed);
  // Without the floating stones nothing connects Moonrest to the footpath, so it stays out of reach by itself.
  const canStand = createWalkable(island, layout, plants, obstaclesOf(decorations), isMoonrestOpen);
  const isOnBridge = (x: number, z: number) => isOnFootbridge(x, z) || (isMoonrestOpen && isOnCrossing(island, x, z, 0.1));

  const open = new Uint8Array(CELLS);
  for (let cell = 0; cell < CELLS; cell++) open[cell] = canStand(...centerOf(cell)) ? 1 : 0;
  /** Extra cost of squares beside an obstacle, so routes keep a little distance. */
  const tight = new Uint8Array(CELLS);
  for (let cell = 0; cell < CELLS; cell++) {
    if (STEPS.some(([dx, dz]) => !open[cell + dx + dz * COLUMNS])) tight[cell] = 6;
  }

  /** For every square, the next one on the shortest way to `goal`. */
  const flowTo = (goal: number): Int16Array => {
    const next = new Int16Array(CELLS).fill(UNREACHED);
    const cost = new Int32Array(CELLS).fill(0x7fffffff);
    // Costs are small whole numbers, so a ring of buckets replaces a sorted queue.
    const buckets: number[][] = Array.from({ length: 32 }, () => []);
    cost[goal] = 0;
    next[goal] = goal;
    buckets[0]!.push(goal);
    for (let at = 0, waiting = 1; waiting > 0; at++) {
      const bucket = buckets[at % 32]!;
      while (bucket.length > 0) {
        const cell = bucket.pop()!;
        waiting--;
        if (cost[cell] !== at) continue;
        for (const [dx, dz] of STEPS) {
          const to = cell + dx + dz * COLUMNS;
          // The outermost squares are never open, so this cannot wrap around the map.
          if (!open[to] || (dx !== 0 && dz !== 0 && (!open[cell + dx] || !open[cell + dz * COLUMNS]))) continue;
          const total = at + (dx !== 0 && dz !== 0 ? 14 : 10) + tight[to]!;
          if (total >= cost[to]!) continue;
          cost[to] = total;
          next[to] = cell;
          buckets[total % 32]!.push(to);
          waiting++;
        }
      }
    }
    return next;
  };

  // Only ground connected to the middle of the footpath counts.
  const home = cellOf(...([-0.2, 0.95] as const));
  const connected = flowTo(home);
  for (let cell = 0; cell < CELLS; cell++) if (connected[cell] === UNREACHED) open[cell] = 0;
  const isWalkable = (x: number, z: number) => open[cellOf(x, z)] === 1;

  /** Tall things, seen from the front of the island. */
  const screens = [
    { x: PLACES.cottage.x, z: PLACES.cottage.z, radius: 1.75 },
    ...(["round-tree", "conifer", "birch", "silver-willow"] as const).flatMap((asset) => (layout.placements[asset] ?? []).map(({ x, z, scale }) => ({ x, z, radius: scale * 0.95 }))),
  ];
  const spots: Spot[] = [];
  const addSpot = (spot: Omit<Spot, "exposure" | "isHidden">) => {
    if (!isWalkable(spot.x, spot.z) || isOnBridge(spot.x, spot.z) || spots.some(({ x, z }) => Math.hypot(x - spot.x, z - spot.z) < 0.3)) return false;
    const height = island.heightAt(spot.x, spot.z);
    spots.push({
      ...spot,
      exposure: Math.min(Math.max((height - 0.75) / 0.6, (island.reachAt(spot.x, spot.z) - 0.7) / 0.2, 0), 1) * (1 - spot.shelter),
      isHidden: screens.some(({ x, z, radius }) => Math.abs(spot.x - x) < radius * 0.75 && z - spot.z > 0.1 && z - spot.z < 3),
    });
    return true;
  };
  /** Up to `count` places to stand around one thing. */
  const surround = (objectId: string, kind: SpotKind, shelter: number, x: number, z: number, distance: number, count: number) => {
    let found = 0;
    for (const side of SIDES) {
      if (found === count) return;
      const angle = (side / 180) * Math.PI;
      const id = `${objectId}@${Math.round(x * 100)},${Math.round(z * 100)},${side}`;
      if (addSpot({ id, kind, objectId, x: x + Math.cos(angle) * distance, z: z + Math.sin(angle) * distance, facing: [x, z], shelter })) found++;
    }
  };

  for (const { id, shapes } of createIslandObjects(island, layout)) {
    const visited = VISITED[id.replace(/-\d+$/, "") as KindId];
    if (!visited) continue;
    // A drift of flowers is visited at a few of its flowers, a tree at its trunk.
    const isGroup = shapes.length > 2;
    const chosen = isGroup ? [0, 1, 2].map((i) => shapes[Math.floor(((i + 0.5) / 3) * shapes.length)]!) : [shapes[0]!];
    for (const { center, half } of chosen) surround(id, ...visited, center[0], center[2], half[0] + 0.28, visited[0] === "glow" ? 3 : isGroup ? 1 : 2);
  }
  for (const { id, species, x, z } of plants) surround(id, isGlowing(species) ? "glow" : "plant", 0, x, z, 0.42, 2);

  const { pond } = PLACES;
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
    const shore = 1 / island.pondReachAt(pond.x + dx, pond.z + dz);
    // As close to the water as the walking map allows.
    for (let out = 0.12; out < 0.5; out += 0.06) {
      const [x, z] = [pond.x + dx * (shore + out), pond.z + dz * (shore + out)];
      if (addSpot({ id: `pond@${i}`, kind: "water", objectId: "pond", x, z, facing: [pond.x, pond.z], shelter: 0 })) break;
    }
  }
  island.streams.forEach((points, stream) => {
    for (let i = 3; i < points.length - 3; i += 5) {
      const [point, after] = [points[i]!, points[i + 1]!];
      const length = Math.hypot(after.x - point.x, after.z - point.z);
      for (const side of [1, -1]) {
        const out = ((point.halfWidth * 1.75 + 0.14) * side) / length;
        const [x, z] = [point.x - (after.z - point.z) * out, point.z + (after.x - point.x) * out];
        if (island.pondReachAt(x, z) > 1.3) addSpot({ id: `stream@${stream},${i},${side}`, kind: "water", objectId: "stream", x, z, facing: [point.x, point.z], shelter: 0 });
      }
    }
  });

  const rng = createRng(seed, "creature-spots");
  for (let i = 0; i < 260; i++) {
    const angle = rng.range(0, Math.PI * 2);
    const distance = Math.sqrt(rng.next()) * 0.86 * island.edgeAt(angle);
    const [x, z, look] = [Math.cos(angle) * distance, Math.sin(angle) * distance, rng.range(0, Math.PI * 2)];
    if (spots.some((spot) => spot.kind === "open" && Math.hypot(spot.x - x, spot.z - z) < 0.9)) continue;
    // Away from the bridge, where standing about would block the way.
    if (Math.hypot(x - PLACES.bridge.x, z - PLACES.bridge.z) < 1.2) continue;
    addSpot({ id: `open@${i}`, kind: "open", objectId: null, x, z, facing: [x + Math.cos(look), z + Math.sin(look)], shelter: 0 });
  }

  if (isMoonrestOpen) {
    const { moonrest } = island;
    const moonRng = createRng(seed, "moonrest-spots");
    for (let i = 0; i < 40; i++) {
      const angle = moonRng.range(0, Math.PI * 2);
      const distance = Math.sqrt(moonRng.next()) * 0.86 * moonrest.edgeAt(angle);
      const [x, z, look] = [moonrest.x + Math.cos(angle) * distance, moonrest.z + Math.sin(angle) * distance, moonRng.range(0, Math.PI * 2)];
      if (spots.some((spot) => spot.kind === "open" && Math.hypot(spot.x - x, spot.z - z) < 0.7)) continue;
      addSpot({ id: `moonrest@${i}`, kind: "open", objectId: null, x, z, facing: [x + Math.cos(look), z + Math.sin(look)], shelter: 0 });
    }
  }

  const byId = new Map(spots.map((spot) => [spot.id, spot]));
  const flows = new Map<number, Int16Array>();
  const canSee = (from: Point, to: Point) => {
    const steps = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 0.07);
    for (let i = 1; i < steps; i++) if (!isWalkable(from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps)) return false;
    return true;
  };

  const nearestWalkable = (x: number, z: number): Point => {
    if (isWalkable(x, z)) return [x, z];
    let best: Point = centerOf(home);
    for (let cell = 0, closest = Infinity; cell < CELLS; cell++) {
      if (!open[cell]) continue;
      const center = centerOf(cell);
      const distance = Math.hypot(center[0] - x, center[1] - z);
      if (distance < closest) [closest, best] = [distance, center];
    }
    return best;
  };

  return {
    spots,
    spotById: (id) => byId.get(id),
    isWalkable,
    isOnBridge,
    nearestWalkable,
    routeTo(spot, x, z) {
      const goal = cellOf(spot.x, spot.z);
      const flow = flows.get(goal) ?? flowTo(goal);
      flows.set(goal, flow);
      const start = nearestWalkable(x, z);
      const line: Point[] = [[x, z]];
      if (start[0] !== x || start[1] !== z) line.push(start);
      const steps: Point[] = [];
      for (let cell = cellOf(...start); cell !== goal; cell = flow[cell]!) {
        if (flow[cell] === UNREACHED) return null;
        steps.push(centerOf(cell));
      }
      steps.push([spot.x, spot.z]);
      // Walk straight for as long as nothing is in the way.
      for (let i = 0; i < steps.length; ) {
        let reach = i;
        while (reach + 1 < steps.length && canSee(line.at(-1)!, steps[reach + 1]!)) reach++;
        line.push(steps[reach]!);
        i = reach + 1;
      }
      return line;
    },
    staysOpen(patches) {
      const left = open.slice();
      let expected = 0;
      for (let cell = 0; cell < CELLS; cell++) {
        if (!left[cell]) continue;
        const [x, z] = centerOf(cell);
        if (patches.some((patch) => (x - patch.x) ** 2 + (z - patch.z) ** 2 <= (patch.radius + BESIDE_DECORATION) ** 2)) left[cell] = 0;
        else expected++;
      }
      if (!left[home]) return false;
      left[home] = 0;
      let reached = 1;
      for (const waiting = [home]; waiting.length > 0; ) {
        const cell = waiting.pop()!;
        for (const step of [1, -1, COLUMNS, -COLUMNS]) {
          const to = cell + step;
          if (!left[to]) continue;
          left[to] = 0;
          reached++;
          waiting.push(to);
        }
      }
      return expected - reached <= LOST_CORNER;
    },
  };
}

const recent: { key: string; habitat: Habitat }[] = [];

/** The habitat of an island. Kept while it is in use, because it takes a moment to work out. */
export function habitatOf(seed: number, plants: readonly Pick<Plant, "id" | "species" | "x" | "z">[], decorations: readonly Decoration[] = [], isMoonrestOpen = false): Habitat {
  const key = `${seed}|${isMoonrestOpen}|${plants.map(({ id, x, z }) => `${id}@${x},${z}`).join()}|${obstaclesOf(decorations).map(({ x, z, radius }) => `${x},${z},${radius}`).join()}`;
  const known = recent.find((entry) => entry.key === key);
  if (known) return known.habitat;
  const habitat = createHabitat(seed, plants, decorations, isMoonrestOpen);
  recent.unshift({ key, habitat });
  recent.length = Math.min(recent.length, 3);
  return habitat;
}
