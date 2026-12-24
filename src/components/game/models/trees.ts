import type { BufferGeometry } from "three";
import { createRng } from "@/lib/random";
import { blade, type Clump, foliage, limb, merge, paint, place, type Vec3 } from "./shapes";
import type { ModelPart } from "./model";

const BARK = "#8a6a58";
const BARK_LIGHT = "#b08e74";

function roots(count: number, radius: number, reach: number, color: string, to: string): BufferGeometry[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 + (i % 2) * 0.35;
    const [x, z] = [Math.cos(angle), Math.sin(angle)];
    const points: Vec3[] = [[x * radius * 0.3, radius * 2.2, z * radius * 0.3], [x * radius, radius * 0.7, z * radius], [x * reach, -0.06, z * reach]];
    return paint(limb(points, radius * 0.55, radius * 0.2, 5, 5), color, { to, soft: true });
  });
}

export function buildRoundTree(): ModelPart[] {
  const rng = createRng(11, "model-round-tree");
  const clumps: Clump[] = [
    { at: [0, 1.62, 0], radius: 0.62 },
    { at: [0.48, 1.32, 0.12], radius: 0.42 },
    { at: [-0.46, 1.36, 0.2], radius: 0.44 },
    { at: [-0.12, 1.3, -0.46], radius: 0.42 },
    { at: [0.16, 1.22, 0.46], radius: 0.38 },
    { at: [0.2, 2.02, -0.06], radius: 0.38 },
  ];
  const trunk = merge([
    paint(limb([[0, -0.1, 0], [0.05, 0.4, 0.02], [-0.03, 0.8, 0], [0, 1.4, 0]], 0.15, 0.08, 9), BARK, { to: BARK_LIGHT, soft: true }),
    paint(limb([[0, 0.75, 0], [0.2, 1, 0.05], [0.42, 1.25, 0.1]], 0.07, 0.035, 5, 5), BARK_LIGHT, { soft: true }),
    paint(limb([[0, 0.65, 0], [-0.2, 0.95, 0.1], [-0.4, 1.25, 0.16]], 0.07, 0.035, 5, 5), BARK_LIGHT, { soft: true }),
    ...roots(5, 0.11, 0.3, BARK, BARK),
  ]);
  return [
    { geometry: trunk, material: "solid" },
    { geometry: foliage(clumps, rng, { shadow: "#6a9a7c", light: "#c8dfae", leaves: 1400, leafSize: 0.115 }), material: "canopy" },
  ];
}

export function buildConifer(): ModelPart[] {
  const rng = createRng(12, "model-conifer");
  const tiers = 6;
  const skirts: BufferGeometry[] = [];
  for (let tier = 0; tier < tiers; tier++) {
    const up = tier / (tiers - 1);
    const radius = 0.72 * (1 - up * 0.78);
    const y = 0.55 + up * 1.65;
    const count = Math.round(19 - up * 9);
    for (let layer = 0; layer < 2; layer++) {
      for (let i = 0; i < count; i++) {
        const turn = ((i + layer * 0.5) / count) * Math.PI * 2 + rng.range(-0.07, 0.07);
        const length = radius * (layer ? 0.78 : 1) * rng.range(0.88, 1.1);
        const frond = paint(blade(length, 0.24 * (1 - up * 0.35), -0.42), layer ? "#8fbd9c" : "#669684", { tone: rng.range(0.9, 1.12), soft: true });
        // Lit as part of a cone, not as a flat strip.
        const normal = frond.getAttribute("normal");
        for (let v = 0; v < normal.count; v++) normal.setXYZ(v, 0, 0.72, 0.69);
        const colors = frond.getAttribute("color");
        const position = frond.getAttribute("position");
        for (let v = 0; v < colors.count; v++) {
          const tip = 0.72 + (position.getZ(v) / length) * 0.55;
          colors.setXYZ(v, colors.getX(v) * tip, colors.getY(v) * tip, colors.getZ(v) * tip);
        }
        skirts.push(place(frond, [0, y + layer * 0.12, 0], [0.12, turn, 0]));
      }
    }
  }
  skirts.push(
    place(paint(foliage([{ at: [0, 0, 0], radius: 0.1, flat: 2.2 }], rng, { shadow: "#8fbd9c", light: "#a9cfaa", leaves: 14, leafSize: 0.09 }), "#7ba58a", { soft: true }), [0, 2.38, 0]),
  );
  const core = paint(limb([[0, 0.5, 0], [0, 1.4, 0], [0, 2.4, 0]], 0.4, 0.03, 8, 9), "#5b8a78", { soft: true });
  const trunk = merge([paint(limb([[0, -0.1, 0], [0.02, 0.3, 0], [0, 0.8, 0]], 0.13, 0.1, 4), BARK, { soft: true }), ...roots(4, 0.09, 0.22, BARK, BARK)]);
  return [
    { geometry: trunk, material: "solid" },
    { geometry: merge([core, ...skirts]), material: "canopy" },
  ];
}

export function buildBirch(): ModelPart[] {
  const rng = createRng(13, "model-birch");
  const stem: Vec3[] = [[0, -0.1, 0], [0.04, 0.6, 0.02], [-0.03, 1.2, 0], [0.05, 2, 0]];
  const marks = Array.from({ length: 9 }, () => {
    const y = rng.range(0.1, 1.2);
    const turn = rng.range(0, Math.PI * 2);
    return place(paint(limb([[-0.04, 0, 0], [0, 0.004, 0.012], [0.04, 0, 0]], 0.012, 0.01, 2, 4), "#7d7470"), [Math.sin(turn) * 0.078, y, Math.cos(turn) * 0.078], [0, turn, 0]);
  });
  const clumps: Clump[] = [
    { at: [0, 1.25, 0], radius: 0.36, flat: 1.1 },
    { at: [0.12, 1.65, 0.06], radius: 0.37, flat: 1.1 },
    { at: [-0.1, 1.95, -0.05], radius: 0.33, flat: 1.15 },
    { at: [0.05, 2.3, 0], radius: 0.24, flat: 1.3 },
    { at: [-0.22, 1.5, 0.1], radius: 0.26 },
  ];
  return [
    { geometry: merge([paint(limb(stem, 0.095, 0.04, 10), "#d9cfc4", { to: "#f3ebdf", soft: true }), ...marks]), material: "solid" },
    { geometry: foliage(clumps, rng, { shadow: "#a3bd85", light: "#ece9b4", leaves: 950, leafSize: 0.09 }), material: "canopy" },
  ];
}

export function buildBush(): ModelPart[] {
  const rng = createRng(14, "model-bush");
  const clumps: Clump[] = [
    { at: [0, 0.22, 0], radius: 0.34, flat: 0.85 },
    { at: [0.28, 0.16, 0.1], radius: 0.25, flat: 0.85 },
    { at: [-0.26, 0.17, 0.08], radius: 0.27, flat: 0.85 },
    { at: [0.02, 0.16, -0.26], radius: 0.25, flat: 0.85 },
  ];
  const berries = Array.from({ length: 16 }, () => {
    const clump = clumps[Math.floor(rng.next() * clumps.length)]!;
    const [turn, up] = [rng.range(0, Math.PI * 2), rng.range(0.1, 0.95)];
    const ring = Math.sqrt(1 - up * up) * clump.radius * 1.06;
    return place(paint(limb([[0, -0.022, 0], [0, 0, 0], [0, 0.022, 0]], 0.028, 0.016, 2, 5), "#e8afaf", { to: "#f6d3cf", soft: true }), [
      clump.at[0] + Math.cos(turn) * ring,
      clump.at[1] + up * clump.radius * 0.92,
      clump.at[2] + Math.sin(turn) * ring,
    ]);
  });
  return [{ geometry: merge([foliage(clumps, rng, { shadow: "#669476", light: "#b8d6a4", leaves: 520, leafSize: 0.09 }), ...berries]), material: "canopy" }];
}

/** The heart of the island: a crooked old tree with a little door between its roots. */
export function buildBlossomTree(): ModelPart[] {
  const rng = createRng(15, "model-blossom-tree");
  const bark = { to: "#a98a86", soft: true };
  const wood = [
    paint(limb([[0, -0.15, 0], [0.12, 0.45, 0.05], [-0.1, 0.95, 0], [0.04, 1.45, 0.02]], 0.31, 0.17, 12, 9), "#75595a", bark),
    paint(limb([[0, 1.15, 0], [0.35, 1.5, 0.12], [0.85, 1.75, 0.2], [1.1, 2.1, 0.22]], 0.13, 0.04, 8, 6), "#8b6c6a", bark),
    paint(limb([[-0.02, 1.1, 0], [-0.4, 1.4, 0.18], [-0.85, 1.65, 0.3], [-1.05, 1.95, 0.3]], 0.13, 0.04, 8, 6), "#8b6c6a", bark),
    paint(limb([[0.03, 1.3, 0], [0.05, 1.7, -0.35], [0.1, 1.95, -0.8]], 0.11, 0.04, 7, 6), "#8b6c6a", bark),
    paint(limb([[0.03, 1.35, 0], [-0.05, 1.8, 0.1], [0.05, 2.4, 0.05]], 0.12, 0.05, 7, 6), "#8b6c6a", bark),
    ...roots(7, 0.24, 0.66, "#6d5253", "#8b6c6a"),
  ];
  // The door, with a step and a tiny lit window.
  const door: BufferGeometry[] = [
    place(paint(limb([[0, 0, -0.03], [0, 0, 0], [0, 0, 0.05]], 0.115, 0.115, 2, 14), "#e3b98f"), [0.03, 0.22, 0.27], [0, 0.05, 0], [1, 1.3, 1]),
    place(paint(limb([[0, 0, 0], [0, 0, 0.06]], 0.09, 0.09, 1, 14), "#b9a8d9"), [0.03, 0.21, 0.275], [0, 0.05, 0], [1, 1.32, 1]),
    place(paint(limb([[-0.13, 0, 0], [0, 0.01, 0.02], [0.13, 0, 0]], 0.045, 0.045, 3, 6), "#c9bccb"), [0.04, 0.05, 0.42]),
  ];
  const clumps: Clump[] = [
    { at: [0.05, 2.55, 0], radius: 0.74 },
    { at: [0.92, 2.2, 0.2], radius: 0.6 },
    { at: [-0.88, 2.1, 0.3], radius: 0.62 },
    { at: [0.1, 2.12, -0.78], radius: 0.62 },
    { at: [0.12, 2.15, 0.66], radius: 0.5 },
    { at: [0.6, 2.62, -0.42], radius: 0.48 },
    { at: [-0.52, 2.62, -0.35], radius: 0.5 },
    { at: [1.28, 1.95, 0.05], radius: 0.36 },
    { at: [-1.28, 1.82, 0.22], radius: 0.36 },
  ];
  // Glowing seed-lights hang below the crown.
  const lights = Array.from({ length: 11 }, (_, i) => {
    const turn = (i / 11) * Math.PI * 2 + 0.2;
    const reach = 0.65 + (i % 3) * 0.26;
    const drop = rng.range(0.2, 0.45);
    const [x, y, z] = [Math.cos(turn) * reach, 1.72, Math.sin(turn) * reach * 0.85];
    return [
      place(paint(limb([[0, 0, 0], [0, -drop, 0]], 0.006, 0.006, 1, 3), "#cbb6c9"), [x, y, z]),
      place(paint(limb([[0, 0.07, 0], [0, 0.03, 0], [0, -0.05, 0]], 0.012, 0.045, 3, 7), "#f8e3b0", { soft: true }), [x, y - drop, z]),
    ];
  }).flat();
  return [
    { geometry: merge([...wood, ...door]), material: "solid" },
    { geometry: foliage(clumps, rng, { shadow: "#cf9fc4", light: "#fcdcd6", leaves: 2300, leafSize: 0.115 }), material: "canopy" },
    { geometry: merge(lights), material: "spirit" },
  ];
}
