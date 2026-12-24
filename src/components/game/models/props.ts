import { BoxGeometry, type BufferGeometry, Color, ConeGeometry, CylinderGeometry, SphereGeometry } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { createRng } from "@/lib/random";
import type { ModelPart } from "./model";
import { blade, blob, limb, merge, paint, place, type Vec3 } from "./shapes";

export const beam = (size: Vec3) => new RoundedBoxGeometry(size[0], size[1], size[2], 1, Math.min(...size) * 0.25);

/** Faceted stone with moss settled on its upward faces. */
export function mossyStone(rng: ReturnType<typeof createRng>, radius: number, squash: number, moss = 0.62): BufferGeometry {
  const stone = paint(place(blob(radius, 2, rng, 0.13), [0, radius * squash * 0.75, 0], [0, 0, 0], [1, squash, 0.86]), "#a2979f", { to: "#d8cdc9" });
  const [normal, colors] = [stone.getAttribute("normal"), stone.getAttribute("color")];
  const color = new Color();
  for (let i = 0; i < normal.count; i += 3) {
    const up = normal.getY(i) + rng.range(-0.12, 0.12);
    if (up < moss) continue;
    color.set("#8bb07f").lerp(new Color("#a9c996"), rng.next());
    for (let v = i; v < i + 3; v++) colors.setXYZ(v, color.r, color.g, color.b);
  }
  return stone;
}

export function buildRock(): ModelPart[] {
  const rng = createRng(41, "model-rock");
  return [{ geometry: merge([mossyStone(rng, 1, 0.78), place(mossyStone(rng, 0.45, 0.7), [0.85, 0, 0.45], [0, 1, 0])]), material: "solid" }];
}

export function buildPebble(): ModelPart[] {
  const rng = createRng(42, "model-pebble");
  const stone = (at: Vec3, size: number, color: string) => place(paint(blob(0.1, 1, rng, 0.1), color, { to: "#e2d8d3", soft: true }), at, [0, size * 9, 0], [size, size * 0.6, size * 0.85]);
  return [{ geometry: merge([stone([0, 0.02, 0], 1, "#aea2ab"), stone([0.13, 0.01, 0.05], 0.6, "#b9a99f"), stone([-0.05, 0.01, 0.12], 0.45, "#a59bb0")]), material: "solid" }];
}

export function buildSteppingStone(): ModelPart[] {
  const rng = createRng(43, "model-stepping-stone");
  return [{ geometry: paint(place(blob(0.17, 2, rng, 0.08), [0, 0.005, 0], [0, 0, 0], [1, 0.24, 0.85]), "#ab9ea6", { to: "#dcd1cd", soft: true }), material: "solid" }];
}

export function buildBridge(): ModelPart[] {
  const rng = createRng(44, "model-bridge");
  const parts: BufferGeometry[] = [];
  const rise = (x: number) => 0.2 * (1 - (x / 0.78) ** 2);
  for (let i = 0; i < 11; i++) {
    const x = -0.7 + i * 0.14;
    const slope = Math.atan((-0.4 * x) / 0.78 ** 2);
    parts.push(place(paint(beam([0.125, 0.05, 0.62]), "#c49c79", { tone: rng.range(0.9, 1.1) }), [x, rise(x), rng.range(-0.012, 0.012)], [0, rng.range(-0.03, 0.03), slope]));
  }
  for (const z of [-0.27, 0.27]) {
    parts.push(paint(limb([[-0.8, -0.06, z], [-0.4, 0.09, z], [0, 0.14, z], [0.4, 0.09, z], [0.8, -0.06, z]], 0.045, 0.045, 10, 6), "#8b654f"));
    parts.push(paint(limb([[-0.74, 0.28, z], [-0.37, 0.41, z], [0, 0.46, z], [0.37, 0.41, z], [0.74, 0.28, z]], 0.028, 0.028, 10, 6), "#a77d60", { soft: true }));
    for (const x of [-0.7, -0.24, 0.24, 0.7]) parts.push(place(paint(beam([0.06, 0.42, 0.06]), "#97705a"), [x, rise(x) + 0.12, z]));
    for (const x of [-0.7, 0.7]) parts.push(place(paint(new SphereGeometry(0.042, 8, 6), "#c49c79", { soft: true }), [x, rise(x) + 0.35, z]));
  }
  return [{ geometry: merge(parts), material: "solid" }];
}

export function buildGarden(): ModelPart[] {
  const rng = createRng(45, "model-garden");
  const parts: BufferGeometry[] = [];
  const plants: BufferGeometry[] = [];
  const [halfX, halfZ] = [0.82, 0.62];

  const picket = (x: number, z: number, turn: number) => {
    const height = rng.range(0.3, 0.35);
    parts.push(
      place(paint(beam([0.07, height + 0.2, 0.03]), "#f0dfc8", { tone: rng.range(0.94, 1.03) }), [x, height / 2 - 0.1, z], [0, turn, rng.range(-0.05, 0.05)]),
      place(paint(new ConeGeometry(0.048, 0.06, 4), "#f0dfc8"), [x, height + 0.02, z], [0, turn + Math.PI / 4, 0], [1, 1, 0.6]),
    );
  };
  for (let x = -halfX; x <= halfX + 0.01; x += 0.137) {
    picket(x, -halfZ, 0);
    // The gate gap faces the footpath.
    if (x < 0.28 || x > 0.7) picket(x, halfZ, 0);
  }
  for (let z = -halfZ + 0.137; z < halfZ; z += 0.137) [-halfX, halfX].forEach((x) => picket(x, z, Math.PI / 2));
  for (const y of [0.09, 0.21]) {
    parts.push(place(paint(new BoxGeometry(halfX * 2, 0.035, 0.022), "#dcc6ab"), [0, y, -halfZ - 0.02]));
    parts.push(place(paint(new BoxGeometry(1.08, 0.035, 0.022), "#dcc6ab"), [-0.28, y, halfZ - 0.02]));
    for (const side of [-1, 1]) parts.push(place(paint(new BoxGeometry(0.022, 0.035, halfZ * 2), "#dcc6ab"), [side * halfX, y, 0]));
  }

  for (const [row, z] of [-0.37, 0, 0.35].entries()) {
    parts.push(place(paint(blob(0.3, 2, rng, 0.05), "#8a6655", { to: "#a98068", soft: true }), [-0.05, 0.01, z], [0, 0, 0], [2.1, 0.24, 0.42]));
    for (let i = 0; i < 5; i++) {
      const x = -0.56 + i * 0.26;
      if (row === 0) {
        // Cabbages.
        plants.push(place(paint(blob(0.07, 1, rng, 0.08), "#a9cf95", { to: "#d6eab9", soft: true }), [x, 0.12, z]));
        for (let l = 0; l < 7; l++) plants.push(place(paint(blade(0.13, 0.11, 0.35), "#84b184", { tone: rng.range(0.9, 1.1), soft: true }), [x, 0.08, z], [-0.55, l * 0.9, 0]));
      } else if (row === 1) {
        // Pumpkins on a vine.
        if (i % 2 === 0) {
          for (let l = 0; l < 6; l++) plants.push(place(paint(new SphereGeometry(0.062, 7, 6), "#dd9a63", { to: "#f0bb84", soft: true }), [x + Math.cos(l * 1.047) * 0.045, 0.13, z + Math.sin(l * 1.047) * 0.045], [0, 0, 0], [0.8, 1, 0.8]));
          plants.push(place(paint(limb([[0, 0, 0], [0.01, 0.04, 0], [0.03, 0.06, 0]], 0.014, 0.01, 2, 5), "#7d9a62"), [x, 0.18, z]));
        } else for (let l = 0; l < 5; l++) plants.push(place(paint(blade(0.16, 0.12, -0.1), "#7aa676", { soft: true }), [x, 0.08, z], [-0.5, l * 1.25, 0]));
      } else {
        // Carrot tops.
        plants.push(place(paint(new ConeGeometry(0.03, 0.05, 7), "#e39a68", { soft: true }), [x, 0.085, z], [Math.PI, 0, 0]));
        for (let l = 0; l < 8; l++) plants.push(place(paint(blade(0.16, 0.035, -0.3), "#7fb07c", { tone: rng.range(0.9, 1.15), soft: true }), [x, 0.09, z], [-1.1, l * 0.78, 0]));
      }
    }
  }
  // Watering can by the gate.
  parts.push(place(paint(new CylinderGeometry(0.07, 0.085, 0.13, 10), "#8fa9c0", { to: "#b7cbd8", soft: true }), [0.62, 0.07, 0.38]));
  parts.push(paint(limb([[0.68, 0.05, 0.38], [0.76, 0.1, 0.38], [0.81, 0.18, 0.38]], 0.018, 0.024, 4, 6), "#a5bbcc", { soft: true }));
  parts.push(paint(limb([[0.57, 0.12, 0.38], [0.56, 0.22, 0.38], [0.66, 0.22, 0.38], [0.67, 0.13, 0.38]], 0.01, 0.01, 8, 5), "#8fa9c0", { soft: true }));

  return [{ geometry: merge(parts), material: "solid" }, { geometry: merge(plants), material: "grass" }];
}

/** Stands in for public/models/lantern.glb while it loads, or if it cannot be loaded. */
export function buildLantern(): ModelPart[] {
  return [
    {
      geometry: merge([
        paint(limb([[0, -0.1, 0], [0.01, 0.35, 0], [0, 0.72, 0]], 0.035, 0.026, 4, 6), "#8b654f"),
        place(paint(new CylinderGeometry(0.02, 0.13, 0.09, 6), "#6f9a89"), [0, 0.98, 0]),
        place(paint(new CylinderGeometry(0.08, 0.06, 0.03, 6), "#6f9a89"), [0, 0.74, 0]),
      ]),
      material: "solid",
    },
    { geometry: place(paint(new CylinderGeometry(0.075, 0.06, 0.18, 6), "#f7d08a"), [0, 0.845, 0]), material: "window" },
  ];
}
