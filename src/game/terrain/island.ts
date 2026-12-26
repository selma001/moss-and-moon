import { clamp, createNoise, mix, smoothstep } from "@/lib/noise";
import { createRng } from "@/lib/random";
import { MOONREST } from "./moonrest";

/** Ground-plane position. The viewer starts on the +z side, with +x to the right. */
export type Point = readonly [x: number, z: number];

export interface ChannelPoint {
  x: number;
  z: number;
  /** Height of the water surface. */
  level: number;
  halfWidth: number;
}

/** One floating piece of ground. */
export interface Land {
  /** Its middle. */
  x: number;
  z: number;
  /** Distance from its middle to its coast. */
  edgeAt(angle: number): number;
  /** 0 at its middle, 1 at its coast. */
  reachAt(x: number, z: number): number;
}

/** The floating stones between the island and Moonrest. */
export interface Crossing {
  from: Point;
  to: Point;
  length: number;
  stones: readonly { x: number; y: number; z: number }[];
  /** Position along the way, from 0 at the start to its length, and distance from its middle line. */
  at(x: number, z: number): readonly [along: number, across: number];
  /** Height of the stones that far along. */
  heightAt(along: number): number;
}

/** The island and little Moonrest beside it. */
export interface Island {
  /** Distance from the middle of the island to its coast. */
  edgeAt(angle: number): number;
  /** 0 at the middle of the nearest land, 1 at its coast. */
  reachAt(x: number, z: number): number;
  /** Ground height, including the beds of the pond and streams. */
  heightAt(x: number, z: number): number;
  /** Depth of the rocky underside at a point. Always below the ground. */
  rootAt(x: number, z: number): number;
  /** 0 at the middle of the pond, 1 at its shore. */
  pondReachAt(x: number, z: number): number;
  /** 0 mid-stream, 1 at the bank, larger on dry land. */
  streamReachAt(x: number, z: number): number;
  /** Distance to the middle of the footpath. */
  pathDistanceAt(x: number, z: number): number;
  /** Spring to pond, then pond to the waterfall. */
  streams: readonly [inflow: readonly ChannelPoint[], outflow: readonly ChannelPoint[]];
  footpath: readonly Point[];
  main: Land;
  moonrest: Land;
  crossing: Crossing;
}

/** The composed places of the island. The same on every seed, so the view is always balanced. */
export const PLACES = {
  cottage: { x: -2.4, z: -1.2, turn: 0.38, radius: 1.45 },
  garden: { x: -3.75, z: 1.0, turn: 0.25, radius: 1 },
  pond: { x: 1.9, z: 2.0, radius: 1.42 },
  blossomTree: { x: 3.35, z: -2.6 },
  bridge: { x: 2.55, z: -0.3, turn: 0.42 },
  sprout: { x: 0.25, z: -1.25 },
} as const;

export const WATER_LEVEL = 0.3;

const HALF_WIDTH_X = 6.5;
const HALF_WIDTH_Z = 5.3;
const COTTAGE_FLOOR = 0.8;
const GARDEN_FLOOR = 0.62;
const WATERFALL_ANGLE = 0.72;

const INFLOW: readonly Point[] = [[3.0, -1.6], [2.3, -0.95], [2.72, -0.05], [2.15, 0.7], [2.05, 1.45]];
const FOOTPATH: readonly Point[] = [[-2.2, 0.2], [-1.55, 1.05], [-0.2, 0.95], [1.2, 0.35], [2.55, -0.3], [3.75, -0.75], [4.2, -1.75]];

/** Catmull-Rom curve through the given points. */
function smoothCurve(points: readonly Point[], stepsPerSpan: number): Point[] {
  const at = (i: number) => points[clamp(i, 0, points.length - 1)]!;
  const curve: Point[] = [];
  for (let span = 0; span < points.length - 1; span++) {
    const [a, b, c, d] = [at(span - 1), at(span), at(span + 1), at(span + 2)];
    for (let step = 0; step < stepsPerSpan; step++) {
      const t = step / stepsPerSpan;
      const axis = (k: 0 | 1) =>
        0.5 *
        (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
      curve.push([axis(0), axis(1)]);
    }
  }
  curve.push(at(points.length - 1));
  return curve;
}

/** Closest point on a line of points: its distance, and how far between which two points it lies. */
function nearestOn(line: readonly { x: number; z: number }[], x: number, z: number) {
  let best = { distance: Infinity, index: 0, t: 0 };
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i]!;
    const b = line[i + 1]!;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz));
    const distance = Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
    if (distance < best.distance) best = { distance, index: i, t };
  }
  return best;
}

const hill = (x: number, z: number, cx: number, cz: number, radius: number, height: number) =>
  height * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (radius * radius));

/** Moonrest: one gentle hill, always in the same place, with a coast of its own on every seed. */
function createMoonrest(seed: number) {
  const { x: cx, z: cz, radius } = MOONREST;
  const rng = createRng(seed, "moonrest-shape");
  const [p0, p1] = [rng.range(0, Math.PI * 2), rng.range(0, Math.PI * 2)];
  const noise = createNoise(seed, "moonrest-ground");
  const edgeAt = (angle: number) => radius * (1 + 0.05 * Math.sin(angle * 2 + p0) + 0.035 * Math.sin(angle * 5 + p1));
  const reachAt = (x: number, z: number) => Math.hypot(x - cx, z - cz) / edgeAt(Math.atan2(z - cz, x - cx));
  return {
    x: cx,
    z: cz,
    edgeAt,
    reachAt,
    heightAt(x: number, z: number) {
      const reach = Math.min(reachAt(x, z), 1);
      const inland = 1 - smoothstep(0.6, 1, reach);
      return 0.32 + 0.4 * (1 - reach ** 5) - 0.12 * reach ** 8 + inland * (hill(x, z, cx + 0.45, cz - 0.7, 1.2, 0.42) + noise(x * 1.1, z * 1.1) * 0.09);
    },
    rootAt(x: number, z: number) {
      const reach = Math.min(reachAt(x, z), 1);
      const spire = hill(x, z, cx - 0.2, cz + 0.1, 0.75, 1.1);
      const crags = noise(x * 1.5 + 30, z * 1.5) * 0.5 * (1 - reach ** 6);
      return Math.min(0.1 - 1.7 * (1 - reach ** 1.7) ** 1.1 - spire * (1 - reach ** 3) + crags, 0.05) - 0.15;
    },
  };
}

/** Where the way over leaves the coast, seen from the middle of the island. */
const CROSSING_ANGLE = -0.55;

function createCrossing(edgeAt: (angle: number) => number, moon: Land, heightAt: (x: number, z: number) => number): Crossing {
  const start = edgeAt(CROSSING_ANGLE) * 0.86;
  const from: Point = [Math.cos(CROSSING_ANGLE) * start, Math.sin(CROSSING_ANGLE) * start];
  const homeward = Math.atan2(from[1] - moon.z, from[0] - moon.x);
  const landing = moon.edgeAt(homeward) * 0.66;
  const to: Point = [moon.x + Math.cos(homeward) * landing, moon.z + Math.sin(homeward) * landing];
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const [dx, dz] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
  const [low, high] = [heightAt(...from), heightAt(...to)];
  const crossingHeight = (along: number) => {
    const t = clamp(along / length);
    return mix(low, high, t) + 0.04 + 0.2 * Math.sin(t * Math.PI);
  };
  const count = Math.round(length / 0.36);
  return {
    from,
    to,
    length,
    stones: Array.from({ length: count }, (_, i) => {
      const along = ((i + 0.5) / count) * length;
      // Not quite in line, like stones someone once laid by hand.
      const aside = i % 2 === 0 ? 0.045 : -0.045;
      return { x: from[0] + dx * along - dz * aside, y: crossingHeight(along), z: from[1] + dz * along + dx * aside };
    }),
    at: (x, z) => [(x - from[0]) * dx + (z - from[1]) * dz, Math.abs((z - from[1]) * dx - (x - from[0]) * dz)],
    heightAt: crossingHeight,
  };
}

/** The shape of an island as pure functions of the world seed. */
export function createIsland(seed: number): Island {
  const rng = createRng(seed, "island-shape");
  const [p0, p1, p2, p3] = Array.from({ length: 4 }, () => rng.range(0, Math.PI * 2)) as [number, number, number, number];
  const noise = createNoise(seed, "island-ground");

  const edgeAt = (angle: number) => {
    const ellipse = 1 / Math.hypot(Math.cos(angle) / HALF_WIDTH_X, Math.sin(angle) / HALF_WIDTH_Z);
    const wobble =
      0.03 * Math.sin(angle * 2 + p0) + 0.035 * Math.sin(angle * 3 + p1) + 0.022 * Math.sin(angle * 5 + p2) + 0.013 * Math.sin(angle * 9 + p3);
    return ellipse * (1 + wobble);
  };
  const mainReachAt = (x: number, z: number) => Math.hypot(x, z) / edgeAt(Math.atan2(z, x));
  const moon = createMoonrest(seed);
  /** Far enough around Moonrest to include its coast, and nowhere near the island. */
  const isMoonrest = (x: number, z: number) => Math.hypot(x - moon.x, z - moon.z) < MOONREST.radius * 1.4;

  const pondReachAt = (x: number, z: number) => {
    const dx = (x - PLACES.pond.x) / 1.15;
    const dz = z - PLACES.pond.z;
    const angle = Math.atan2(dz, dx);
    const shore = PLACES.pond.radius * (1 + 0.1 * Math.sin(angle * 2 + 0.6) + 0.06 * Math.sin(angle * 3 + 2));
    return Math.hypot(dx, dz) / shore;
  };

  /** Ground before water has shaped it. */
  const landAt = (x: number, z: number) => {
    const reach = Math.min(mainReachAt(x, z), 1);
    const inland = 1 - smoothstep(0.72, 1, reach);
    let y = 0.52 * (1 - reach ** 5) - 0.12 * reach ** 8;
    y += inland * (
      hill(x, z, PLACES.blossomTree.x, PLACES.blossomTree.z, 1.9, 1.15) +
      hill(x, z, -4.4, -2.6, 1.6, 0.45) +
      hill(x, z, -1.2, 3.1, 1.3, 0.22) +
      hill(x, z, 0.4, -3.6, 1.5, 0.35) +
      noise(x * 0.8, z * 0.8) * 0.1 +
      noise(x * 2.1 + 9, z * 2.1) * 0.035
    );
    const { cottage, garden } = PLACES;
    y = mix(GARDEN_FLOOR, y, smoothstep(0.85, 1.6, Math.hypot(x - garden.x, z - garden.z)));
    y = mix(COTTAGE_FLOOR, y, smoothstep(cottage.radius, cottage.radius + 1, Math.hypot(x - cottage.x, z - cottage.z)));

    const pond = pondReachAt(x, z);
    const basin = WATER_LEVEL + clamp((pond - 1) * 0.5, -0.4, 0.3);
    return mix(basin, Math.max(y, WATER_LEVEL + 0.06 - 0.5 * smoothstep(0.86, 1, reach)), smoothstep(1, 1.55, pond));
  };

  /** Water runs just under the banks and never uphill. */
  const channel = (points: Point[], from: number, floor: number, halfWidth: (t: number) => number): ChannelPoint[] => {
    let level = from;
    return points.map(([x, z], i) => {
      level = Math.max(Math.min(level, landAt(x, z) - 0.05), floor);
      return { x, z, level, halfWidth: halfWidth(i / (points.length - 1)) };
    });
  };

  const fallEdge = edgeAt(WATERFALL_ANGLE);
  const fall: Point = [Math.cos(WATERFALL_ANGLE) * fallEdge, Math.sin(WATERFALL_ANGLE) * fallEdge];
  const outflowStart: Point = [PLACES.pond.x + 1.15, PLACES.pond.z + 0.35];
  const middle: Point = [mix(outflowStart[0], fall[0], 0.5) + 0.12, mix(outflowStart[1], fall[1], 0.5) - 0.15];

  const inflow = channel(smoothCurve(INFLOW, 9), Infinity, WATER_LEVEL + 0.006, (t) => mix(0.15, 0.25, t));
  const outflow = channel(smoothCurve([outflowStart, middle, fall], 9), WATER_LEVEL + 0.006, -1, (t) => mix(0.27, 0.2, t));
  const streams = [inflow, outflow] as const;

  const nearestStream = (x: number, z: number) => {
    const found = streams.map((points) => {
      const { distance, index, t } = nearestOn(points, x, z);
      const a = points[index]!;
      const b = points[index + 1]!;
      return { across: distance / mix(a.halfWidth, b.halfWidth, t), level: mix(a.level, b.level, t) };
    }) as [{ across: number; level: number }, { across: number; level: number }];
    return found[0].across < found[1].across ? found[0] : found[1];
  };

  const heightAt = (x: number, z: number) => {
    if (isMoonrest(x, z)) return moon.heightAt(x, z);
    const land = landAt(x, z);
    const { across, level } = nearestStream(x, z);
    if (across > 3.4) return land;
    const bed = level + clamp((across - 1) * 0.07, -0.09, 0.1);
    const ground = mix(bed, land, smoothstep(1, 3.4, across));
    // Streams cut into the land, but never build up the floor of the pond.
    return pondReachAt(x, z) < 1 ? Math.min(ground, land) : ground;
  };

  const footpath = smoothCurve(FOOTPATH, 7);
  const footpathLine = footpath.map(([x, z]) => ({ x, z }));

  return {
    edgeAt,
    reachAt: (x, z) => (isMoonrest(x, z) ? moon.reachAt(x, z) : mainReachAt(x, z)),
    main: { x: 0, z: 0, edgeAt, reachAt: mainReachAt },
    moonrest: moon,
    crossing: createCrossing(edgeAt, moon, heightAt),
    heightAt,
    pondReachAt,
    streamReachAt: (x, z) => nearestStream(x, z).across,
    pathDistanceAt: (x, z) => nearestOn(footpathLine, x, z).distance,
    rootAt(x, z) {
      if (isMoonrest(x, z)) return moon.rootAt(x, z);
      const reach = Math.min(mainReachAt(x, z), 1);
      const body = -3.1 * (1 - reach ** 1.7) ** 1.15;
      const spires = -(hill(x, z, 0.5, -0.3, 1.5, 2.3) + hill(x, z, -2.7, 0.5, 0.95, 1.5) + hill(x, z, 2.9, 0.9, 0.85, 1.2));
      const crags = (noise(x * 1.1 + 30, z * 1.1) * 0.7 + noise(x * 2.6, z * 2.6 + 30) * 0.32) * (1 - reach ** 6);
      return Math.min(body + spires * (1 - reach ** 3) + crags, -0.05) - 0.25;
    },
    streams,
    footpath,
  };
}
