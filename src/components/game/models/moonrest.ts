import { type BufferGeometry, CylinderGeometry, TorusGeometry } from "three";
import { createRng } from "@/lib/random";
import { crafted, lathe, moss, shining } from "./decorations";
import type { ModelPart } from "./model";
import { beam, mossyStone } from "./props";
import { blade, blob, type Clump, foliage, limb, merge, paint, place, type Vec3 } from "./shapes";

/* What stands on Moonrest, and what leads there. The front is +z. */

const CARVED = "#d9d2f2";

/** A six-sided crystal with a blunt point, standing at the origin. */
function crystal(radius: number, height: number, color: string, to: string): BufferGeometry {
  return merge([
    place(paint(new CylinderGeometry(radius, radius * 0.82, height * 0.72, 6, 1), color, { to }), [0, height * 0.36, 0]),
    place(paint(new CylinderGeometry(radius * 0.12, radius, height * 0.28, 6, 1), to, { to: "#ffffff" }), [0, height * 0.86, 0]),
  ]);
}

export function buildWaystone(): ModelPart[] {
  const rng = createRng(81, "model-waystone");
  const front = 0.112;
  const mark = (piece: BufferGeometry, y: number, x = 0) => shining(place(piece, [x, y, front]), 0.75);
  const line = (size: Vec3) => paint(beam(size), CARVED);
  // A door, a ring, a spring and a small light, from top to bottom.
  const pictures = [
    mark(line([0.014, 0.09, 0.02]), 0.71, -0.034), mark(line([0.014, 0.09, 0.02]), 0.71, 0.034), mark(line([0.08, 0.014, 0.02]), 0.758),
    mark(paint(new TorusGeometry(0.04, 0.009, 5, 14), CARVED, { soft: true }), 0.575),
    ...[0, 1, 2].map((i) => mark(line([0.09 - i * 0.022, 0.012, 0.02]), 0.46 - i * 0.03)),
    mark(place(line([0.036, 0.036, 0.02]), [0, 0, 0], [0, 0, Math.PI / 4]), 0.3),
  ];
  const slab = merge([
    shining(paint(place(blob(0.5, 3, rng, 0.05), [0, 0.42, 0], [0, 0, 0], [0.48, 1, 0.25]), "#94899a", { to: "#cfc4cc" }), 0),
    ...pictures,
  ]);
  return crafted([
    place(slab, [0, 0, 0], [-0.08, 0, 0.13]),
    place(mossyStone(rng, 0.15, 0.6), [0.24, -0.02, 0.06], [0, 1, 0]),
    place(mossyStone(rng, 0.1, 0.6), [-0.22, -0.01, 0.12], [0, 2.2, 0]),
    moss(rng, [-0.12, 0.02, 0.13], 1), moss(rng, [0.1, 0.01, 0.16], 0.8), moss(rng, [-0.12, 0.86, 0.01], 0.75),
  ]);
}

export function buildFloatStone(): ModelPart[] {
  const rng = createRng(82, "model-float-stone");
  const parts: BufferGeometry[] = [
    paint(place(blob(0.185, 2, rng, 0.07), [0, -0.03, 0], [0, 0, 0], [1, 0.24, 0.84]), "#a79ab0", { to: "#e2d8dc", soft: true }),
    place(paint(blob(0.12, 1, rng, 0.12), "#81758d", { to: "#a79ab0" }), [0.01, -0.12, 0], [0, 0, 0], [1, 0.8, 0.85]),
    moss(rng, [0.1, 0.005, 0.06], 0.55, 0.25), moss(rng, [-0.11, 0.004, -0.03], 0.5, 0.25),
  ];
  // The same light as in the pictures on the waystone.
  for (const [x, z] of [[-0.13, 0.09], [0.14, -0.05], [0.02, -0.14]] as const) parts.push(place(shining(paint(blob(0.014, 0, rng, 0), CARVED), 0.95), [x, -0.045, z]));
  return crafted(parts);
}

export function buildSilverWillow(): ModelPart[] {
  const rng = createRng(83, "model-silver-willow");
  const bark = "#8c8296";
  const clumps: Clump[] = [
    { at: [0, 1.72, 0], radius: 0.42, flat: 0.72 },
    { at: [0.34, 1.56, 0.12], radius: 0.32, flat: 0.72 },
    { at: [-0.33, 1.58, 0.1], radius: 0.33, flat: 0.72 },
    { at: [0.02, 1.56, -0.34], radius: 0.31, flat: 0.72 },
    { at: [0.02, 1.52, 0.35], radius: 0.28, flat: 0.72 },
  ];
  const trunk = merge([
    paint(limb([[0, -0.1, 0], [0.06, 0.35, 0.02], [-0.05, 0.8, 0], [0.02, 1.5, 0]], 0.13, 0.065, 9), bark, { to: "#c5bccb", soft: true }),
    paint(limb([[-0.02, 0.85, 0], [0.17, 1.2, 0.05], [0.34, 1.5, 0.12]], 0.055, 0.03, 5, 5), "#b5abbd", { soft: true }),
    paint(limb([[-0.03, 0.75, 0], [-0.2, 1.15, 0.05], [-0.33, 1.5, 0.1]], 0.055, 0.03, 5, 5), "#b5abbd", { soft: true }),
    ...[0, 1, 2, 3, 4].map((i) => {
      const [x, z] = [Math.cos(i * 1.3), Math.sin(i * 1.3)];
      return paint(limb([[x * 0.04, 0.24, z * 0.04], [x * 0.12, 0.07, z * 0.12], [x * 0.27, -0.06, z * 0.27]], 0.06, 0.02, 5, 5), bark, { soft: true });
    }),
  ]);
  // Long strands, green above and silver towards their ends, hung from the rim of the crown.
  const strands: BufferGeometry[] = [];
  const count = 34;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + rng.range(-0.08, 0.08);
    const reach = rng.range(0.5, 0.68);
    const [top, end] = [rng.range(1.5, 1.68), rng.range(0.42, 0.85)];
    for (let j = 0; j < 9; j++) {
      const t = j / 8;
      const out = reach + Math.sin(t * 1.9) * 0.13;
      const tone = 1 + t * 0.06;
      strands.push(place(paint(blade(0.17, 0.062, -0.12), t < 0.4 ? "#94b5a4" : "#b5cbc2", { to: t < 0.4 ? "#c3d8c6" : "#e6efea", soft: true, tone }),
        [Math.cos(angle) * out, top + (end - top) * t, Math.sin(angle) * out], [1.25 + rng.range(-0.15, 0.15), angle * -1 + (j % 2 === 0 ? 0.9 : -0.9) + Math.PI / 2, 0]));
    }
  }
  return [
    { geometry: trunk, material: "solid" },
    { geometry: merge([foliage(clumps, rng, { shadow: "#82a595", light: "#e2ecdc", leaves: 760, leafSize: 0.1 }), ...strands]), material: "canopy" },
  ];
}

export function buildMoonstones(): ModelPart[] {
  const rng = createRng(84, "model-moonstones");
  const crystals = [
    [0, 0, 0.1, 0.52, 0.04, 0.05], [0.14, 0.05, 0.075, 0.36, 0.15, -0.38], [-0.14, 0.03, 0.082, 0.4, 0.08, 0.33],
    [0.04, 0.15, 0.058, 0.24, 0.5, -0.1], [-0.09, -0.12, 0.062, 0.29, -0.4, 0.15], [0.22, -0.08, 0.05, 0.2, -0.25, -0.6],
  ] as const;
  return crafted([
    place(mossyStone(rng, 0.26, 0.4), [0, -0.05, 0]),
    ...crystals.map(([x, z, radius, height, pitch, roll], i) => shining(place(crystal(radius, height, i % 2 ? "#a9a3de" : "#a6b9e4", i % 2 ? "#efe6fb" : "#e6f1fb"), [x, 0.04, z], [pitch, i, roll]), 0.36)),
    moss(rng, [0.2, 0.04, 0.14], 0.9), moss(rng, [-0.22, 0.03, 0.12], 0.8),
  ]);
}

export function buildMoonstoneLamp(): ModelPart[] {
  const rng = createRng(85, "model-moonstone-lamp");
  const parts: BufferGeometry[] = [
    paint(lathe([[0.001, -0.04], [0.16, -0.04], [0.165, 0.03], [0.1, 0.07], [0.075, 0.12], [0.085, 0.19], [0.13, 0.215], [0.001, 0.23]], 10), "#a89ca4", { to: "#dcd1cd" }),
    moss(rng, [0.12, 0.01, 0.07], 0.65), moss(rng, [-0.1, 0.01, 0.09], 0.55),
  ];
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    parts.push(place(shining(paint(blade(0.125, 0.075, 0.35), "#b9b4ec", { to: "#f6f1ff", soft: true }), 0.25), [Math.sin(angle) * 0.07, 0.215, Math.cos(angle) * 0.07], [i % 2 ? -0.35 : -0.75, angle, 0]));
  }
  for (const [x, z, radius, height, pitch, roll] of [[0, 0, 0.058, 0.36, 0, 0.03], [0.05, 0.03, 0.04, 0.24, 0.2, -0.34], [-0.05, 0.02, 0.042, 0.27, 0.14, 0.32]] as const) {
    parts.push(shining(place(crystal(radius, height, "#a9b4e8", "#f3ecff"), [x, 0.21, z], [pitch, radius * 40, roll]), 0.5));
  }
  return crafted(parts);
}
