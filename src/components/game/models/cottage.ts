import { BoxGeometry, type BufferGeometry, CylinderGeometry, ExtrudeGeometry, Shape, SphereGeometry, TorusGeometry } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { createRng } from "@/lib/random";
import type { ModelPart } from "./model";
import { blob, limb, merge, paint, place, type Vec3 } from "./shapes";

const HALF_WIDTH = 0.76;
const HALF_DEPTH = 0.86;
const WALL = 0.86;
const RIDGE = 1.86;

const WOOD = "#c39a77";
const TIMBER = "#8b654f";
const TRIM = "#f3e2ca";

const beam = (size: Vec3) => new RoundedBoxGeometry(size[0], size[1], size[2], 1, Math.min(...size) * 0.22);

/** Height of the roof at a distance from the ridge. It swoops outwards at the eaves. */
const roofAt = (x: number, z: number) => {
  const s = Math.abs(x) / 1.12;
  return RIDGE - 1.42 * s + 0.36 * s * s - 0.07 * (1 - (z / 1.1) ** 2);
};

function arch(width: number, height: number, depth: number): BufferGeometry {
  const half = width / 2;
  const shape = new Shape();
  shape.moveTo(-half, 0);
  shape.lineTo(-half, height - half);
  shape.absarc(0, height - half, half, Math.PI, 0, true);
  shape.lineTo(half, 0);
  shape.closePath();
  return new ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 8 });
}

/** A paned window with shutters and a flower box, facing +z. */
function cottageWindow(at: Vec3, turn: number, rng: ReturnType<typeof createRng>, shutters: boolean) {
  const [w, h] = [0.3, 0.34];
  const wood: BufferGeometry[] = [
    place(paint(beam([w + 0.1, 0.05, 0.07]), TRIM), [0, h / 2 + 0.015, 0.02]),
    place(paint(beam([w + 0.12, 0.05, 0.1]), TRIM), [0, -h / 2 - 0.015, 0.03]),
    ...[-1, 1].map((side) => place(paint(beam([0.045, h, 0.06]), TRIM), [(side * w) / 2, 0, 0.02])),
    place(paint(new BoxGeometry(0.022, h, 0.03), TRIM), [0, 0, 0.022]),
    place(paint(new BoxGeometry(w, 0.022, 0.03), TRIM), [0, 0.02, 0.022]),
    place(paint(beam([w + 0.08, 0.1, 0.12]), "#a97c5f"), [0, -h / 2 - 0.09, 0.075]),
  ];
  if (shutters) {
    for (const side of [-1, 1]) {
      wood.push(place(paint(beam([0.13, h + 0.05, 0.035]), "#7fa594"), [side * (w / 2 + 0.1), 0, 0.025]));
      for (let i = 0; i < 4; i++) wood.push(place(paint(new BoxGeometry(0.09, 0.016, 0.012), "#658b7b"), [side * (w / 2 + 0.1), -0.12 + i * 0.08, 0.046]));
    }
  }
  for (let i = 0; i < 5; i++) {
    const x = -0.15 + i * 0.075;
    wood.push(place(paint(blob(0.05, 1, rng, 0.1), "#6b9870", { to: "#9cc08a", soft: true }), [x, -h / 2 - 0.03, 0.085]));
    wood.push(place(paint(new SphereGeometry(0.027, 6, 5), i % 2 ? "#e8afaf" : "#fbeedd", { soft: true }), [x + 0.02, -h / 2 + 0.02, 0.115]));
  }
  const pane = paint(new BoxGeometry(w, h, 0.02), "#f7d08a");
  const set = (geometry: BufferGeometry) => place(geometry, at, [0, turn, 0]);
  return { wood: wood.map(set), pane: set(pane) };
}

function buildWalls(rng: ReturnType<typeof createRng>): BufferGeometry[] {
  const parts: BufferGeometry[] = [place(paint(new BoxGeometry(HALF_WIDTH * 2 - 0.05, WALL + 0.35, HALF_DEPTH * 2 - 0.05), "#9d795d"), [0, WALL / 2 - 0.12, 0])];
  const row = 0.122;
  const tone = () => rng.range(0.9, 1.1);
  for (let y = 0.1; y < WALL; y += row) {
    for (const side of [-1, 1]) {
      parts.push(place(paint(beam([HALF_WIDTH * 2, row - 0.012, 0.06]), WOOD, { tone: tone() }), [0, y, side * HALF_DEPTH]));
      parts.push(place(paint(beam([0.06, row - 0.012, HALF_DEPTH * 2]), WOOD, { tone: tone() }), [side * HALF_WIDTH, y, 0]));
    }
  }
  // Gable boards shorten towards the ridge.
  for (let y = WALL + 0.02; y < RIDGE - 0.2; y += row) {
    let half = 1.1;
    while (half > 0.05 && roofAt(half, HALF_DEPTH) < y + 0.1) half -= 0.01;
    half = Math.min(half, HALF_WIDTH);
    for (const side of [-1, 1]) parts.push(place(paint(beam([half * 2, row - 0.012, 0.055]), "#d8b794", { tone: tone() }), [0, y, side * (HALF_DEPTH - 0.01)]));
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) parts.push(place(paint(beam([0.13, WALL + 0.2, 0.13]), TIMBER), [x * HALF_WIDTH, WALL / 2 - 0.04, z * HALF_DEPTH]));
  for (const side of [-1, 1]) parts.push(place(paint(beam([HALF_WIDTH * 2 + 0.16, 0.1, 0.1]), TIMBER), [0, WALL + 0.0, side * (HALF_DEPTH + 0.01)]));

  // A dry-stone footing hides where the walls meet uneven ground.
  const stones: [number, number][] = [];
  for (let x = -HALF_WIDTH; x <= HALF_WIDTH + 0.01; x += 0.19) stones.push([x, -HALF_DEPTH], [x, HALF_DEPTH]);
  for (let z = -HALF_DEPTH + 0.17; z < HALF_DEPTH; z += 0.19) stones.push([-HALF_WIDTH, z], [HALF_WIDTH, z]);
  for (const [x, z] of stones) {
    parts.push(place(paint(blob(0.13, 1, rng, 0.1), "#a79aa5", { to: "#cfc3c6", tone: tone() }), [x * 1.03, -0.03, z * 1.03], [0, rng.range(0, 3), 0], [1, 0.85, 1]));
  }
  return parts;
}

function buildRoof(rng: ReturnType<typeof createRng>): BufferGeometry[] {
  const parts: BufferGeometry[] = [];
  const [rows, columns, depth] = [9, 14, 1.1];
  const tints = ["#c98579", "#bd766f", "#d69a88", "#c47d74", "#d08f80"] as const;
  for (const side of [-1, 1]) {
    for (let r = 0; r < rows; r++) {
      const [near, far] = [(r / rows) * 1.13, ((r + 1) / rows) * 1.13];
      const pitch = Math.atan2(roofAt(near, 0) - roofAt(far, 0), far - near);
      const length = Math.hypot(far - near, roofAt(near, 0) - roofAt(far, 0));
      const middle = (near + far) / 2;
      parts.push(place(paint(new BoxGeometry(length + 0.03, 0.05, depth * 2 - 0.06), "#8d5d58"), [side * middle, roofAt(middle, 0.6) - 0.01, 0], [0, 0, -side * pitch]));
      for (let c = 0; c < columns; c++) {
        const width = (depth * 2) / columns;
        const z = -depth + (c + 0.5 + (r % 2 ? 0.25 : -0.25)) * width;
        const mossy = rng.next() < 0.07;
        const shingle = paint(new BoxGeometry(length * 1.4, 0.042, width * 0.93), mossy ? "#8fae7a" : rng.pick(tints), { tone: rng.range(0.94, 1.06) });
        parts.push(place(shingle, [side * (middle + 0.012), roofAt(middle, z) + 0.045 + rng.range(0, 0.012), z], [0, rng.range(-0.04, 0.04), -side * (pitch - 0.09)]));
      }
    }
    // Barge boards follow the swoop at both gables.
    for (const end of [-1, 1]) {
      const points = [0, 0.3, 0.6, 0.9, 1.16].map((x): Vec3 => [side * x, roofAt(x, depth) - 0.01, end * (depth + 0.02)]);
      parts.push(paint(limb(points, 0.05, 0.045, 8, 4), TRIM));
    }
  }
  for (let i = 0; i < 9; i++) {
    const z = -depth + 0.08 + i * ((depth * 2 - 0.16) / 8);
    parts.push(place(paint(beam([0.2, 0.09, 0.26]), i % 2 ? "#b06b66" : "#bd766f"), [0, roofAt(0, z) + 0.055, z], [0, 0, 0]));
  }
  for (const [x, z, size] of [[-0.72, 0.55, 0.15], [-0.86, 0.35, 0.1], [0.78, -0.5, 0.16], [0.5, 0.82, 0.09]] as const) {
    parts.push(place(paint(blob(size, 2, rng, 0.08), "#6f9767", { to: "#a9c78b", soft: true }), [x, roofAt(x, z) + 0.05, z], [0, 0, -Math.sign(x) * 0.7], [1, 0.4, 1.2]));
  }
  return parts;
}

function buildChimney(rng: ReturnType<typeof createRng>): BufferGeometry[] {
  const parts: BufferGeometry[] = [place(paint(new BoxGeometry(0.25, 1.1, 0.25), "#8f828e"), [0.42, 1.62, -0.42])];
  for (let y = 1.2; y < 2.12; y += 0.115) {
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + (Math.round(y * 9) % 2) * 0.4;
      const [cx, cz] = [Math.cos(angle), Math.sin(angle)];
      const edge = 0.135 / Math.max(Math.abs(cx), Math.abs(cz));
      parts.push(place(paint(blob(0.075, 1, rng, 0.12), "#a99ca6", { to: "#d2c6c8", tone: rng.range(0.9, 1.1) }), [0.42 + cx * edge, y, -0.42 + cz * edge], [0, rng.range(0, 3), 0], [1, 0.8, 1]));
    }
  }
  parts.push(place(paint(beam([0.42, 0.08, 0.42]), "#c9bdc0"), [0.42, 2.19, -0.42]));
  parts.push(place(paint(new CylinderGeometry(0.09, 0.11, 0.17, 10), "#c98579", { soft: true }), [0.42, 2.3, -0.42]));
  return parts;
}

export function buildCottage(): ModelPart[] {
  const rng = createRng(31, "model-cottage");
  const front = HALF_DEPTH + 0.03;
  const wood = [...buildWalls(rng), ...buildRoof(rng), ...buildChimney(rng)];
  const glow: BufferGeometry[] = [];

  // Door, with a stone step on each side of the threshold.
  const doorX = -0.24;
  wood.push(place(paint(arch(0.54, 0.79, 0.07), TRIM), [doorX, 0.03, front - 0.02]));
  wood.push(place(paint(arch(0.42, 0.72, 0.05), "#6f9a89"), [doorX, 0.03, front + 0.03]));
  for (let i = -1; i <= 1; i++) wood.push(place(paint(new BoxGeometry(0.012, 0.56, 0.012), "#557d6e"), [doorX + i * 0.1, 0.33, front + 0.083]));
  wood.push(place(paint(new SphereGeometry(0.026, 8, 6), "#f0c878", { soft: true }), [doorX + 0.14, 0.36, front + 0.1]));
  for (const [y, z, w] of [[0.02, 0.14, 0.6], [-0.06, 0.3, 0.74]] as const) wood.push(place(paint(beam([w, 0.12, 0.24]), "#c4b7bb"), [doorX, y - 0.03, front + z]));
  glow.push(place(paint(new CylinderGeometry(0.06, 0.06, 0.02, 12), "#f7d08a"), [doorX, 0.58, front + 0.08], [Math.PI / 2, 0, 0]));

  // A small porch roof on two posts.
  for (const side of [-1, 1]) wood.push(paint(limb([[doorX + side * 0.34, -0.12, front + 0.36], [doorX + side * 0.34, 0.5, front + 0.36], [doorX + side * 0.34, 0.9, front + 0.34]], 0.035, 0.03, 4, 6), TIMBER));
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 6; c++) {
      const tint = (r + c) % 3 ? "#c98579" : "#d69a88";
      wood.push(place(paint(beam([0.145, 0.04, 0.2]), tint, { tone: rng.range(0.94, 1.06) }), [doorX - 0.37 + c * 0.148, 1.03 - r * 0.062, front + 0.06 + r * 0.15], [0.42, 0, 0]));
    }
  }

  const windows = [
    cottageWindow([0.41, 0.5, front], 0, rng, false),
    cottageWindow([HALF_WIDTH + 0.03, 0.5, 0.36], Math.PI / 2, rng, true),
    cottageWindow([HALF_WIDTH + 0.03, 0.5, -0.4], Math.PI / 2, rng, true),
    cottageWindow([-HALF_WIDTH - 0.03, 0.5, 0], -Math.PI / 2, rng, true),
    cottageWindow([0, 0.5, -front], Math.PI, rng, true),
  ];
  for (const { wood: frame, pane } of windows) {
    wood.push(...frame);
    glow.push(pane);
  }

  // Round attic window under the ridge.
  wood.push(place(paint(new TorusGeometry(0.15, 0.03, 6, 18), TRIM, { soft: true }), [0, 1.26, front + 0.01]));
  wood.push(place(paint(new BoxGeometry(0.29, 0.02, 0.03), TRIM), [0, 1.26, front + 0.015]), place(paint(new BoxGeometry(0.02, 0.29, 0.03), TRIM), [0, 1.26, front + 0.015]));
  glow.push(place(paint(new CylinderGeometry(0.145, 0.145, 0.03, 18), "#f7d08a"), [0, 1.26, front], [Math.PI / 2, 0, 0]));

  // Firewood under the eaves and a rain barrel by the corner.
  for (let layer = 0; layer < 4; layer++) {
    for (let i = 0; i < 6 - layer; i++) {
      wood.push(place(paint(new CylinderGeometry(0.055, 0.055, 0.32, 7), "#a77d60", { tone: rng.range(0.85, 1.2) }), [-HALF_WIDTH - 0.2, 0.0 + layer * 0.095, 0.38 + i * 0.112 + layer * 0.056 - 0.98], [0, 0, Math.PI / 2]));
    }
  }
  wood.push(paint(limb([[0.98, -0.12, 0.78], [0.98, 0.12, 0.78], [0.98, 0.34, 0.78]], 0.15, 0.14, 4, 11), "#a77d60", { to: "#c9a07c" }));
  for (const y of [0.02, 0.24]) wood.push(place(paint(new TorusGeometry(0.152, 0.014, 5, 16), "#7d6a6a", { soft: true }), [0.98, y, 0.78], [Math.PI / 2, 0, 0]));
  wood.push(place(paint(new CylinderGeometry(0.125, 0.125, 0.02, 14), "#8fb0c4"), [0.98, 0.335, 0.78]));

  return [{ geometry: merge(wood), material: "solid" }, { geometry: merge(glow), material: "window" }];
}
