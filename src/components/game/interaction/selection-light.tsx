import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { BufferAttribute, BufferGeometry, DoubleSide, MathUtils, type Mesh, ShaderMaterial, Vector3 } from "three";
import type { WorldObject } from "@/game/interaction/objects";
import { type Island, WATER_LEVEL } from "@/game/terrain/island";
import { useInteractionStore } from "@/store/interaction-store";
import { useSceneKit } from "../assets/scene-kit";

const vertexShader = /* glsl */ `
  attribute vec3 band; // how far out on the ground, how far up, position along the line
  uniform float reveal;
  varying vec3 vBand;
  void main() {
    vBand = band;
    vec3 at = position;
    at.y += band.y * 0.34 * reveal;
    vec4 seen = modelViewMatrix * vec4(at, 1.0);
    gl_Position = projectionMatrix * seen;
    // Compared by depth as if slightly nearer, so blades of grass do not hide it but walls and trees do.
    vec4 nearer = projectionMatrix * vec4(seen.xyz * (1.0 - 0.3 / length(seen.xyz)), 1.0);
    gl_Position.z = nearer.z / nearer.w * gl_Position.w;
  }
`;

const fragmentShader = /* glsl */ `
  uniform float time;
  uniform float reveal;
  uniform float night;
  varying vec3 vBand;
  void main() {
    // A ribbon on the ground, a soft spill around it, and a veil of light that fades upwards.
    float spill = pow(1.0 - vBand.x, 2.0) * 0.5;
    float veil = pow(1.0 - vBand.y, 1.6) * 0.5;
    float ribbon = smoothstep(0.34, 0.1, vBand.x + vBand.y);
    // Beads of light drift slowly around it.
    float bead = pow(0.5 + 0.5 * cos(vBand.z * 6.2832 - time * 0.9), 6.0);
    float alpha = (vBand.x > 0.0 ? spill : veil) * (0.65 + 0.6 * bead) + ribbon * (0.6 + 0.4 * bead);
    vec3 color = mix(vec3(1.0, 0.86, 0.52), vec3(1.0, 0.97, 0.84), clamp(ribbon * 0.55 + bead * 0.45, 0.0, 1.0));
    gl_FragColor = vec4(color, min(alpha, 1.0) * reveal * mix(0.95, 0.6, night));
    #include <colorspace_fragment>
  }
`;

const revealOf = (band: Mesh) => (band.material as ShaderMaterial).uniforms.reveal as { value: number };

/** Rows across the band: outer ground, the line itself, and up to the top of the veil. */
const ROWS = [
  { out: 1, up: 0 },
  { out: 0.4, up: 0 },
  { out: 0, up: 0 },
  { out: 0, up: 0.35 },
  { out: 0, up: 1 },
] as const;
const SPILL = 0.16;

/** A band of light that follows the ground around an object. */
function buildBand(island: Island, { outlines: given }: WorldObject, at?: Vector3): BufferGeometry {
  const outlines = at ? given.map((outline) => outline.map(([x, z]) => [x + at.x, z + at.z] as const)) : given;
  const positions: number[] = [];
  const bands: number[] = [];
  const indices: number[] = [];
  for (const outline of outlines) {
    const start = positions.length / 3;
    const count = outline.length;
    const [cx, cz] = [outline.reduce((sum, [x]) => sum + x, 0) / count, outline.reduce((sum, [, z]) => sum + z, 0) / count];
    let length = 0;
    const along = outline.map(([x, z], i) => {
      const [px, pz] = outline[Math.max(i - 1, 0)]!;
      return (length += Math.hypot(x - px, z - pz));
    });
    // Whole waves only, so the drifting light has no seam.
    const waves = Math.max(Math.round(length / 1.4), 2);
    for (let i = 0; i <= count; i++) {
      const [x, z] = outline[i % count]!;
      const distance = Math.hypot(x - cx, z - cz) || 1;
      const wave = i === count ? waves : (along[i]! / length) * waves * ((count - 1) / count);
      for (const { out, up } of ROWS) {
        const [px, pz] = [x + ((x - cx) / distance) * out * SPILL, z + ((z - cz) / distance) * out * SPILL];
        positions.push(px, Math.max(island.heightAt(px, pz), WATER_LEVEL) + 0.035, pz);
        bands.push(out, up, wave);
      }
      if (i === count) break;
      for (let row = 0; row < ROWS.length - 1; row++) {
        const a = start + i * ROWS.length + row;
        const b = a + ROWS.length;
        indices.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("band", new BufferAttribute(new Float32Array(bands), 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * The light around the selected object. Two bands take turns, so one can fade
 * out while the other fades in. Neither is drawn while nothing is selected.
 */
export function SelectionLight({ island, calm }: { island: Island; calm: boolean }) {
  const bands = useRef<[Mesh | null, Mesh | null]>([null, null]);
  const active = useRef<0 | 1>(0);
  const { uniforms: scene, whereabouts } = useSceneKit();
  /** Where the light was last laid around something that moves. */
  const laid = useRef(new Vector3());
  // Built here rather than in JSX: React Three Fiber would copy the uniforms, and the shared time and night would stand still.
  const materials = useMemo(
    () =>
      [0, 1].map(
        () => new ShaderMaterial({ vertexShader, fragmentShader, transparent: true, depthWrite: false, side: DoubleSide, uniforms: { time: scene.time, night: scene.night, reveal: { value: 0 } } }),
      ),
    [scene],
  );
  useEffect(() => () => materials.forEach((material) => material.dispose()), [materials]);

  useEffect(() => {
    const drawn = bands.current;
    const unsubscribe = useInteractionStore.subscribe(({ selected }, before) => {
      if (!selected || selected === before.selected) return;
      active.current = active.current === 0 ? 1 : 0;
      const band = drawn[active.current];
      if (!band) return;
      band.geometry.dispose();
      const at = whereabouts.get(selected.id);
      if (at) laid.current.copy(at);
      band.geometry = buildBand(island, selected, at);
      revealOf(band).value = 0;
    });
    return () => {
      unsubscribe();
      drawn.forEach((band) => band?.geometry.dispose());
    };
  }, [island, whereabouts]);

  useFrame((_, delta) => {
    const { selected } = useInteractionStore.getState();
    const isSelected = selected !== null;
    const at = selected ? whereabouts.get(selected.id) : undefined;
    const lit = bands.current[active.current];
    // A creature takes its light along.
    if (selected && at && lit && laid.current.distanceToSquared(at) > 0.0006) {
      laid.current.copy(at);
      lit.geometry.dispose();
      lit.geometry = buildBand(island, selected, at);
    }
    bands.current.forEach((band, i) => {
      if (!band) return;
      const reveal = revealOf(band);
      const target = isSelected && i === active.current ? 1 : 0;
      reveal.value = calm ? target : MathUtils.damp(reveal.value, target, target ? 6 : 10, Math.min(delta, 0.1));
      band.visible = reveal.value > 0.01;
    });
  });

  return materials.map((material, i) => <mesh key={i} ref={(mesh) => void (bands.current[i] = mesh)} material={material} visible={false} renderOrder={2} />);
}
