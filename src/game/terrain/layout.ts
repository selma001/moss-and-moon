import type { AssetId } from "@/game/assets/manifest";
import { createNoise } from "@/lib/noise";
import { createRng, type Rng } from "@/lib/random";
import { type Island, PLACES, WATER_LEVEL } from "./island";
import { MOONREST_PLACES, WAYSTONE } from "./moonrest";

/** Where one object stands. Everything a renderer needs, and nothing it owns. */
export interface Placement {
  x: number;
  y: number;
  z: number;
  /** Rotation around the vertical axis. */
  turn: number;
  scale: number;
  /** 0 to 1, picks a tint between the two colours of a species. */
  shade: number;
}

/** Something that darkens the ground around its foot. */
export interface Occluder {
  x: number;
  z: number;
  radius: number;
}

/** Plants that were sown together: a run of `count` placements of one asset. */
export interface Cluster {
  kind: "daisy" | "tulip" | "lavender" | "bluebell" | "fern" | "toadstool" | "glowcap" | "glowcap-ring";
  asset: "daisy" | "tulip" | "lavender" | "bluebell" | "fern" | "toadstool" | "glowcap";
  start: number;
  count: number;
}

export interface Layout {
  placements: Partial<Record<AssetId, Placement[]>>;
  clusters: Cluster[];
  occluders: Occluder[];
}

type Spot = readonly [x: number, z: number, scale: number];

const TREES = {
  "round-tree": [[-4.7, -1.7, 1.1], [-3.5, -3.3, 1.2], [-5.1, 0.3, 0.8], [5.0, 0.65, 0.85], [0.1, -4.1, 1]],
  conifer: [[-1.1, -4.1, 1.15], [-2.0, -3.9, 0.85], [1.25, -4.2, 1.25], [0.85, -3.35, 0.75], [5.1, -1.5, 0.8]],
  birch: [[-4.5, 2.5, 0.95], [-5.0, 1.75, 1.1], [-3.8, 2.95, 0.75], [4.75, -0.5, 0.85]],
  bush: [[-3.55, -0.1, 0.8], [-1.0, -1.9, 0.9], [-0.7, -3.3, 0.7], [2.05, -3.3, 0.9], [5.15, -2.1, 0.55], [0.25, 3.95, 0.75], [-2.7, 3.6, 0.7], [4.7, 1.55, 0.6]],
} satisfies Partial<Record<AssetId, readonly Spot[]>>;

const ROCKS: readonly Spot[] = [
  [3.2, -1.5, 0.24], [2.72, -1.95, 0.27], [2.55, -1.55, 0.2], [3.3, 1.2, 0.34], [0.3, 2.75, 0.42], [0.62, 3.1, 0.26],
  [3.1, 3.15, 0.38], [-2.0, 2.6, 0.45], [-1.65, 2.85, 0.25], [3.55, -3.75, 0.42], [-5.4, -0.7, 0.42], [-0.3, -2.6, 0.35],
  [1.75, -1.2, 0.24], [3.15, 0.1, 0.22], [5.35, 0, 0.36], [-3.1, 4.0, 0.3], [2.0, 3.7, 0.22],
];

interface Patch {
  asset: Exclude<Cluster["asset"], "glowcap"> | "moss-mound";
  x: number;
  z: number;
  radius: number;
  count: number;
}

const PATCHES: readonly Patch[] = [
  { asset: "daisy", x: -0.6, z: 2.1, radius: 1.15, count: 30 },
  { asset: "daisy", x: 0.2, z: -0.4, radius: 0.9, count: 16 },
  { asset: "daisy", x: 4.4, z: 1.2, radius: 0.7, count: 10 },
  { asset: "tulip", x: -0.95, z: -0.55, radius: 0.55, count: 12 },
  { asset: "tulip", x: -1.6, z: 3.3, radius: 0.9, count: 20 },
  { asset: "tulip", x: -3.4, z: -0.05, radius: 0.5, count: 7 },
  { asset: "lavender", x: 0.6, z: 3.7, radius: 0.85, count: 20 },
  { asset: "lavender", x: -0.75, z: -2.2, radius: 0.7, count: 13 },
  { asset: "bluebell", x: 4.0, z: -1.3, radius: 0.9, count: 20 },
  { asset: "bluebell", x: -3.3, z: 2.9, radius: 0.8, count: 16 },
  { asset: "bluebell", x: 1.5, z: -2.5, radius: 0.8, count: 12 },
  { asset: "fern", x: -4.0, z: -2.6, radius: 1.2, count: 13 },
  { asset: "fern", x: 0.4, z: -3.8, radius: 1.3, count: 13 },
  { asset: "fern", x: 4.6, z: -1.3, radius: 1, count: 7 },
  { asset: "toadstool", x: -1.0, z: -3.3, radius: 0.8, count: 7 },
  { asset: "toadstool", x: -4.6, z: -0.7, radius: 0.6, count: 5 },
  { asset: "toadstool", x: 4.7, z: 0.1, radius: 0.5, count: 3 },
  { asset: "moss-mound", x: 1.6, z: -3.0, radius: 1.4, count: 16 },
  { asset: "moss-mound", x: -4.0, z: -2.0, radius: 1.5, count: 14 },
  { asset: "moss-mound", x: 3.4, z: 1.2, radius: 1.6, count: 12 },
  { asset: "moss-mound", x: -2.6, z: 3.1, radius: 1.3, count: 10 },
];

/** Plants stay this far from the edge, however the coast wobbles. */
const MAX_REACH = 0.87;

/** Dry, uncluttered ground where something can grow. */
export function isOpenGround(island: Island, x: number, z: number, margin = 0): boolean {
  const { cottage, garden, bridge, sprout } = PLACES;
  return (
    island.reachAt(x, z) < 0.995 &&
    island.pondReachAt(x, z) > 1.06 + margin * 0.6 &&
    island.streamReachAt(x, z) > 1.35 + margin * 2 &&
    island.pathDistanceAt(x, z) > 0.21 + margin &&
    Math.hypot(x - cottage.x, z - cottage.z) > cottage.radius + margin &&
    Math.hypot(x - garden.x, z - garden.z) > garden.radius - 0.1 + margin &&
    Math.hypot(x - bridge.x, z - bridge.z) > 0.5 &&
    Math.hypot(x - sprout.x, z - sprout.z) > 0.22 + margin
  );
}

/** Tries random spots until enough are accepted. Asking for more never moves the earlier ones. */
function scatter(count: number, attempt: () => Placement | undefined): Placement[] {
  const found: Placement[] = [];
  for (let tries = 0; found.length < count && tries < count * 40; tries++) {
    const placement = attempt();
    if (placement) found.push(placement);
  }
  return found;
}

/** Everything except grass, whose amount depends on the detail level. */
export function createLayout(island: Island, seed: number): Layout {
  const rng = createRng(seed, "layout");
  const placements: Layout["placements"] = {};
  const clusters: Cluster[] = [];
  const occluders: Occluder[] = [];

  const add = (asset: AssetId, placement: Placement) => (placements[asset] ??= []).push(placement);
  const stand = (x: number, z: number, scale: number, turn = rng.range(0, Math.PI * 2), sink = 0): Placement => ({
    x,
    y: island.heightAt(x, z) - sink * scale,
    z,
    turn,
    scale,
    shade: rng.next(),
  });
  /** Pulls an authored spot inland if this seed's coast is narrow there. */
  const inland = ([x, z, scale]: Spot): Spot => {
    const pull = Math.min(MAX_REACH / island.reachAt(x, z), 1);
    return [x * pull, z * pull, scale];
  };

  /** Flowers that would grow through the waystone grow beside it. */
  const besideWaystone = (placement: Placement): Placement => {
    const [dx, dz] = [placement.x - WAYSTONE.x, placement.z - WAYSTONE.z];
    const distance = Math.hypot(dx, dz);
    if (distance > 0.32) return placement;
    const [x, z] = [WAYSTONE.x + (dx / distance) * 0.36, WAYSTONE.z + (dz / distance) * 0.36];
    return { ...placement, x, y: placement.y + island.heightAt(x, z) - island.heightAt(placement.x, placement.z), z };
  };

  const { cottage, garden, bridge, blossomTree } = PLACES;
  add("cottage", stand(cottage.x, cottage.z, 1.22, cottage.turn));
  add("garden", stand(garden.x, garden.z, 1, garden.turn));
  const deck = island.streams[0].reduce((a, b) => (Math.hypot(b.x - bridge.x, b.z - bridge.z) < Math.hypot(a.x - bridge.x, a.z - bridge.z) ? b : a));
  add("bridge", { x: bridge.x, y: deck.level + 0.12, z: bridge.z, turn: bridge.turn, scale: 1, shade: 0 });
  add("blossom-tree", stand(blossomTree.x, blossomTree.z, 1.12, 0.4, 0.06));
  occluders.push({ x: cottage.x, z: cottage.z, radius: 1.75 }, { ...blossomTree, radius: 1.5 });

  for (const [asset, spots] of Object.entries(TREES) as [AssetId, readonly Spot[]][]) {
    for (const spot of spots) {
      const [x, z, scale] = inland(spot);
      add(asset, stand(x, z, scale * rng.range(0.94, 1.06), undefined, 0.05));
      occluders.push({ x, z, radius: scale * (asset === "bush" ? 0.55 : 0.95) });
    }
  }
  for (const spot of ROCKS) {
    const [x, z, scale] = inland(spot);
    add("rock", stand(x, z, scale, undefined, 0.22));
    occluders.push({ x, z, radius: scale * 1.1 });
  }

  for (const { asset, x, z, radius, count } of PATCHES) {
    const start = placements[asset]?.length ?? 0;
    const sown = scatter(count, () => {
      const angle = rng.range(0, Math.PI * 2);
      const distance = Math.sqrt(rng.next()) * radius;
      const px = x + Math.cos(angle) * distance;
      const pz = z + Math.sin(angle) * distance;
      if (island.reachAt(px, pz) > 0.93 || !isOpenGround(island, px, pz, 0.05)) return undefined;
      return stand(px, pz, rng.range(0.75, 1.15), undefined, asset === "moss-mound" ? 0.05 : 0.01);
    });
    sown.forEach((placement) => add(asset, besideWaystone(placement)));
    if (asset !== "moss-mound") clusters.push({ kind: asset, asset, start, count: sown.length });
  }

  // Stepping stones along the path, except where the bridge carries it.
  island.footpath.forEach(([x, z], i) => {
    if (i % 2 === 1 || Math.hypot(x - bridge.x, z - bridge.z) < 0.85) return;
    add("stepping-stone", stand(x + rng.range(-0.06, 0.06), z + rng.range(-0.06, 0.06), rng.range(0.85, 1.15)));
  });

  // Lanterns lead from the door to the blossom tree.
  for (const [x, z] of [[-0.85, 1.42], [1.35, -0.15], [3.85, -0.35]] as const) add("lantern", stand(x, z, 1));

  addWaterside(island, rng, add, stand);

  // A discovery: a ring of glowing mushrooms, half hidden behind the blossom tree.
  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * Math.PI * 2;
    add("glowcap", stand(2.15 + Math.cos(angle) * 0.42, -4.0 + Math.sin(angle) * 0.36, rng.range(0.6, 0.95)));
  }
  clusters.push({ kind: "glowcap-ring", asset: "glowcap", start: 0, count: 9 });
  for (const [x, z, scale] of [[3.95, -2.25, 1], [2.75, -2.35, 0.8], [3.6, -3.25, 0.9], [3.75, 1.55, 0.7], [-0.45, -2.95, 0.7], [1.0, 1.25, 0.6]] as const) {
    clusters.push({ kind: "glowcap", asset: "glowcap", start: placements.glowcap?.length ?? 0, count: 1 });
    add("glowcap", stand(x, z, scale));
  }

  for (let i = 0; i < 26; i++) {
    const angle = (i / 26) * Math.PI * 2 + rng.range(-0.1, 0.1);
    const edge = island.edgeAt(angle) + 0.07;
    const [x, z] = [Math.cos(angle) * edge, Math.sin(angle) * edge];
    if (island.streamReachAt(x, z) < 3) continue;
    const rim = island.heightAt(x * 0.985, z * 0.985);
    add("vine", { x, y: rim - 0.12, z, turn: -angle + Math.PI / 2, scale: rng.range(0.6, 1.3), shade: rng.next() });
  }

  add("waystone", { x: WAYSTONE.x, y: island.heightAt(WAYSTONE.x, WAYSTONE.z) - 0.03, z: WAYSTONE.z, turn: WAYSTONE.turn, scale: 1, shade: 0.5 });
  occluders.push({ x: WAYSTONE.x, z: WAYSTONE.z, radius: 0.4 });
  furnishMoonrest(island, seed, { placements, clusters, occluders });

  return { placements, clusters, occluders };
}

function addWaterside(
  island: Island,
  rng: Rng,
  add: (asset: AssetId, placement: Placement) => void,
  stand: (x: number, z: number, scale: number, turn?: number, sink?: number) => Placement,
) {
  const { pond } = PLACES;
  /** Finds the point at a given pond reach by walking outwards. */
  const shore = (angle: number, reach: number) => {
    let distance = 0;
    while (island.pondReachAt(pond.x + Math.cos(angle) * distance, pond.z + Math.sin(angle) * distance) < reach) distance += 0.02;
    return [pond.x + Math.cos(angle) * distance, pond.z + Math.sin(angle) * distance] as const;
  };

  for (let i = 0; i < 30; i++) {
    const angle = (i / 30) * Math.PI * 2 + rng.range(-0.08, 0.08);
    const [x, z] = shore(angle, rng.range(1, 1.1));
    if (island.streamReachAt(x, z) < 1.7) continue;
    // Reeds gather at the back and sides, so the water stays visible from the front.
    const isReed = Math.sin(angle * 2.5 + 1.2) > 0.25 && Math.sin(angle) < 0.75;
    add(isReed ? "reeds" : "pebble", stand(x, z, isReed ? rng.range(0.75, 1.1) : rng.range(0.5, 1.2)));
  }

  for (const points of island.streams) {
    points.forEach((point, i) => {
      const next = points[i + 1];
      if (!next || i < 2 || island.pondReachAt(point.x, point.z) < 1.15) return;
      if (Math.hypot(point.x - PLACES.bridge.x, point.z - PLACES.bridge.z) < 0.4) return;
      const length = Math.hypot(next.x - point.x, next.z - point.z);
      const side = i % 2 === 0 ? 1 : -1;
      const offset = (point.halfWidth * rng.range(1.15, 1.6) * side) / length;
      add("pebble", stand(point.x - (next.z - point.z) * offset, point.z + (next.x - point.x) * offset, rng.range(0.55, 1.25)));
    });
  }

  for (const [dx, dz, scale] of [[-0.75, 0.25, 1], [-0.5, 0.6, 0.75], [-0.95, -0.2, 0.7], [0.55, 0.75, 0.9], [0.25, 0.95, 0.65], [0.7, -0.45, 0.8]] as const) {
    const placement = { ...stand(pond.x + dx, pond.z + dz, scale), y: WATER_LEVEL + 0.012 };
    add("lily-pad", placement);
    if (scale > 0.85) add("water-lily", { ...placement, y: placement.y + 0.01 });
  }
}

/** What grows and stands on Moonrest. It has random numbers of its own, so the island is not affected. */
function furnishMoonrest(island: Island, seed: number, { placements, clusters, occluders }: Layout) {
  const rng = createRng(seed, "moonrest-layout");
  const { moonrest } = island;
  const add = (asset: AssetId, dx: number, dz: number, scale: number, turn: number = rng.range(0, Math.PI * 2), sink = 0) => {
    const [x, z] = [moonrest.x + dx, moonrest.z + dz];
    (placements[asset] ??= []).push({ x, y: island.heightAt(x, z) - sink * scale, z, turn, scale, shade: rng.next() });
  };
  const shadeUnder = (dx: number, dz: number, radius: number) => occluders.push({ x: moonrest.x + dx, z: moonrest.z + dz, radius });

  const { willow, crystals } = MOONREST_PLACES;
  add("silver-willow", willow.x, willow.z, 1, willow.turn, 0.05);
  shadeUnder(willow.x, willow.z, 1.1);
  add("moonstones", crystals.x, crystals.z, 1, crystals.turn, 0.04);
  shadeUnder(crystals.x, crystals.z, 0.5);
  for (const [dx, dz, scale] of [[-0.75, -1.45, 0.3], [1.65, -0.35, 0.22]] as const) {
    add("rock", dx, dz, scale, undefined, 0.22);
    shadeUnder(dx, dz, scale * 1.1);
  }

  for (const { asset, dx, dz, radius, count } of [
    { asset: "fern", dx: 0.95, dz: -1.35, radius: 0.5, count: 5 },
    { asset: "bluebell", dx: -0.35, dz: 1.35, radius: 0.45, count: 8 },
    { asset: "moss-mound", dx: 0.5, dz: -0.6, radius: 1.2, count: 9 },
    { asset: "pebble", dx: 1.1, dz: 0.6, radius: 0.6, count: 7 },
  ] as const) {
    const start = placements[asset]?.length ?? 0;
    for (let i = 0; i < count; i++) {
      const [angle, distance] = [(i / count) * Math.PI * 2 + rng.range(-0.3, 0.3), radius * rng.range(0.55, 1)];
      const [x, z] = [dx + Math.cos(angle) * distance, dz + Math.sin(angle) * distance];
      if (moonrest.reachAt(moonrest.x + x, moonrest.z + z) < 0.9) add(asset, x, z, rng.range(0.75, 1.1), undefined, 0.02);
    }
    const sown = (placements[asset]?.length ?? 0) - start;
    if (asset === "fern" || asset === "bluebell") clusters.push({ kind: asset, asset, start, count: sown });
  }

  for (let i = 0; i < 11; i++) {
    const angle = (i / 11) * Math.PI * 2 + rng.range(-0.15, 0.15);
    const edge = moonrest.edgeAt(angle);
    const [dx, dz] = [Math.cos(angle) * (edge + 0.07), Math.sin(angle) * (edge + 0.07)];
    const rim = island.heightAt(moonrest.x + Math.cos(angle) * edge * 0.985, moonrest.z + Math.sin(angle) * edge * 0.985);
    (placements.vine ??= []).push({ x: moonrest.x + dx, y: rim - 0.12, z: moonrest.z + dz, turn: -angle + Math.PI / 2, scale: rng.range(0.5, 0.95), shade: rng.next() });
  }
}

/** Grass on Moonrest, for every tuft on the island. */
const MOONREST_GRASS = 0.13;

function scatterMoonrestGrass(island: Island, seed: number, count: number): Placement[] {
  const rng = createRng(seed, "moonrest-grass");
  const { moonrest } = island;
  const { willow, crystals } = MOONREST_PLACES;
  return scatter(count, () => {
    const angle = rng.range(0, Math.PI * 2);
    const distance = Math.sqrt(rng.next()) * 0.97 * moonrest.edgeAt(angle);
    const [turn, scale, shade] = [rng.range(0, Math.PI * 2), rng.range(0.55, 1), rng.next()];
    const [dx, dz] = [Math.cos(angle) * distance, Math.sin(angle) * distance];
    if (Math.hypot(dx - willow.x, dz - willow.z) < 0.3 || Math.hypot(dx - crystals.x, dz - crystals.z) < 0.42) return undefined;
    const [x, z] = [moonrest.x + dx, moonrest.z + dz];
    return { x, y: island.heightAt(x, z) - 0.01, z, turn, scale, shade };
  });
}

/** Grass thins and thickens in drifts, and grows taller near water. It leaves room around `clearings`. */
export function scatterGrass(island: Island, seed: number, count: number, clearings: readonly { x: number; z: number }[] = []): Placement[] {
  const rng = createRng(seed, "island-grass");
  const drifts = createNoise(seed, "grass-drifts");
  const tufts = scatter(count, () => {
    const angle = rng.range(0, Math.PI * 2);
    const distance = Math.sqrt(rng.next()) * 0.99 * island.edgeAt(angle);
    const [turn, size, shade, chance] = [rng.range(0, Math.PI * 2), rng.range(0.6, 1.1), rng.next(), rng.next()];
    const x = Math.cos(angle) * distance;
    const z = Math.sin(angle) * distance;
    if (chance > 0.62 + drifts(x * 0.9, z * 0.9) * 0.6 || !isOpenGround(island, x, z)) return undefined;
    const damp = Math.max(1.5 - island.pondReachAt(x, z), 0);
    return { x, y: island.heightAt(x, z) - 0.01, z, turn, scale: size * (1 + damp), shade };
  });
  return [...tufts, ...scatterMoonrestGrass(island, seed, Math.round(count * MOONREST_GRASS))].filter(({ x, z }) => [...clearings, WAYSTONE].every((spot) => Math.hypot(x - spot.x, z - spot.z) > 0.33));
}
