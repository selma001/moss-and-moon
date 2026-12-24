import { useEffect, useMemo } from "react";
import { BufferAttribute, BufferGeometry, Color } from "three";
import { type Island, WATER_LEVEL } from "@/game/terrain/island";
import type { Occluder } from "@/game/terrain/layout";
import { createNoise, mix, smoothstep } from "@/lib/noise";
import { useSceneKit } from "../assets/scene-kit";

const RINGS = 64;
const SPOKES = 200;
const LIP_RINGS = 6;
const ROOT_RINGS = 20;
const ROOT_SPOKES = 42;

const palette = {
  moss: new Color("#6f9a6d"),
  sage: new Color("#a3c58d"),
  sunlit: new Color("#c3d69a"),
  deepMoss: new Color("#587f63"),
  path: new Color("#dcc09b"),
  bank: new Color("#c9ab88"),
  bed: new Color("#6f9a94"),
  soil: new Color("#b98d73"),
  clay: new Color("#cfa98c"),
  stone: new Color("#9d90a3"),
  paleStone: new Color("#b8abb9"),
  deepStone: new Color("#7b7090"),
};

/** The grassy top, curling over the coast into a mossy lip. */
function buildGround(island: Island, occluders: readonly Occluder[], seed: number): BufferGeometry {
  const patches = createNoise(seed, "ground-colour");
  const rows = RINGS + LIP_RINGS + 1;
  const positions = new Float32Array(rows * SPOKES * 3);
  const colors = new Float32Array(rows * SPOKES * 3);
  const color = new Color();

  for (let ring = 0; ring < rows; ring++) {
    for (let spoke = 0; spoke < SPOKES; spoke++) {
      const angle = (spoke / SPOKES) * Math.PI * 2;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      const edge = island.edgeAt(angle);
      const reach = Math.min(ring / RINGS, 1);
      const [x, z] = [cos * edge * reach, sin * edge * reach];
      let [px, py, pz] = [x, island.heightAt(x, z), z];

      const patch = patches(x * 0.7, z * 0.7);
      const speckle = patches(x * 4 + 20, z * 4);
      color.copy(palette.moss).lerp(palette.sage, smoothstep(-0.5, 0.7, patch + speckle * 0.35));
      color.lerp(palette.sunlit, smoothstep(0.55, 1.7, py) * 0.6);
      color.lerp(palette.deepMoss, smoothstep(0.25, 0.75, patches(x * 1.3 + 50, z * 1.3)) * 0.55);

      const worn = 1 - smoothstep(0.1, 0.27, island.pathDistanceAt(x, z) + speckle * 0.05);
      color.lerp(palette.path, worn * 0.85);
      const pond = island.pondReachAt(x, z);
      const stream = island.streamReachAt(x, z);
      color.lerp(palette.bank, Math.max(1 - smoothstep(1.02, 1.17, pond + speckle * 0.03), 1 - smoothstep(1.0, 1.75, stream + speckle * 0.2)) * 0.85);
      if (pond < 1 || stream < 1) color.lerp(palette.bed, smoothstep(0, 0.2, WATER_LEVEL - py + (stream < 1 ? 0.12 : 0)));

      // Baked contact shade, so things sit on the ground even where shadows are off.
      let shade = 1;
      for (const { x: ox, z: oz, radius } of occluders) {
        const distance = Math.hypot(x - ox, z - oz);
        if (distance < radius) shade *= mix(0.72, 1, smoothstep(0.15, 1, distance / radius));
      }

      if (ring > RINGS) {
        const t = (ring - RINGS) / LIP_RINGS;
        const drip = 0.3 + 0.13 * Math.sin(angle * 9 + seed) + 0.1 * Math.sin(angle * 23) + 0.06 * patches(angle * 6, 3);
        const out = 0.13 * Math.sin(t * Math.PI * 0.95) - 0.16 * t * t;
        px = cos * (edge + out);
        pz = sin * (edge + out);
        py -= drip * t ** 1.3;
        px += cos * patches(angle * 11, t * 3) * 0.05 * t;
        pz += sin * patches(angle * 11, t * 3) * 0.05 * t;
        color.lerp(palette.deepMoss, t * 0.75);
      }
      const i = (ring * SPOKES + spoke) * 3;
      positions.set([px, py, pz], i);
      color.multiplyScalar(shade).toArray(colors, i);
    }
  }

  const indices: number[] = [];
  for (let ring = 0; ring < rows - 1; ring++) {
    for (let spoke = 0; spoke < SPOKES; spoke++) {
      const a = ring * SPOKES + spoke;
      const b = ring * SPOKES + ((spoke + 1) % SPOKES);
      if (ring > 0) indices.push(a, b, a + SPOKES);
      indices.push(b, b + SPOKES, a + SPOKES);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** The faceted rock below: warm soil under the moss, then bands of lavender stone. */
function buildRoots(island: Island, seed: number): BufferGeometry {
  const jitter = createNoise(seed, "root-jitter");
  const corner = (ring: number, spoke: number): [number, number, number] => {
    // Towards the centre, corners share spokes. Otherwise the faces narrow into slivers.
    const shared = ring > ROOT_RINGS * 0.82 ? 6 : ring > ROOT_RINGS * 0.6 ? 3 : 1;
    const wrapped = Math.floor((spoke % ROOT_SPOKES) / shared) * shared;
    const inner = ring > 0 && ring < ROOT_RINGS;
    const angle = ((wrapped + (ring % 2) * 0.5 * shared + (inner ? jitter(ring * 1.7, wrapped * 2.3) * 0.4 * shared : 0)) / ROOT_SPOKES) * Math.PI * 2;
    const reach = ring === ROOT_RINGS ? 0 : 0.985 * (1 - (ring / ROOT_RINGS) ** 1.15);
    const edge = island.edgeAt(angle) - 0.03;
    const [x, z] = [Math.cos(angle) * edge * reach, Math.sin(angle) * edge * reach];
    const y = island.rootAt(x, z);
    // Layers of rock: heights gather into uneven shelves.
    const shelf = Math.round(y / 0.55) * 0.55;
    return [x, ring === 0 ? island.heightAt(x, z) - 0.12 : mix(y, shelf, 0.45 * smoothstep(0.1, 0.4, reach)), z];
  };

  const positions: number[] = [];
  const colors: number[] = [];
  const color = new Color();
  const face = (...points: [number, number, number][]) => {
    const [p, q, r] = points.map((point) => point.join());
    if (p === q || q === r || p === r) return;
    const middle = points.reduce((sum, p) => sum + p[1], 0) / 3;
    const [x, , z] = points[0]!;
    const depth = -middle + jitter(x * 2, z * 2) * 0.22;
    color.copy(palette.clay).lerp(palette.soil, smoothstep(0, 0.7, depth));
    color.lerp(palette.stone, smoothstep(0.75, 1.35, depth));
    color.lerp(palette.paleStone, Math.max(Math.sin(depth * 5.2), 0) * smoothstep(1.2, 1.8, depth) * 0.75);
    color.lerp(palette.deepStone, smoothstep(2.4, 5, depth) * 0.75);
    for (const point of points) {
      positions.push(...point);
      colors.push(color.r, color.g, color.b);
    }
  };
  for (let ring = 0; ring < ROOT_RINGS; ring++) {
    for (let spoke = 0; spoke < ROOT_SPOKES; spoke++) {
      const shift = ring % 2;
      const [a, b] = [corner(ring, spoke), corner(ring, spoke + 1)];
      const [c, d] = [corner(ring + 1, spoke + shift), corner(ring + 1, spoke + 1)];
      if (shift) {
        face(a, b, c);
        face(a, c, corner(ring + 1, spoke));
      } else {
        face(a, b, c);
        face(b, d, c);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new BufferAttribute(new Float32Array(colors), 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function Terrain({ island, occluders, seed }: { island: Island; occluders: readonly Occluder[]; seed: number }) {
  const { materials } = useSceneKit();
  const ground = useMemo(() => buildGround(island, occluders, seed), [island, occluders, seed]);
  const roots = useMemo(() => buildRoots(island, seed), [island, seed]);
  useEffect(
    () => () => {
      ground.dispose();
      roots.dispose();
    },
    [ground, roots],
  );

  return (
    <>
      <mesh geometry={ground} material={materials.solid} castShadow receiveShadow dispose={null} />
      <mesh geometry={roots} material={materials.solid} dispose={null} />
    </>
  );
}
