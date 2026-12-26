import { BufferAttribute, type BufferGeometry, SphereGeometry } from "three";
import type { CreatureSpeciesId } from "@/game/creatures/species";
import { createRng } from "@/lib/random";
import { blade, blob, foliage, limb, merge, paint, place, type Vec3 } from "./shapes";

/**
 * One mesh per species. Each vertex says which part of the body it belongs to and where
 * that part turns; the creature material moves the parts. A model made elsewhere can take
 * the place of one of these if it carries the same `part` and `shine` attributes.
 * Creatures face +z and stand on y = 0.
 */
export const CREATURE_PARTS = { body: 0, eyes: 1, lids: 2, leftFoot: 3, rightFoot: 4, crest: 5, leftArm: 6, rightArm: 7 } as const;
type PartName = keyof typeof CREATURE_PARTS;

const ORIGIN: Vec3 = [0, 0, 0];

/** `shine` is how strongly a part gives off light when the creature glows. */
function part(name: PartName, pieces: BufferGeometry[], pivot: Vec3 = ORIGIN, shine = 0): BufferGeometry {
  const geometry = merge(pieces);
  const { count } = geometry.getAttribute("position");
  const parts = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) parts.set([...pivot, CREATURE_PARTS[name]], i * 4);
  geometry.setAttribute("part", new BufferAttribute(parts, 4));
  geometry.setAttribute("shine", new BufferAttribute(new Float32Array(count).fill(shine), 1));
  return geometry;
}

const oval = (at: Vec3, size: Vec3, color: string, to = color, turn: Vec3 = ORIGIN, sides = 12) =>
  place(paint(new SphereGeometry(1, sides, Math.round(sides * 0.7)), color, { to, soft: true }), at, turn, size);
const petal = (at: Vec3, turn: Vec3, length: number, width: number, color: string, to: string, curl = -0.25) => place(paint(blade(length, width, curl), color, { to, soft: true }), at, turn);

/** A ball drawn out into a soft point that leans over. */
function droplet(radius: number, height: number, lean: number, color: string, to: string): BufferGeometry {
  const shape = blob(radius, 4, createRng(71, "model-droplet"), 0);
  const position = shape.getAttribute("position");
  for (let i = 0; i < position.count; i++) {
    const up = position.getY(i) / radius;
    const t = Math.max(up, 0);
    const narrow = 1 - 0.78 * t ** 2.2;
    position.setXYZ(i, position.getX(i) * narrow + lean * t ** 4, up > 0 ? up * height : position.getY(i) * 0.86, position.getZ(i) * narrow - lean * 0.4 * t ** 4);
  }
  shape.computeVertexNormals();
  return paint(shape, color, { to, soft: true });
}

const INK = "#3b3542";
interface Face {
  /** Half the distance between the eyes, their height, and how far forward they sit. */
  eyes: Vec3;
  size: number;
  cheek: string;
  /** Cheeks sit below and outside the eyes. */
  cheeks: Vec3;
}

/** Round dark eyes with a spark in them, a curved line for when they are closed, and rosy cheeks. */
function face({ eyes: [x, y, z], size, cheek, cheeks: [cx, cy, cz] }: Face): BufferGeometry[] {
  return [-1, 1].flatMap((side) => [
    part("eyes", [
      oval([x * side, y, z], [size, size * 1.25, size * 0.6], INK, INK),
      oval([x * side + size * 0.3, y + size * 0.5, z + size * 0.5], [size * 0.36, size * 0.36, size * 0.2], "#ffffff", "#ffffff", ORIGIN, 8),
      oval([x * side - size * 0.3, y - size * 0.45, z + size * 0.5], [size * 0.18, size * 0.18, size * 0.12], "#e9e4f5", "#e9e4f5", ORIGIN, 6),
    ], [x * side, y, z]),
    part("lids", [paint(limb([[x * side - size * 1.1, y + size * 0.15, z + size * 0.25], [x * side, y - size * 0.5, z + size * 0.6], [x * side + size * 1.1, y + size * 0.15, z + size * 0.25]], size * 0.24, size * 0.24, 6, 5), INK, { soft: true })], [x * side, y, z]),
    part("body", [oval([cx * side, cy, cz], [0.026, 0.016, 0.011], cheek, cheek, [0, side * 0.5, 0], 8)]),
  ]);
}

function feet(x: number, z: number, size: Vec3, color: string, to: string): BufferGeometry[] {
  return [
    part("leftFoot", [oval([-x, size[1] * 0.8, z], size, color, to, ORIGIN, 9)], [-x, 0, z]),
    part("rightFoot", [oval([x, size[1] * 0.8, z], size, color, to, ORIGIN, 9)], [x, 0, z]),
  ];
}

function buildMossling(): BufferGeometry {
  const rng = createRng(72, "model-mossling");
  const top: Vec3 = [0.01, 0.42, 0];
  return merge([
    part("body", [
      foliage([{ at: [0, 0.175, -0.01], radius: 0.168 }, { at: [0, 0.31, -0.012], radius: 0.138 }], rng, { shadow: "#5b8a55", light: "#b5d88c", leaves: 250, leafSize: 0.047, lumpiness: 0.04, bare: (x, y, z) => z > 0.05 && Math.abs(x) < 0.125 && y > 0.17 && y < 0.35 }),
      oval([0, 0.262, 0.098], [0.116, 0.092, 0.088], "#ecdcb4", "#fbf2d6"),
      oval([0, 0.25, 0.186], [0.014, 0.01, 0.009], "#9c6d57", "#b98770", ORIGIN, 8),
      oval([0, 0.125, 0.085], [0.1, 0.08, 0.085], "#a9cc8a", "#cfe6a8"),
      // A toadstool has taken root on its back.
      paint(limb([[-0.09, 0.3, -0.1], [-0.115, 0.37, -0.125]], 0.017, 0.013, 3, 6), "#f3e4cc", { soft: true }),
      oval([-0.12, 0.385, -0.13], [0.052, 0.034, 0.052], "#c8685c", "#e58f7a", [0.25, 0, 0.3]),
      oval([-0.135, 0.415, -0.12], [0.011, 0.007, 0.011], "#fff3e4", "#fff3e4", ORIGIN, 6),
      oval([-0.1, 0.408, -0.108], [0.009, 0.006, 0.009], "#fff3e4", "#fff3e4", ORIGIN, 6),
    ]),
    ...face({ eyes: [0.052, 0.278, 0.176], size: 0.025, cheek: "#efa79a", cheeks: [0.085, 0.238, 0.155] }),
    ...feet(0.075, 0.045, [0.05, 0.036, 0.066], "#86654c", "#ab8767"),
    part("leftArm", [oval([-0.17, 0.165, 0.05], [0.032, 0.056, 0.036], "#6d9c5f", "#a5cb84", [0, 0, -0.45], 9)], [-0.145, 0.21, 0.04]),
    part("rightArm", [oval([0.17, 0.165, 0.05], [0.032, 0.056, 0.036], "#6d9c5f", "#a5cb84", [0, 0, 0.45], 9)], [0.145, 0.21, 0.04]),
    part("crest", [
      paint(limb([top, [0.018, 0.48, 0.005], [0.005, 0.525, 0]], 0.012, 0.009, 5, 6), "#7aa860", { to: "#a8cf7c", soft: true }),
      petal([0.005, 0.515, 0], [-0.5, 1.35, 0], 0.13, 0.085, "#7fb563", "#c4e491"),
      petal([0.005, 0.515, 0], [-0.7, -1.6, 0], 0.105, 0.07, "#7fb563", "#c4e491"),
    ], top),
  ]);
}

function buildLumi(): BufferGeometry {
  const crown: Vec3 = [0, 0.33, 0.01];
  const feeler = (side: number) => [
    paint(limb([[0.035 * side, 0.325, 0.02], [0.06 * side, 0.4, 0.035], [0.115 * side, 0.445, 0.05]], 0.008, 0.005, 7, 5), "#b9a5e6", { soft: true }),
  ];
  const wing = (side: number) => [
    petal([0.05 * side, 0.22, -0.085], [-0.75, side * 2.05, 0], 0.22, 0.13, "#b9d3f7", "#f1edff", 0.15),
    petal([0.05 * side, 0.18, -0.08], [0.15, side * 2.25, 0], 0.15, 0.095, "#cbb8f0", "#e9f0ff", 0.1),
  ];
  return merge([
    part("body", [
      place(droplet(0.125, 0.19, 0, "#b8a3e8", "#e9defd"), [0, 0.185, 0]),
      ...Array.from({ length: 8 }, (_, i) => petal([0, 0.135, 0], [0.95, (i / 8) * Math.PI * 2 + 0.2, 0], 0.165, 0.092, "#dfd2fa", i % 2 ? "#a9c3f0" : "#c7b2ef", 0.35)),
    ], ORIGIN, 0.42),
    part("body", [oval([0, 0.142, 0.075], [0.055, 0.048, 0.045], "#ffe09a", "#fff4cf")], ORIGIN, 1),
    ...face({ eyes: [0.044, 0.212, 0.108], size: 0.024, cheek: "#eaa8c8", cheeks: [0.074, 0.178, 0.098] }),
    part("crest", [...feeler(-1), ...feeler(1)], crown, 0.4),
    part("crest", [-1, 1].map((side) => oval([0.12 * side, 0.45, 0.052], [0.025, 0.025, 0.025], "#ffd982", "#fff3c4", ORIGIN, 10)), crown, 1.25),
    part("leftArm", wing(-1), [-0.05, 0.2, -0.085], 0.55),
    part("rightArm", wing(1), [0.05, 0.2, -0.085], 0.55),
  ]);
}

function buildPuffkin(): BufferGeometry {
  const rng = createRng(73, "model-puffkin");
  const ear = (side: number) => [
    oval([0.1 * side, 0.425, -0.005], [0.043, 0.1, 0.03], "#f0c4b4", "#fff0e2", [0, 0, -0.32 * side]),
    oval([0.102 * side, 0.42, 0.017], [0.024, 0.07, 0.017], "#eda0a0", "#f6c2ba", [0, 0, -0.32 * side], 9),
  ];
  return merge([
    part("body", [
      foliage([{ at: [0, 0.205, 0], radius: 0.19, flat: 0.95 }, { at: [0, 0.27, 0.02], radius: 0.145 }], rng, { shadow: "#f0cbbb", light: "#fff8ee", leaves: 460, leafSize: 0.037, lumpiness: 0.02, bare: (x, y, z) => z > 0.07 && Math.abs(x) < 0.125 && y > 0.155 && y < 0.345 }),
      oval([0, 0.25, 0.11], [0.125, 0.095, 0.09], "#ffeedd", "#fffaf2", ORIGIN, 14),
      oval([0, 0.243, 0.2], [0.015, 0.011, 0.01], "#d97f7d", "#eda09a", ORIGIN, 8),
    ]),
    ...face({ eyes: [0.062, 0.268, 0.184], size: 0.027, cheek: "#f4a3a0", cheeks: [0.094, 0.222, 0.162] }),
    ...feet(0.08, 0.075, [0.05, 0.032, 0.075], "#eebfae", "#fff0e2"),
    part("leftArm", ear(-1), [-0.08, 0.34, 0]),
    part("rightArm", ear(1), [0.08, 0.34, 0]),
    part("crest", [foliage([{ at: [0, 0.17, -0.205], radius: 0.07, flat: 1 }], rng, { shadow: "#f3cfc0", light: "#ffffff", leaves: 46, leafSize: 0.042 })], [0, 0.17, -0.16]),
  ]);
}

function buildDewdrop(): BufferGeometry {
  const flower: Vec3 = [-0.1, 0.325, 0.088];
  return merge([
    part("body", [
      place(droplet(0.185, 0.3, 0.07, "#5fabcb", "#d3f1ee"), [0, 0.165, 0]),
      oval([0, 0.105, 0.075], [0.12, 0.08, 0.115], "#a5dbe2", "#e3f8f2"),
    ], ORIGIN, 0.08),
    // The light on a wet surface.
    part("body", [
      oval([0.092, 0.305, 0.098], [0.017, 0.036, 0.01], "#ffffff", "#ffffff", [-0.3, 0.75, -0.25], 9),
      oval([0.128, 0.245, 0.1], [0.009, 0.013, 0.007], "#ffffff", "#ffffff", [-0.1, 0.8, 0], 7),
      oval([-0.135, 0.12, 0.105], [0.026, 0.009, 0.007], "#e6fbff", "#e6fbff", [0.3, -0.8, 0.5], 7),
    ], ORIGIN, 0.45),
    ...face({ eyes: [0.062, 0.212, 0.163], size: 0.026, cheek: "#f0a9b9", cheeks: [0.104, 0.172, 0.146] }),
    part("body", [paint(limb([[-0.018, 0.178, 0.181], [0, 0.17, 0.186], [0.018, 0.178, 0.181]], 0.0045, 0.0045, 5, 5), "#4b6f8a", { soft: true })]),
    ...feet(0.075, 0.07, [0.045, 0.026, 0.055], "#5aa3c4", "#8fcbdc"),
    part("leftArm", [oval([-0.185, 0.13, 0.05], [0.028, 0.05, 0.034], "#5faccb", "#a9dde4", [0, 0, -0.6], 9)], [-0.16, 0.165, 0.045]),
    part("rightArm", [oval([0.185, 0.13, 0.05], [0.028, 0.05, 0.034], "#5faccb", "#a9dde4", [0, 0, 0.6], 9)], [0.16, 0.165, 0.045]),
    // A water lily worn as a hat.
    part("crest", [
      place(merge([
        ...[0.5, 2.6, 4.6].map((turn) => petal([0, 0, 0], [0.1, turn, 0], 0.095, 0.075, "#5f9a72", "#9ccb8c", 0.05)),
        ...Array.from({ length: 7 }, (_, i) => petal([0, 0.006, 0], [-0.55, (i / 7) * Math.PI * 2, 0], 0.07, 0.046, "#f2a9bd", "#ffeaf0", 0.3)),
        oval([0, 0.02, 0], [0.018, 0.014, 0.018], "#f5cf6d", "#fff0b0", ORIGIN, 7),
      ]), flower, [0.5, 0, 0.55]),
    ], flower),
  ]);
}

function buildNimbling(): BufferGeometry {
  const rng = createRng(75, "model-nimbling");
  const wool = { shadow: "#cfc9ea", light: "#ffffff", leafSize: 0.021, lumpiness: 0.05 };
  const puffs: { at: Vec3; radius: number }[] = [
    { at: [0, 0.2, -0.05], radius: 0.15 }, { at: [0.09, 0.22, 0.02], radius: 0.1 }, { at: [-0.09, 0.22, 0.02], radius: 0.1 },
    { at: [0.07, 0.24, -0.12], radius: 0.095 }, { at: [-0.07, 0.24, -0.12], radius: 0.095 }, { at: [0, 0.29, -0.05], radius: 0.105 }, { at: [0, 0.17, -0.18], radius: 0.075 },
  ];
  const ear = (side: number) => [
    oval([0.155 * side, 0.3, 0.075], [0.058, 0.021, 0.032], "#a99ccd", "#d3c8ea", [0.15, 0, -0.42 * side], 10),
    oval([0.158 * side, 0.303, 0.086], [0.04, 0.012, 0.024], "#e7b9cb", "#f3d2da", [0.15, 0, -0.42 * side], 8),
  ];
  return merge([
    part("body", [
      foliage(puffs, rng, { ...wool, leaves: 520, bare: (x, y, z) => z > 0.07 && Math.abs(x) < 0.1 && y > 0.16 }),
      // A smooth dusk-coloured face looks out of the wool.
      oval([0, 0.275, 0.105], [0.094, 0.088, 0.085], "#b3a6d6", "#ddd2f0", ORIGIN, 16),
      oval([0, 0.245, 0.165], [0.05, 0.037, 0.04], "#cbbfe6", "#efe7f8", ORIGIN, 12),
      oval([0, 0.262, 0.202], [0.013, 0.009, 0.008], "#75668f", "#8d7ea8", ORIGIN, 8),
    ], ORIGIN, 0.1),
    ...face({ eyes: [0.05, 0.293, 0.174], size: 0.023, cheek: "#eda9c0", cheeks: [0.073, 0.253, 0.16] }),
    ...feet(0.066, 0.055, [0.032, 0.042, 0.038], "#8f82b4", "#b3a6d6"),
    ...feet(0.066, -0.12, [0.032, 0.042, 0.038], "#8f82b4", "#b3a6d6"),
    part("leftArm", ear(-1), [-0.095, 0.32, 0.075]),
    part("rightArm", ear(1), [0.095, 0.32, 0.075]),
    // One curl that has nearly come loose, like the top of a cloud.
    part("crest", [foliage([{ at: [0, 0.375, 0.05], radius: 0.066 }, { at: [0.03, 0.425, 0.045], radius: 0.043 }, { at: [0.012, 0.462, 0.05], radius: 0.025 }], rng, { ...wool, leaves: 80 })], [0, 0.35, 0.05], 0.18),
  ]);
}

export const CREATURE_BUILDERS: Record<CreatureSpeciesId, () => BufferGeometry> = {
  mossling: buildMossling,
  lumi: buildLumi,
  puffkin: buildPuffkin,
  dewdrop: buildDewdrop,
  nimbling: buildNimbling,
};

/** Colours multiplied over a model, so that no two creatures of a species look quite alike. */
export const COATS: Record<CreatureSpeciesId, readonly string[]> = {
  mossling: ["#ffffff", "#f3f6d8", "#d9f0e6"],
  lumi: ["#ffffff", "#e6f1ff", "#ffeef6"],
  puffkin: ["#ffffff", "#ffe6ee", "#ebe4ff"],
  dewdrop: ["#ffffff", "#e2ecff"],
  nimbling: ["#ffffff", "#ffeaf0", "#e6f0ff"],
};
