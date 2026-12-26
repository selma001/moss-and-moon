import { BoxGeometry, BufferAttribute, type BufferGeometry, CircleGeometry, CylinderGeometry, LatheGeometry, SphereGeometry, TorusGeometry, Vector2 } from "three";
import { createRng } from "@/lib/random";
import { buildBluebell, buildDaisy, buildGlowcap, buildLavender, buildToadstool, buildTulip } from "./flora";
import type { ModelPart } from "./model";
import { beam, mossyStone } from "./props";
import { blade, blob, limb, merge, paint, place, type Vec3 } from "./shapes";

/*
 * What the player makes. The front is +z, and the size on the ground matches the footprint in
 * game/placement/decorations.ts. Each is one mesh with one material, so a kind costs one draw call.
 */

const WOOD = "#b98f6d";
const DARK_WOOD = "#8b654f";
const PALE_WOOD = "#d9b48f";
const STONE = "#a89ca4";
const PALE_STONE = "#dcd1cd";

/** Marks a part that shines after dark, by the given amount. */
export function shining(part: BufferGeometry, amount: number): BufferGeometry {
  return part.setAttribute("shine", new BufferAttribute(new Float32Array(part.getAttribute("position").count).fill(amount), 1));
}
export const crafted = (parts: BufferGeometry[]): ModelPart[] => [{ geometry: merge(parts.map((part) => (part.hasAttribute("shine") ? part : shining(part, 0)))), material: "crafted" }];

export const lathe = (profile: readonly (readonly [number, number])[], sides: number) => new LatheGeometry(profile.map(([x, y]) => new Vector2(x, y)), sides);
const grown = (build: () => ModelPart[], at: Vec3, size: number, turn = 0, lean = 0) => place(build()[0]!.geometry, at, [lean, turn, 0], size);
const soil = (at: Vec3, scale: Vec3) => place(paint(blob(0.1, 1, createRng(60, "model-soil"), 0.08), "#7d5c4d", { to: "#9a7460", soft: true }), at, [0, 0, 0], scale);
export const moss = (rng: ReturnType<typeof createRng>, at: Vec3, size: number, flat = 0.4) => place(paint(blob(0.1, 1, rng, 0.1), "#6d9a67", { to: "#a9c996", soft: true }), at, [0, rng.range(0, 6), 0], [size, size * flat, size]);

export function buildWoodenPlanter(): ModelPart[] {
  const rng = createRng(61, "model-wooden-planter");
  const board = (size: Vec3, at: Vec3) => place(paint(beam(size), WOOD, { tone: rng.range(0.92, 1.1) }), at, [0, rng.range(-0.015, 0.015), 0]);
  const parts: BufferGeometry[] = [soil([0, 0.17, 0], [3.4, 0.45, 1.25])];
  for (const y of [0.055, 0.155]) {
    for (const z of [-0.15, 0.15]) parts.push(board([0.74, 0.09, 0.035], [0, y, z]));
    for (const x of [-0.355, 0.355]) parts.push(board([0.035, 0.09, 0.28], [x, y, 0]));
  }
  for (const x of [-0.355, 0.355]) for (const z of [-0.15, 0.15]) parts.push(place(paint(beam([0.055, 0.27, 0.055]), DARK_WOOD), [x, 0.09, z]));
  for (const [x, z, size, turn] of [[-0.25, 0.03, 0.85, 0], [-0.09, -0.04, 1, 1.4], [0.08, 0.05, 0.8, 2.6], [0.22, -0.03, 0.95, 4]] as const) parts.push(grown(buildDaisy, [x, 0.18, z], size, turn));
  return crafted(parts);
}

export function buildFlowerPot(): ModelPart[] {
  const parts = [
    paint(lathe([[0.001, -0.03], [0.1, -0.03], [0.16, 0.06], [0.178, 0.14], [0.155, 0.205], [0.176, 0.225], [0.172, 0.245], [0.14, 0.24], [0.135, 0.2]], 14), "#a8909a", { to: "#dcc7c4", soft: true }),
    place(paint(new TorusGeometry(0.174, 0.009, 5, 18), "#8f7985", { soft: true }), [0, 0.13, 0], [Math.PI / 2, 0, 0]),
    soil([0, 0.205, 0], [1.4, 0.28, 1.4]),
    grown(buildTulip, [-0.03, 0.2, 0.03], 1.05, 0.3),
    grown(buildTulip, [0.03, 0.2, -0.05], 0.85, 3.4),
  ];
  return crafted(parts);
}

export function buildWildflowerBasket(): ModelPart[] {
  const rng = createRng(62, "model-basket");
  const parts: BufferGeometry[] = [
    paint(lathe([[0.001, -0.02], [0.13, -0.02], [0.17, 0.07], [0.19, 0.17], [0.16, 0.17], [0.15, 0.12]], 14), "#a97f5f", { to: "#cfa682", soft: true }),
    soil([0, 0.13, 0], [1.6, 0.3, 1.6]),
  ];
  // Woven rows: each strand bulges where the one below it dips.
  for (let row = 0; row < 5; row++) {
    const y = 0.015 + row * 0.035;
    const radius = 0.142 + row * 0.0125;
    for (let i = 0; i < 12; i++) {
      const angle = ((i + (row % 2) / 2) / 12) * Math.PI * 2;
      parts.push(place(paint(beam([0.07, 0.026, 0.022]), "#c69c76", { tone: rng.range(0.88, 1.12) }), [Math.sin(angle) * radius, y, Math.cos(angle) * radius], [0, angle, 0]));
    }
  }
  parts.push(place(paint(new TorusGeometry(0.196, 0.014, 5, 20), DARK_WOOD, { soft: true }), [0, 0.172, 0], [Math.PI / 2, 0, 0]));
  parts.push(paint(limb([[-0.19, 0.16, 0], [-0.17, 0.36, 0], [0, 0.47, 0], [0.17, 0.36, 0], [0.19, 0.16, 0]], 0.014, 0.014, 12, 5), "#b98f6d", { soft: true }));
  parts.push(
    grown(buildDaisy, [-0.09, 0.13, 0.08], 0.8, 0.6), grown(buildDaisy, [0.05, 0.13, 0.1], 0.72, 2.2), grown(buildTulip, [0.02, 0.12, -0.02], 0.85, 1),
    grown(buildLavender, [0.1, 0.12, -0.02], 0.75, 0), grown(buildBluebell, [-0.06, 0.12, -0.07], 0.8, 2.6),
  );
  return crafted(parts);
}

export function buildStoneBirdbath(): ModelPart[] {
  const rng = createRng(63, "model-birdbath");
  const water = paint(new CircleGeometry(0.205, 18).rotateX(-Math.PI / 2), "#a5d0d3", { soft: true });
  return crafted([
    paint(lathe([[0.001, -0.05], [0.17, -0.05], [0.175, 0.035], [0.12, 0.07], [0.07, 0.13], [0.062, 0.3], [0.085, 0.4], [0.001, 0.41]], 10), STONE, { to: PALE_STONE }),
    paint(lathe([[0.07, 0.38], [0.2, 0.43], [0.26, 0.5], [0.265, 0.525], [0.235, 0.525], [0.2, 0.49], [0.001, 0.47]], 14), STONE, { to: "#e6ddd8" }),
    place(water, [0, 0.505, 0]),
    // Two rings on the water.
    place(paint(new TorusGeometry(0.075, 0.003, 4, 18), "#e4f4f2", { soft: true }), [0.05, 0.507, 0.03], [Math.PI / 2, 0, 0]),
    place(paint(new TorusGeometry(0.035, 0.003, 4, 14), "#e4f4f2", { soft: true }), [0.05, 0.507, 0.03], [Math.PI / 2, 0, 0]),
    moss(rng, [0.13, 0.02, 0.09], 0.9), moss(rng, [-0.12, 0.02, 0.1], 0.7), moss(rng, [-0.05, 0.02, -0.15], 0.8), moss(rng, [0.21, 0.512, -0.12], 0.4, 0.5),
  ]);
}

export function buildSeedFeeder(): ModelPart[] {
  const rng = createRng(64, "model-seed-feeder");
  const parts: BufferGeometry[] = [
    paint(limb([[0, -0.06, 0], [0.012, 0.3, 0], [0, 0.6, 0]], 0.036, 0.03, 5, 7), DARK_WOOD, { to: WOOD, soft: true }),
    place(paint(beam([0.36, 0.03, 0.3]), PALE_WOOD), [0, 0.6, 0]),
  ];
  for (const z of [-0.14, 0.14]) parts.push(place(paint(beam([0.36, 0.035, 0.022]), WOOD), [0, 0.63, z]));
  for (const x of [-0.17, 0.17]) parts.push(place(paint(beam([0.022, 0.035, 0.3]), WOOD), [x, 0.63, 0]), place(paint(beam([0.026, 0.24, 0.026]), DARK_WOOD), [x * 0.88, 0.72, 0]));
  // Two rows of shingles on each side of the ridge.
  for (const side of [-1, 1]) {
    for (const [i, reach] of [0.055, 0.145].entries()) {
      for (let x = -0.2; x <= 0.21; x += 0.08) {
        parts.push(place(paint(beam([0.076, 0.016, 0.12]), "#d2806f", { to: "#e39a86", tone: rng.range(0.9, 1.08) }), [x, 0.9 - reach * 0.62 + (i ? -0.004 : 0.006), side * reach], [side * 0.56, 0, 0]));
      }
    }
  }
  parts.push(place(paint(beam([0.47, 0.03, 0.036]), DARK_WOOD), [0, 0.92, 0]));
  parts.push(place(paint(blob(0.1, 1, rng, 0.1), "#5d5048", { to: "#8a786a", soft: true }), [0, 0.62, 0], [0, 0, 0], [1.25, 0.32, 1]));
  for (let i = 0; i < 16; i++) parts.push(place(paint(new SphereGeometry(0.013, 5, 4), i % 3 ? "#4f4640" : "#efe0c8", { soft: true }), [rng.range(-0.12, 0.12), 0.645, rng.range(-0.09, 0.09)], [0, rng.range(0, 3), 0], [1.5, 0.8, 0.8]));
  parts.push(moss(rng, [0.05, 0, 0.04], 0.6), moss(rng, [-0.05, 0, 0.02], 0.5));
  return crafted(parts);
}

export function buildGardenBench(): ModelPart[] {
  const rng = createRng(65, "model-bench");
  const plank = (size: Vec3, at: Vec3, tilt = 0) => place(paint(beam(size), "#c69c76", { tone: rng.range(0.92, 1.1) }), at, [tilt, 0, 0]);
  const parts = [
    plank([0.86, 0.035, 0.1], [0, 0.245, 0.1]), plank([0.86, 0.035, 0.1], [0, 0.25, -0.01]), plank([0.86, 0.035, 0.08], [0, 0.245, -0.11]),
    plank([0.86, 0.075, 0.026], [0, 0.36, -0.165], -0.14), plank([0.82, 0.075, 0.026], [0, 0.46, -0.18], -0.14),
  ];
  for (const x of [-0.34, 0.34]) {
    parts.push(
      paint(limb([[x, -0.08, 0.13], [x * 0.98, 0.1, 0.115], [x, 0.235, 0.11]], 0.03, 0.025, 4, 6), DARK_WOOD, { soft: true }),
      paint(limb([[x, -0.08, -0.13], [x, 0.2, -0.13], [x, 0.51, -0.2]], 0.031, 0.02, 6, 6), DARK_WOOD, { soft: true }),
      place(paint(beam([0.035, 0.035, 0.27]), DARK_WOOD), [x, 0.215, -0.01]),
      place(mossyStone(rng, 0.055, 0.6), [x, -0.02, 0.15]),
    );
  }
  parts.push(moss(rng, [0.33, 0.27, -0.1], 0.42, 0.45), moss(rng, [-0.3, 0.495, -0.187], 0.3, 0.5));
  return crafted(parts);
}

export function buildToadstoolSeat(): ModelPart[] {
  const rng = createRng(66, "model-toadstool-seat");
  const parts: BufferGeometry[] = [
    paint(lathe([[0.001, -0.05], [0.12, -0.05], [0.105, 0.04], [0.08, 0.13], [0.085, 0.24]], 12), "#e6d3bd", { to: "#fbf1e2", soft: true }),
    paint(lathe([[0.075, 0.215], [0.17, 0.205], [0.208, 0.23], [0.2, 0.285], [0.15, 0.33], [0.08, 0.35], [0.001, 0.355]], 18), "#cf7f80", { to: "#eaaaa2", soft: true }),
    moss(rng, [0.1, 0, 0.06], 0.8), moss(rng, [-0.09, 0, 0.08], 0.65), moss(rng, [0, 0, -0.11], 0.7),
  ];
  for (const [angle, out, size] of [[0.4, 0.12, 1], [1.7, 0.14, 0.8], [2.9, 0.11, 1.1], [4.1, 0.14, 0.75], [5.3, 0.1, 0.9]] as const) {
    parts.push(place(paint(new SphereGeometry(0.034, 8, 5), "#fff4e4", { soft: true }), [Math.sin(angle) * out, 0.35 - out * out * 1.6, Math.cos(angle) * out], [0, 0, 0], [size, 0.32, size]));
  }
  return crafted(parts);
}

export function buildPebblePath(): ModelPart[] {
  const rng = createRng(67, "model-pebble-path");
  const stone = (x: number, z: number, size: number, color: string) => place(paint(blob(0.1, 2, rng, 0.1), color, { to: PALE_STONE, soft: true }), [x, 0.012, z], [0, rng.range(0, 6), 0], [size, 0.26, size * 0.85]);
  return crafted([stone(-0.16, 0.04, 1.35, "#a99da5"), stone(0.05, -0.07, 1, "#b3a59f"), stone(0.2, 0.06, 1.15, "#a298ac"), stone(0.01, 0.12, 0.65, "#b9aca6"), stone(-0.06, -0.13, 0.5, "#a99da5")]);
}

export function buildMossyLog(): ModelPart[] {
  const rng = createRng(68, "model-mossy-log");
  const trunk = new CylinderGeometry(0.15, 0.165, 0.84, 11, 4, true).rotateZ(Math.PI / 2);
  const position = trunk.getAttribute("position");
  for (let i = 0; i < position.count; i++) {
    const swell = 1 + Math.sin(position.getX(i) * 7) * 0.04 + Math.sin(Math.atan2(position.getZ(i), position.getY(i)) * 5) * 0.035;
    position.setXYZ(i, position.getX(i), position.getY(i) * swell, position.getZ(i) * swell);
  }
  const parts: BufferGeometry[] = [place(paint(trunk, "#7a5846", { to: "#a47b61" }), [0, 0.12, 0])];
  for (const side of [-1, 1]) {
    const radius = side < 0 ? 0.166 : 0.151;
    parts.push(place(paint(new CylinderGeometry(radius, radius, 0.012, 14).rotateZ(Math.PI / 2), "#e3c39d"), [side * 0.418, 0.12, 0]));
    for (const ring of [0.35, 0.65]) parts.push(place(paint(new TorusGeometry(radius * ring, 0.005, 4, 16), "#b98f6d", { soft: true }), [side * 0.425, 0.12, 0], [0, Math.PI / 2, 0]));
  }
  parts.push(paint(limb([[0.18, 0.2, 0.06], [0.22, 0.29, 0.1], [0.27, 0.34, 0.12]], 0.035, 0.022, 4, 6), "#8b654f", { soft: true }));
  for (const [x, y, z, size] of [[-0.26, 0.25, -0.02, 1.25], [-0.08, 0.265, 0.02, 1.4], [0.08, 0.26, -0.05, 1.1], [0.33, 0.235, -0.02, 0.8], [-0.36, 0.2, 0.08, 0.7]] as const) parts.push(moss(rng, [x, y, z], size, 0.45));
  parts.push(grown(buildToadstool, [-0.2, 0.02, 0.19], 0.62, 0.5), grown(buildToadstool, [0.1, 0.02, 0.18], 0.45, 2), moss(rng, [0.02, 0, 0.17], 0.7), moss(rng, [0.3, 0, -0.15], 0.8));
  return crafted(parts);
}

export function buildMushroomLantern(): ModelPart[] {
  const rng = createRng(69, "model-mushroom-lantern");
  const cap = shining(paint(lathe([[0.02, 0.01], [0.09, 0], [0.108, 0.018], [0.096, 0.066], [0.056, 0.105], [0.001, 0.118]], 14), "#93a9e0", { to: "#d3c0f0", soft: true }), 1);
  const stem = shining(paint(limb([[0, -0.09, 0], [0.008, -0.03, 0], [0, 0.02, 0]], 0.03, 0.022, 3, 7), "#f1e6fb", { soft: true }), 0.8);
  const at: Vec3 = [0.13, 0.44, 0.02];
  const parts: BufferGeometry[] = [
    paint(limb([[-0.06, -0.08, 0], [-0.085, 0.25, 0.01], [-0.04, 0.55, 0], [0.03, 0.75, 0], [0.13, 0.79, 0.02], [0.18, 0.74, 0.02]], 0.036, 0.013, 14, 7), DARK_WOOD, { to: WOOD, soft: true }),
    paint(limb([[-0.045, 0.53, 0], [-0.11, 0.62, 0.02], [-0.14, 0.7, 0.03]], 0.017, 0.008, 4, 5), WOOD, { soft: true }),
    paint(limb([[at[0], 0.785, at[2]], [at[0], 0.66, at[2]], [at[0], 0.555, at[2]]], 0.005, 0.005, 2, 4), "#e9d6bb", { soft: true }),
    place(cap, at), place(stem, at),
    place(mossyStone(rng, 0.075, 0.75), [-0.11, -0.02, 0.07]), place(mossyStone(rng, 0.055, 0.75), [0.02, -0.02, 0.07]), place(mossyStone(rng, 0.06, 0.75), [-0.05, -0.02, -0.09]),
  ];
  for (let i = 0; i < 5; i++) parts.push(place(shining(paint(new SphereGeometry(0.013, 5, 4), "#f7f0ff", { soft: true }), 1), [at[0] + Math.sin(i * 1.257) * 0.07, at[1] + 0.085, at[2] + Math.cos(i * 1.257) * 0.07]));
  for (const turn of [0.6, 2.4]) parts.push(place(paint(blade(0.09, 0.055, -0.2), "#84ad82", { soft: true }), [-0.13, 0.69, 0.03], [-0.5, turn, 0]));
  return crafted(parts);
}

export function buildRingStone(): ModelPart[] {
  const rng = createRng(70, "model-ring-stone");
  const slab = place(paint(blob(0.2, 2, rng, 0.07), "#968a98", { to: "#d6cbcb" }), [0, 0.3, 0], [0, 0, 0.05], [0.95, 1.95, 0.6]);
  const ring = shining(paint(new TorusGeometry(0.088, 0.013, 6, 24), "#b9b2ee", { soft: true }), 1.1);
  return crafted([
    slab,
    place(ring, [0, 0.41, 0.108], [-0.1, 0, 0]),
    ...Array.from({ length: 9 }, (_, i) => place(shining(paint(new SphereGeometry(0.011, 5, 4), "#e9e2ff", { soft: true }), 1.1), [Math.sin(i * 0.698) * 0.088, 0.41 + Math.cos(i * 0.698) * 0.088, 0.12 + Math.cos(i * 0.698) * -0.009])),
    moss(rng, [0.02, 0.665, 0], 0.95, 0.42), moss(rng, [0.16, 0, 0.08], 0.85), moss(rng, [-0.17, 0, 0.05], 0.9),
    shining(grown(buildGlowcap, [0.15, 0, 0.13], 0.42, 1), 0.8), shining(grown(buildGlowcap, [-0.13, 0, 0.14], 0.32, 3), 0.8),
  ]);
}

export function buildReadingStand(): ModelPart[] {
  const rng = createRng(72, "model-reading-stand");
  const tilt = 0.5;
  /** A point on the slanted board: across it, down it, and above it. */
  const onBoard = (x: number, down: number, above: number): Vec3 => [x, 0.43 - down * Math.sin(tilt) + above * Math.cos(tilt), down * Math.cos(tilt) + above * Math.sin(tilt)];
  const parts: BufferGeometry[] = [
    paint(limb([[0, -0.06, -0.01], [0.012, 0.18, 0], [0, 0.42, 0]], 0.04, 0.032, 5, 7), DARK_WOOD, { to: WOOD, soft: true }),
    place(paint(beam([0.46, 0.028, 0.32]), WOOD), onBoard(0, 0, 0), [tilt, 0, 0]),
    // A ledge, so that the book does not slide off.
    place(paint(beam([0.46, 0.06, 0.026]), DARK_WOOD), onBoard(0, 0.15, 0.022), [tilt, 0, 0]),
    place(paint(beam([0.41, 0.012, 0.262]), "#7c9c80"), onBoard(0, 0.002, 0.02), [tilt, 0, 0]),
    place(mossyStone(rng, 0.075, 0.7), [-0.09, -0.02, 0.06]), place(mossyStone(rng, 0.06, 0.7), [0.08, -0.02, 0.07]), place(mossyStone(rng, 0.065, 0.7), [0.02, -0.02, -0.09]),
    moss(rng, [0.12, 0, -0.03], 0.7),
  ];
  for (const side of [-1, 1]) {
    parts.push(place(paint(beam([0.19, 0.022, 0.24]), "#fbf1e0"), onBoard(side * 0.096, 0.002, 0.036), [tilt, 0, 0]));
    for (let line = 0; line < 4; line++) parts.push(place(paint(beam([0.13 - (line % 2) * 0.03, 0.004, 0.01]), side > 0 && line === 1 ? "#b9a8d9" : "#a9968a"), onBoard(side * 0.096, -0.07 + line * 0.045, 0.048), [tilt, 0, 0]));
  }
  parts.push(place(buildLavender()[0]!.geometry, onBoard(0, 0.11, 0.055), [tilt - Math.PI / 2, 0, 0.1], 0.6));
  return crafted(parts);
}

export function buildMoonOrb(): ModelPart[] {
  const rng = createRng(71, "model-moon-orb");
  const parts: BufferGeometry[] = [
    paint(lathe([[0.001, -0.05], [0.15, -0.05], [0.16, 0.04], [0.1, 0.075], [0.06, 0.13], [0.052, 0.26], [0.09, 0.35], [0.12, 0.385], [0.001, 0.4]], 10), STONE, { to: PALE_STONE }),
    place(shining(paint(new SphereGeometry(0.15, 20, 14), "#cdb8ec", { to: "#f6e6da", soft: true }), 0.62), [0, 0.53, 0]),
    moss(rng, [0.12, 0.01, 0.07], 0.7), moss(rng, [-0.1, 0.01, 0.09], 0.6),
  ];
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2;
    parts.push(place(shining(paint(blade(0.2, 0.13, 0.45), "#e8afaf", { to: "#fbdcdc", soft: true }), 0.12), [Math.sin(angle) * 0.075, 0.385, Math.cos(angle) * 0.075], [-0.62, angle, 0]));
  }
  // A small moon and stars, set into the foot.
  parts.push(place(shining(paint(new BoxGeometry(0.03, 0.03, 0.01), "#efe6ff"), 0.9), [0, 0.2, 0.056], [0, 0, Math.PI / 4]));
  return crafted(parts);
}
