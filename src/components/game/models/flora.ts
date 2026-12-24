import { type BufferGeometry, CircleGeometry, LatheGeometry, OctahedronGeometry, SphereGeometry, Vector2 } from "three";
import { createRng } from "@/lib/random";
import type { ModelPart } from "./model";
import { blade, blob, limb, merge, paint, place, type Vec3 } from "./shapes";

const STEM = "#6f9a6c";
const lathe = (profile: readonly (readonly [number, number])[], sides: number) =>
  new LatheGeometry(profile.map(([x, y]) => new Vector2(x, y)), sides);
const ring = <T>(count: number, make: (angle: number, i: number) => T) =>
  Array.from({ length: count }, (_, i) => make((i / count) * Math.PI * 2, i));

/** Upright blades. Greyscale, because each tuft is tinted when it is placed. */
export function buildGrass(): ModelPart[] {
  const rng = createRng(21, "model-grass");
  const blades = ring(7, (angle) => {
    const height = rng.range(0.13, 0.27);
    const leaf = paint(blade(height, 0.034, rng.range(-0.5, -0.15)), "#ffffff", { soft: true });
    const [position, colors] = [leaf.getAttribute("position"), leaf.getAttribute("color")];
    for (let i = 0; i < position.count; i++) {
      const tone = 0.62 + (position.getZ(i) / height) * 0.5;
      colors.setXYZ(i, tone, tone, tone * 0.94);
    }
    const spread = rng.range(0.01, 0.07);
    const standing = place(leaf, [Math.sin(angle) * spread, 0, Math.cos(angle) * spread], [-rng.range(1.05, 1.4), angle, 0]);
    // Lit like the ground they stand on, which keeps the meadow soft.
    const normal = standing.getAttribute("normal");
    for (let i = 0; i < normal.count; i++) normal.setXYZ(i, 0, 1, 0);
    return standing;
  });
  return [{ geometry: merge(blades), material: "grass" }];
}

function stem(points: readonly Vec3[], thickness = 0.011) {
  return paint(limb(points, thickness, thickness * 0.7, 4, 4), "#5d8a62", { to: STEM, soft: true });
}
const leaf = (turn: number, length: number, lift = -0.7, width = 0.045) =>
  place(paint(blade(length, width, -0.25), STEM, { soft: true }), [0, 0.01, 0], [lift, turn, 0]);

export function buildDaisy(): ModelPart[] {
  const head = (at: Vec3, tilt: number, size: number) => [
    ...ring(9, (angle) => place(place(paint(blade(0.075, 0.042, 0.1), "#fff6e6", { soft: true }), [0, 0, 0.012], [0, 0, 0]), at, [tilt, angle, 0], size)),
    place(paint(new SphereGeometry(0.026, 7, 5), "#f0bd62", { to: "#f9da93", soft: true }), [at[0], at[1] + 0.008, at[2]], [0, 0, 0], [size, size * 0.65, size]),
  ];
  return [{
    geometry: merge([
      stem([[0, 0, 0], [0.015, 0.12, 0], [0, 0.25, 0.01]]), ...head([0, 0.25, 0.01], 0.12, 1),
      stem([[0.02, 0, 0], [0.07, 0.08, 0.03], [0.09, 0.16, 0.05]]), ...head([0.09, 0.16, 0.05], 0.2, 0.75),
      leaf(0.4, 0.12), leaf(2.6, 0.13), leaf(4.4, 0.11),
    ]),
    material: "grass",
  }];
}

export function buildTulip(): ModelPart[] {
  const cup = (at: Vec3, size: number, color: string, to: string) => [
    place(paint(lathe([[0.004, 0], [0.04, 0.018], [0.05, 0.055], [0.036, 0.1], [0.02, 0.112]], 7), color, { to, soft: true }), at, [0, 0, 0.08], size),
    ...ring(3, (angle) => place(paint(blade(0.125, 0.06, 0.16), color, { to, soft: true }), [at[0], at[1] + 0.005, at[2]], [-1.35, angle + 0.5, 0], size)),
  ];
  return [{
    geometry: merge([
      stem([[0, 0, 0], [-0.01, 0.14, 0], [0, 0.26, 0]], 0.013), ...cup([0, 0.26, 0], 1, "#dd9298", "#f9d2cd"),
      stem([[0.03, 0, 0.02], [0.08, 0.1, 0.05], [0.1, 0.19, 0.06]]), ...cup([0.1, 0.19, 0.06], 0.8, "#e8afaf", "#fce3d8"),
      leaf(0.2, 0.22, -1.15, 0.055), leaf(2.4, 0.2, -1.05, 0.055), leaf(4.3, 0.18, -1, 0.05),
    ]),
    material: "grass",
  }];
}

export function buildLavender(): ModelPart[] {
  const rng = createRng(22, "model-lavender");
  const parts: BufferGeometry[] = [];
  for (const [x, z, height] of [[0, 0, 0.36], [0.055, 0.03, 0.29], [-0.05, 0.035, 0.31], [0.01, -0.06, 0.27], [-0.03, -0.03, 0.33]] as const) {
    const lean = 1.7;
    parts.push(stem([[x * 0.3, 0, z * 0.3], [x, height * 0.5, z], [x * lean, height * 0.75, z * lean]], 0.008));
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const size = 0.027 * (1 - t * 0.55);
      parts.push(place(paint(new OctahedronGeometry(size, 0), "#9a86c9", { to: "#d8c6e9", tone: rng.range(0.92, 1.1) }), [
        x * (1.15 + t * 0.6), height * (0.55 + t * 0.48), z * (1.15 + t * 0.6),
      ], [0, rng.range(0, 3), 0], [1, 1.3, 1]));
    }
  }
  return [{ geometry: merge([...parts, leaf(1, 0.14), leaf(3, 0.13), leaf(5, 0.14)]), material: "grass" }];
}

export function buildBluebell(): ModelPart[] {
  const bell = (at: Vec3, size: number) =>
    place(paint(lathe([[0.036, -0.056], [0.026, -0.04], [0.022, -0.012], [0.004, 0.004]], 6), "#b7c8e6", { to: "#6f8cc0", soft: true }), at, [0.35, 0, 0], size);
  return [{
    geometry: merge([
      stem([[0, 0, 0], [0, 0.18, 0], [0.03, 0.29, 0.02], [0.11, 0.3, 0.05]]),
      bell([0.115, 0.295, 0.05], 1), bell([0.06, 0.3, 0.035], 1), bell([0.015, 0.25, 0.02], 0.9), bell([-0.01, 0.2, 0.015], 0.75),
      stem([[-0.02, 0, 0.01], [-0.04, 0.12, 0.03], [-0.11, 0.18, 0.05]]), bell([-0.115, 0.175, 0.05], 0.85), bell([-0.06, 0.165, 0.04], 0.75),
      leaf(0.8, 0.19, -0.9), leaf(2.9, 0.17, -0.8), leaf(4.9, 0.18, -0.9),
    ]),
    material: "grass",
  }];
}

export function buildFern(): ModelPart[] {
  const rng = createRng(23, "model-fern");
  const fronds = ring(8, (angle) => {
    const length = rng.range(0.3, 0.42);
    const pieces: BufferGeometry[] = [];
    for (let i = 1; i < 8; i++) {
      const t = i / 8;
      const at: Vec3 = [0, length * (0.85 * t - 0.62 * t * t), length * t];
      const size = 0.13 * Math.sin(Math.PI * (t * 0.8 + 0.18));
      for (const side of [-1, 1]) {
        pieces.push(place(paint(blade(size, 0.045, -0.2), "#73a37d", { tone: 0.85 + t * 0.4, soft: true }), at, [0.1, side * 1.15, 0]));
      }
    }
    return place(merge(pieces), [0, 0, 0], [0, angle + rng.range(-0.2, 0.2), 0]);
  });
  return [{ geometry: merge(fronds), material: "grass" }];
}

const MUSHROOMS = [[0, 0, 1], [0.13, 0.05, 0.62], [-0.08, 0.11, 0.45]] as const;

function mushrooms(cap: string, capTop: string, spots: string): BufferGeometry {
  return merge(MUSHROOMS.flatMap(([x, z, size], cluster) => {
    const at = (part: BufferGeometry) => place(part, [x, 0, z], [0.08 * cluster, cluster * 2, 0.06 * cluster], size);
    return [
      at(paint(limb([[0, -0.03, 0], [0.012, 0.08, 0], [0, 0.17, 0]], 0.036, 0.024, 4, 7), "#e6d3bd", { to: "#fbf1e2", soft: true })),
      at(paint(lathe([[0.02, 0.15], [0.1, 0.142], [0.118, 0.155], [0.105, 0.2], [0.066, 0.24], [0.001, 0.255]], 11), cap, { to: capTop, soft: true })),
      ...ring(5, (angle) => at(place(paint(new SphereGeometry(0.015, 5, 4), spots, { soft: true }), [Math.cos(angle) * 0.074, 0.226, Math.sin(angle) * 0.074]))),
      at(place(paint(new SphereGeometry(0.018, 5, 4), spots, { soft: true }), [0.01, 0.25, 0])),
    ];
  }));
}

export const buildToadstool = (): ModelPart[] => [{ geometry: mushrooms("#cf7f80", "#eaaaa2", "#fff4e4"), material: "solid" }];
export const buildGlowcap = (): ModelPart[] => [{ geometry: mushrooms("#8fa9d8", "#cdb9ec", "#f4ecff"), material: "spirit" }];

export function buildMossMound(): ModelPart[] {
  const rng = createRng(24, "model-moss-mound");
  const mound = (at: Vec3, size: number) => place(paint(blob(0.2, 2, rng, 0.08), "#5f8a62", { to: "#a5c587", soft: true }), at, [0, 0, 0], [size, size * 0.42, size]);
  return [{ geometry: merge([mound([0, 0, 0], 1), mound([0.17, -0.01, 0.07], 0.65), mound([-0.12, -0.01, 0.12], 0.55)]), material: "solid" }];
}

export function buildReeds(): ModelPart[] {
  const rng = createRng(25, "model-reeds");
  const blades = ring(9, (angle) => {
    const height = rng.range(0.4, 0.72);
    return place(paint(blade(height, 0.045, -rng.range(0.1, 0.3)), "#6d9870", { tone: rng.range(0.9, 1.2), soft: true }), [Math.sin(angle) * 0.06, -0.05, Math.cos(angle) * 0.06], [-rng.range(1.2, 1.45), angle, 0]);
  });
  const cattails = [[0.03, 0.02, 0.74], [-0.05, 0.03, 0.62]] as const;
  return [{
    geometry: merge([...blades, ...cattails.flatMap(([x, z, height]) => [
      stem([[x, -0.05, z], [x * 1.4, height * 0.5, z], [x * 1.8, height, z]], 0.009),
      paint(limb([[x * 1.7, height * 0.8, z], [x * 1.78, height * 0.88, z], [x * 1.8, height * 0.97, z]], 0.026, 0.024, 3, 6), "#a5785c", { to: "#c69a76", soft: true }),
    ])]),
    material: "grass",
  }];
}

export function buildLilyPad(): ModelPart[] {
  const pad = (radius: number) => {
    const disc = new CircleGeometry(radius, 16, 0.25, Math.PI * 2 - 0.5).rotateX(-Math.PI / 2);
    const position = disc.getAttribute("position");
    for (let i = 1; i < position.count; i++) position.setY(i, 0.012);
    return paint(disc, "#6c9f78", { to: "#9cc490", soft: true });
  };
  return [{ geometry: merge([pad(0.17), place(pad(0.1), [0.22, 0, 0.1], [0, 2, 0])]), material: "solid" }];
}

export function buildWaterLily(): ModelPart[] {
  const layer = (count: number, length: number, lift: number, color: string, offset: number) =>
    ring(count, (angle) => place(paint(blade(length, 0.055, 0.3), color, { soft: true }), [0, 0.02, 0], [-lift, angle + offset, 0]));
  return [{
    geometry: merge([
      ...layer(8, 0.115, 0.25, "#f2bfc4", 0), ...layer(7, 0.095, 0.7, "#fbdcdc", 0.3), ...layer(5, 0.07, 1.1, "#fff0ea", 0),
      place(paint(new SphereGeometry(0.02, 6, 5), "#f3c46d", { soft: true }), [0, 0.04, 0]),
    ]),
    material: "solid",
  }];
}

/** Hangs over the coast. Its origin is the rim, and it trails outwards along +z. */
export function buildVine(): ModelPart[] {
  const rng = createRng(26, "model-vine");
  const strands = [[-0.12, 0.75], [0.02, 1.15], [0.14, 0.6]] as const;
  return [{
    geometry: merge(strands.flatMap(([x, length]) => [
      paint(limb([[x, 0.05, -0.05], [x + 0.02, -length * 0.35, 0.08], [x - 0.03, -length * 0.7, 0.04], [x, -length, 0.06]], 0.013, 0.006, 7, 4), "#4f7a5a", { soft: true }),
      ...Array.from({ length: Math.round(length * 13) }, (_, i) => {
        const t = (i + 0.5) / Math.round(length * 13);
        return place(paint(blade(0.095 * (1.15 - t * 0.5), 0.07, -0.2), "#669168", { tone: rng.range(0.88, 1.2), soft: true }), [x, -t * length, 0.06], [0.7, (i % 2 ? 1 : -1) * rng.range(0.3, 1.2), 0]);
      }),
    ])),
    material: "canopy",
  }];
}
