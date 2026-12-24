import {
  BufferAttribute,
  type BufferGeometry,
  CatmullRomCurve3,
  Color,
  Euler,
  IcosahedronGeometry,
  Matrix4,
  Quaternion,
  TubeGeometry,
  Vector3,
} from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Rng } from "@/lib/random";

export type Vec3 = readonly [x: number, y: number, z: number];

interface PaintOptions {
  /** Colour at the top of the shape. The base colour is used at the bottom. */
  to?: string;
  /** Keep smooth shading. Without it every face is flat. */
  soft?: boolean;
  /** Brightness multiplier, for small variations between pieces. */
  tone?: number;
}

/**
 * Bakes a colour into a shape and strips it to position, normal and colour, so
 * that any painted shapes can be merged into one mesh with one material.
 */
export function paint(source: BufferGeometry, color: string, { to, soft = false, tone = 1 }: PaintOptions = {}): BufferGeometry {
  const geometry = source.index ? source.toNonIndexed() : source;
  for (const name of Object.keys(geometry.attributes)) {
    if (name !== "position" && name !== "normal") geometry.deleteAttribute(name);
  }
  if (!soft) geometry.computeVertexNormals();

  const position = geometry.getAttribute("position");
  const base = new Color(color).multiplyScalar(tone);
  const top = to ? new Color(to).multiplyScalar(tone) : base;
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  const colors = new Float32Array(position.count * 3);
  const mixed = new Color();
  for (let i = 0; i < position.count; i++) {
    mixed.copy(base).lerp(top, (position.getY(i) - min.y) / (max.y - min.y || 1)).toArray(colors, i * 3);
  }
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  return geometry;
}

export function place(geometry: BufferGeometry, at: Vec3, turn: Vec3 = [0, 0, 0], scale: Vec3 | number = 1): BufferGeometry {
  const size = typeof scale === "number" ? new Vector3(scale, scale, scale) : new Vector3(...scale);
  return geometry.applyMatrix4(new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn, "YXZ")), size));
}

export function merge(parts: BufferGeometry[]): BufferGeometry {
  const merged = mergeGeometries(parts);
  if (!merged) throw new Error("Shapes must be painted before they are merged");
  parts.forEach((part) => part.dispose());
  merged.computeBoundingSphere();
  return merged;
}

/** A lumpy, organic ball. */
export function blob(radius: number, detail: number, rng: Rng, lumpiness = 0.12): BufferGeometry {
  const source = new IcosahedronGeometry(radius, detail);
  source.deleteAttribute("uv");
  source.deleteAttribute("normal");
  const geometry = mergeVertices(source, 1e-4);
  const position = geometry.getAttribute("position");
  const [a, b, c] = [rng.range(0, 6), rng.range(0, 6), rng.range(0, 6)];
  const p = new Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    const n = p.clone().divideScalar(radius);
    const lump = Math.sin(n.x * 3.1 + a) * Math.sin(n.y * 2.7 + b) + Math.sin(n.z * 3.7 + c) * 0.6 + Math.sin((n.x + n.z) * 6 + b) * 0.3;
    p.multiplyScalar(1 + lump * lumpiness);
    position.setXYZ(i, p.x, p.y, p.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** A tapering tube along a curve, for trunks, branches and stems. */
export function limb(points: readonly Vec3[], from: number, to: number, segments = 8, sides = 7): BufferGeometry {
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)));
  const tube = new TubeGeometry(curve, segments, 1, sides);
  const position = tube.getAttribute("position");
  const [center, p] = [new Vector3(), new Vector3()];
  for (let ring = 0; ring <= segments; ring++) {
    curve.getPointAt(ring / segments, center);
    const radius = from + (to - from) * (ring / segments);
    for (let side = 0; side <= sides; side++) {
      const i = ring * (sides + 1) + side;
      p.fromBufferAttribute(position, i).sub(center).multiplyScalar(radius).add(center);
      position.setXYZ(i, p.x, p.y, p.z);
    }
  }
  return tube;
}

export interface Clump {
  at: Vec3;
  radius: number;
  /** Vertical squash. */
  flat?: number;
}

interface FoliageOptions {
  shadow: string;
  light: string;
  leaves: number;
  leafSize: number;
  lumpiness?: number;
  /** No leaves grow where this is true, such as over a face. */
  bare?: (x: number, y: number, z: number) => boolean;
}

/**
 * A leafy crown: soft clumps wrapped in small leaves that break up the outline.
 * Leaves borrow the normal of the clump beneath, so light rolls across the whole crown.
 */
export function foliage(clumps: readonly Clump[], rng: Rng, { shadow, light, leaves, leafSize, lumpiness = 0.07, bare }: FoliageOptions): BufferGeometry {
  const low = Math.min(...clumps.map((c) => c.at[1] - c.radius));
  const high = Math.max(...clumps.map((c) => c.at[1] + c.radius));
  const [dark, bright, color] = [new Color(shadow), new Color(light), new Color()];
  const tint = (y: number, up: number, wobble: number) =>
    color.copy(dark).lerp(bright, Math.min(Math.max(((y - low) / (high - low)) * 0.6 + up * 0.32 + 0.12 + wobble, 0), 1));

  const cores = clumps.map(({ at, radius, flat = 0.88 }) => {
    const core = paint(place(blob(radius, 3, rng, lumpiness), at, [0, 0, 0], [1, flat, 1]), "#ffffff", { soft: true });
    const [position, normal, colors] = [core.getAttribute("position"), core.getAttribute("normal"), core.getAttribute("color")];
    for (let i = 0; i < position.count; i++) {
      tint(position.getY(i), normal.getY(i), -0.12);
      colors.setXYZ(i, color.r, color.g, color.b);
    }
    return core;
  });

  const totalArea = clumps.reduce((sum, c) => sum + c.radius ** 2, 0);
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const [out, side, along, center, corner] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  for (const { at, radius, flat = 0.88 } of clumps) {
    const count = Math.round((leaves * radius ** 2) / totalArea);
    for (let i = 0; i < count; i++) {
      const y = rng.range(-0.75, 1);
      const angle = rng.range(0, Math.PI * 2);
      const ring = Math.sqrt(1 - y * y);
      out.set(Math.cos(angle) * ring, y, Math.sin(angle) * ring);
      center.copy(out).multiplyScalar(radius * rng.range(0.96, 1.08));
      center.y *= flat;
      center.add(corner.set(...at));
      if (bare?.(center.x, center.y, center.z)) continue;
      side.set(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).cross(out).normalize();
      // Leaves lift away from the crown and droop a little.
      along.crossVectors(out, side).addScaledVector(out, 0.75).normalize();
      along.y -= 0.25;
      const size = leafSize * rng.range(0.7, 1.25);
      tint(center.y, out.y, rng.range(-0.14, 0.2));
      const points = [
        center.clone().addScaledVector(along, -size * 0.5),
        center.clone().addScaledVector(side, size * 0.36),
        center.clone().addScaledVector(along, size),
        center.clone().addScaledVector(side, -size * 0.36),
      ] as const;
      for (const index of [0, 1, 2, 0, 2, 3] as const) {
        positions.push(...points[index].toArray());
        normals.push(out.x, out.y, out.z);
        colors.push(color.r, color.g, color.b);
      }
    }
  }
  const skin = cores[0]!.clone();
  skin.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  skin.setAttribute("normal", new BufferAttribute(new Float32Array(normals), 3));
  skin.setAttribute("color", new BufferAttribute(new Float32Array(colors), 3));
  return merge([...cores, skin]);
}

/** A flat, pointed leaf or petal lying along +z from the origin, lit from above. */
export function blade(length: number, width: number, curl: number): BufferGeometry {
  const at = (t: number, side: number): Vec3 => [side * width * Math.sin(Math.PI * Math.min(t * 0.85 + 0.12, 1)) * 0.5, curl * t * t * length, t * length];
  const rows = [0, 0.4, 0.75, 1].map((t) => [at(t, -1), at(t, 1)] as const);
  const positions: number[] = [];
  for (let i = 0; i < rows.length - 1; i++) {
    const [[a, b], [c, d]] = [rows[i]!, rows[i + 1]!];
    for (const p of [a, c, b, b, c, d]) positions.push(...p);
  }
  const geometry = new IcosahedronGeometry(1, 0);
  geometry.deleteAttribute("uv");
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("normal", new BufferAttribute(new Float32Array(positions.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return geometry;
}
