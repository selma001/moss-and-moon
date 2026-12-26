import { BufferAttribute, type BufferGeometry, SphereGeometry } from "three";
import type { SpeciesId } from "@/game/plants/species";
import { createRng } from "@/lib/random";
import { blade, blob, foliage, limb, merge, paint, place, type Vec3 } from "./shapes";

/**
 * One mesh per species holds every stage of growth. Each vertex says which part of the
 * plant it belongs to and where that part is attached; the growing material scales each
 * part of each plant on its own. So a species costs one draw call, whatever its plants are doing.
 */
export const PLANT_PARTS = { soil: 0, seedling: 1, foliage: 2, bud: 3, bloom: 4 } as const;
type PartName = keyof typeof PLANT_PARTS;

const ORIGIN: Vec3 = [0, 0, 0];

/** `shine` is how much a part glows after dark. */
function part(name: PartName, pieces: BufferGeometry[], pivot: Vec3 = ORIGIN, shine = 0): BufferGeometry {
  const geometry = merge(pieces);
  const { count } = geometry.getAttribute("position");
  const [parts, shines] = [new Float32Array(count * 4), new Float32Array(count).fill(shine)];
  for (let i = 0; i < count; i++) parts.set([...pivot, PLANT_PARTS[name]], i * 4);
  geometry.setAttribute("part", new BufferAttribute(parts, 4));
  geometry.setAttribute("shine", new BufferAttribute(shines, 1));
  return geometry;
}

const ring = <T>(count: number, make: (angle: number, i: number) => T) => Array.from({ length: count }, (_, i) => make((i / count) * Math.PI * 2, i));
const ball = (radius: number, color: string, to: string, at: Vec3, scale: Vec3 | number = 1, sides = 8) => place(paint(new SphereGeometry(radius, sides, sides - 2), color, { to, soft: true }), at, ORIGIN, scale);
const leaf = (at: Vec3, turn: number, length: number, width: number, lift: number, color: string, to: string, curl = -0.3) =>
  place(paint(blade(length, width, curl), color, { to, soft: true }), at, [lift, turn, 0]);

/** A small mound of soil with the seed on top, and the first two leaves. The same for every species but in colour. */
function beginnings(seed: string, green: string, light: string, shine = 0): BufferGeometry[] {
  const rng = createRng(61, "model-mound");
  return [
    part("soil", [
      place(paint(blob(0.125, 2, rng, 0.08), "#8f7a5c", { to: "#bb9a78", soft: true }), [0, 0.002, 0], ORIGIN, [1, 0.32, 1]),
      ball(0.02, seed, seed, [0.03, 0.036, 0.05], [1, 0.8, 1.3]),
    ]),
    part("seedling", [
      paint(limb([[0, 0, 0], [0.01, 0.1, 0], [0, 0.19, 0]], 0.016, 0.012, 4, 5), green, { to: light, soft: true }),
      leaf([0, 0.18, 0], 0.5, 0.19, 0.14, -0.45, green, light),
      leaf([0, 0.18, 0], 0.5 + Math.PI, 0.19, 0.14, -0.45, green, light),
      leaf([0, 0.185, 0], 2, 0.09, 0.06, -0.95, light, light),
    ], ORIGIN, shine),
  ];
}

function buildMoonbell(): BufferGeometry {
  const [green, light] = ["#4c8580", "#a5d0c4"];
  const bells = [[0.13, 0.55, 0.05, 1], [-0.1, 0.49, 0.06, 0.85], [0.02, 0.4, 0.13, 0.75]] as const;
  const tip: Vec3 = [0.02, 0.6, 0.03];
  return merge([
    ...beginnings("#e6dcf4", green, light, 0.35),
    part("foliage", [
      paint(limb([[0, 0, 0], [0.03, 0.2, 0], [-0.015, 0.42, 0.01], tip], 0.018, 0.009, 8, 6), green, { to: light, soft: true }),
      ...bells.map(([x, y, z]) => paint(limb([[0, y - 0.05, 0.01], [x * 0.6, y + 0.045, z * 0.6], [x, y + 0.015, z]], 0.008, 0.005, 5, 4), green, { to: light, soft: true })),
      leaf([0.01, 0.1, 0], 0.5, 0.31, 0.14, -0.6, green, light),
      leaf([0.01, 0.15, 0], 3.5, 0.3, 0.14, -0.6, green, light),
      leaf([0, 0.06, 0], 2.1, 0.28, 0.13, -0.5, green, light),
      leaf([0, 0.08, 0], 5.2, 0.27, 0.13, -0.55, green, light),
      leaf([0, 0.29, 0], 1.6, 0.18, 0.08, -0.7, green, light),
    ], ORIGIN, 0.12),
    part("bud", [ball(0.05, "#d99cb0", "#f1c6cc", [tip[0], tip[1] + 0.03, tip[2]], [0.85, 1.25, 0.85])], tip, 0.8),
    ...bells.map(([x, y, z, size]) => {
      const at: Vec3 = [x, y + 0.02, z];
      return part("bloom", [
        ...ring(6, (angle) => place(paint(blade(0.13 * size, 0.085 * size, 0.28), "#f3e7ff", { to: "#a795dc", soft: true }), at, [1.12, angle, 0])),
        ball(0.02 * size, "#fff3cf", "#fff8e6", [x, y - 0.075 * size, z]),
      ], at, 1);
    }),
    part("bloom", [...ring(5, (angle) => place(paint(blade(0.09, 0.06, 0.2), "#cdb9ec", { to: "#f6ecff", soft: true }), tip, [-0.75, angle, 0]))], tip, 1),
  ]);
}

function buildSunflower(): BufferGeometry {
  const [green, light] = ["#3f7a4c", "#86b768"];
  const top: Vec3 = [0.02, 0.86, 0.05];
  /** The head looks forwards and a little up. */
  const face: Vec3 = [1.15, 0, 0];
  return merge([
    ...beginnings("#e2d3b4", green, light),
    part("foliage", [
      paint(limb([[0, 0, 0], [0.025, 0.3, 0], [-0.015, 0.62, 0], top], 0.024, 0.016, 8, 6), green, { to: light, soft: true }),
      ...[[0.14, 0.2, 0.34], [0.2, 3.5, 0.33], [0.3, 1.9, 0.33], [0.38, 5.1, 0.31], [0.48, 0.7, 0.28], [0.56, 3.9, 0.25], [0.66, 2.3, 0.2]].map(([y, turn, length]) => leaf([0, y!, 0], turn!, length!, length! * 0.66, -0.4, green, light, -0.45)),
    ]),
    part("bud", [
      ball(0.085, "#5f9152", "#e3c36c", top, [1, 0.85, 1]),
      ...ring(6, (angle) => leaf(top, angle, 0.09, 0.05, -1.05, green, light, 0.4)),
    ], top),
    part("bloom", [
      ...ring(15, (angle) => place(place(paint(blade(0.165, 0.075, 0.12), "#e9a94c", { soft: true }), [0, 0, 0.055], [0, angle, 0]), top, face)),
      ...ring(13, (angle) => place(place(paint(blade(0.13, 0.065, 0.3), "#f7cf72", { soft: true }), [0, 0.012, 0.05], [0, angle + 0.2, 0]), top, face)),
      place(place(paint(new SphereGeometry(0.078, 12, 7), "#8a5f4a", { to: "#b98458", soft: true }), ORIGIN, ORIGIN, [1, 0.42, 1]), top, face),
    ], top),
  ]);
}

function buildFoxglove(): BufferGeometry {
  const rng = createRng(62, "model-foxglove");
  const [green, light] = ["#3f7758", "#86b587"];
  const height = 0.72;
  const spots = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12;
    const angle = i * 2.4;
    const out = 0.045 * (1 - t * 0.6);
    return { at: [Math.sin(angle) * out, height * (0.4 + t * 0.56), Math.cos(angle) * out] as Vec3, angle, size: 1 - t * 0.6, tone: rng.range(0.94, 1.08) };
  });
  return merge([
    ...beginnings("#d0ab86", green, light),
    part("foliage", [
      paint(limb([[0, 0, 0], [0.012, height * 0.5, 0], [0, height, 0.01]], 0.017, 0.007, 7, 5), green, { to: light, soft: true }),
      ...ring(9, (angle, i) => leaf([0, 0.03, 0], angle, 0.31 - (i % 3) * 0.04, 0.14, -0.45 - (i % 3) * 0.3, green, light)),
      leaf([0, 0.16, 0], 1, 0.2, 0.09, -0.65, green, light),
      leaf([0, 0.2, 0], 3.1, 0.18, 0.08, -0.7, green, light),
      leaf([0, 0.25, 0], 5.2, 0.15, 0.07, -0.8, green, light),
    ]),
    ...spots.map(({ at, size }) => part("bud", [ball(0.02 * size + 0.006, "#9fbb84", "#e09ab4", at, [1, 1.3, 1])], at)),
    ...spots.map(({ at, angle, size, tone }) =>
      part("bloom", ring(5, (turn) => place(place(paint(blade(0.105 * size, 0.062 * size, 0.42), "#c97fa3", { to: "#f4cbd9", soft: true, tone }), ORIGIN, [0.38, turn, 0]), at, [1.2, angle, 0])), at),
    ),
  ]);
}

function buildPoppy(): BufferGeometry {
  // Bluer and deeper than the grass, or the leaves would vanish in it.
  const [green, light] = ["#3f7a66", "#7fb596"];
  const stems = [[0.02, 0.36, 0.02, 1], [0.12, 0.27, 0.05, 0.85], [-0.09, 0.3, 0.06, 0.8]] as const;
  return merge([
    ...beginnings("#cdb7b0", green, light),
    part("foliage", [
      ...stems.map(([x, y, z]) => paint(limb([[x * 0.2, 0, z * 0.2], [x * 0.9, y * 0.55, z], [x, y, z]], 0.012, 0.009, 5, 4), green, { to: light, soft: true })),
      ...ring(15, (angle, i) => leaf([0, 0.03, 0], angle, 0.25 - (i % 3) * 0.03, 0.075, -0.5 - (i % 3) * 0.3, green, light)),
    ]),
    ...stems.map(([x, y, z, size]) => part("bud", [ball(0.042 * size, "#5f9474", "#e59a86", [x, y, z], [0.8, 1.25, 0.8])], [x, y, z])),
    ...stems.map(([x, y, z, size]) => {
      const at: Vec3 = [x, y, z];
      return part("bloom", [
        ...ring(4, (angle, i) => place(paint(blade(0.115 * size, 0.135 * size, 0.55), "#dd7468", { to: "#f6b39c", soft: true }), at, [-0.42 - (i % 2) * 0.14, angle, 0])),
        ball(0.022 * size, "#5b4a58", "#8b7386", [x, y + 0.016, z], [1, 0.8, 1]),
      ], at);
    }),
  ]);
}

function buildHydrangea(): BufferGeometry {
  const rng = createRng(63, "model-hydrangea");
  const heads = [[0.02, 0.37, 0.05, 1], [0.21, 0.27, 0.12, 0.9], [-0.2, 0.28, 0.1, 0.92], [0.05, 0.22, 0.27, 0.8], [-0.08, 0.31, -0.17, 0.85], [0.19, 0.28, -0.13, 0.75]] as const;
  const petals = ["#92a9dc", "#a9a5df", "#bda6da", "#9fb6e2", "#c9add9", "#a4b0e0"] as const;
  return merge([
    ...beginnings("#d8c19c", "#4f7f5c", "#8db889"),
    part("foliage", [foliage(
      [{ at: [0, 0.17, 0], radius: 0.2 }, { at: [0.15, 0.12, 0.07], radius: 0.14 }, { at: [-0.15, 0.13, 0.05], radius: 0.145 }, { at: [0.02, 0.1, 0.17], radius: 0.12 }],
      rng, { shadow: "#4a7857", light: "#93bd86", leaves: 95, leafSize: 0.1 },
    )]),
    ...heads.map(([x, y, z, size]) => part("bud", [ball(0.036 * size, "#9dbd84", "#cfdcae", [x, y, z], [1, 0.8, 1])], [x, y, z])),
    ...heads.map(([x, y, z, size], i) => {
      const at: Vec3 = [x, y, z];
      const color = petals[i]!;
      return part("bloom", [
        place(paint(blob(0.082 * size, 1, rng, 0.05), color, { to: "#c3c9ec", soft: true }), at, ORIGIN, [1, 0.85, 1]),
        ...Array.from({ length: 16 }, () => {
          const [up, angle] = [rng.range(-0.35, 1), rng.range(0, Math.PI * 2)];
          const flat = Math.sqrt(1 - up * up);
          const floret = 0.088 * size;
          return ball(0.021 * size, color, "#cdd3f0", [x + Math.cos(angle) * flat * floret, y + up * floret * 0.85, z + Math.sin(angle) * flat * floret], [1, 0.7, 1], 5);
        }),
      ], at);
    }),
  ]);
}

function buildStarflower(): BufferGeometry {
  const [green, light] = ["#5f8d8b", "#c4dcd4"];
  const stars = [[0.03, 0.47, 0.03, 1], [-0.12, 0.36, 0.07, 0.8], [0.13, 0.31, -0.03, 0.72]] as const;
  return merge([
    ...beginnings("#f3e6c0", green, light, 0.3),
    part("foliage", [
      ...stars.map(([x, y, z]) => paint(limb([[0, 0, 0], [x * 0.3, y * 0.5, z * 0.3], [x, y, z]], 0.012, 0.007, 6, 5), green, { to: light, soft: true })),
      ...ring(9, (angle, i) => leaf([0, 0.03, 0], angle, 0.25 + (i % 3) * 0.04, 0.055, -0.55 - (i % 2) * 0.35, green, light)),
    ], ORIGIN, 0.1),
    ...stars.map(([x, y, z, size]) => part("bud", [place(paint(blob(0.036 * size, 1, createRng(64, "model-star-bud"), 0), "#b7b3e4", { to: "#efeafc", soft: true }), [x, y + 0.02, z], ORIGIN, [0.8, 1.5, 0.8])], [x, y, z], 0.5)),
    ...stars.map(([x, y, z, size]) => {
      const at: Vec3 = [x, y + 0.01, z];
      return part("bloom", [
        ...ring(5, (angle) => place(paint(blade(0.15 * size, 0.09 * size, 0.12), "#c6c3f2", { to: "#fbf8ff", soft: true }), at, [-0.28, angle, 0])),
        ...ring(5, (angle) => place(paint(blade(0.08 * size, 0.045 * size, 0.3), "#fbe7ae", { to: "#fff9e2", soft: true }), at, [-0.55, angle + 0.63, 0])),
        ball(0.026 * size, "#ffd98a", "#fff0c0", [x, y + 0.025, z]),
      ], at, 1);
    }),
  ]);
}

function buildCloudberry(): BufferGeometry {
  const rng = createRng(65, "model-cloudberry");
  const [green, light] = ["#5d8a62", "#a9c98f"];
  const berries = [[0.1, 0.225, 0.11, 1], [-0.13, 0.21, 0.08, 0.95], [0.02, 0.25, -0.1, 0.9], [0.2, 0.17, -0.05, 0.85]] as const;
  const blossoms = [[-0.03, 0.25, 0.15, 1], [-0.19, 0.18, -0.09, 0.9], [0.17, 0.2, 0.19, 0.8]] as const;
  const stalk = ([x, y, z]: readonly [number, number, number, number]) => paint(limb([[x * 0.5, 0.08, z * 0.5], [x * 0.9, y * 0.75, z * 0.9], [x, y, z]], 0.008, 0.006, 4, 4), green, { to: light, soft: true });
  return merge([
    ...beginnings("#e9b878", green, light),
    part("foliage", [
      foliage([{ at: [0, 0.07, 0], radius: 0.13, flat: 0.75 }, { at: [0.12, 0.06, 0.05], radius: 0.1, flat: 0.75 }, { at: [-0.12, 0.06, 0.03], radius: 0.1, flat: 0.75 }], rng, { shadow: green, light, leaves: 60, leafSize: 0.095 }),
      ...[...berries, ...blossoms].map(stalk),
    ]),
    ...berries.map(([x, y, z, size]) => part("bud", [ball(0.026 * size, "#a5bf80", "#d9e2b0", [x, y, z])], [x, y, z])),
    // Berries made of small round beads.
    ...berries.map(([x, y, z, size]) => part("bloom", [
      ball(0.034 * size, "#eba65c", "#f8cf8c", [x, y + 0.012, z]),
      ...Array.from({ length: 13 }, (_, i) => {
        const up = 1 - (i / 12) * 1.5;
        const flat = Math.sqrt(Math.max(1 - up * up, 0));
        return ball(0.0165 * size, "#efb067", "#ffe3ab", [x + Math.cos(i * 2.4) * flat * 0.031 * size, y + 0.012 + up * 0.031 * size, z + Math.sin(i * 2.4) * flat * 0.031 * size], 1, 5);
      }),
    ], [x, y, z], 0.06)),
    ...blossoms.map(([x, y, z, size]) => part("bloom", [
      ...ring(5, (angle) => place(paint(blade(0.07 * size, 0.068 * size, 0.25), "#f4efe2", { to: "#ffffff", soft: true }), [x, y, z], [-0.4, angle, 0])),
      ball(0.015 * size, "#eec56c", "#fbe3a0", [x, y + 0.012, z]),
    ], [x, y, z], 0.1)),
  ]);
}

export const PLANT_BUILDERS: Record<SpeciesId, () => BufferGeometry> = {
  moonbell: buildMoonbell,
  sunflower: buildSunflower,
  foxglove: buildFoxglove,
  poppy: buildPoppy,
  hydrangea: buildHydrangea,
  starflower: buildStarflower,
  cloudberry: buildCloudberry,
};
