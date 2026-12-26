import { Sparkles } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { type InstancedMesh, MeshLambertMaterial, Object3D } from "three";
import { type Island, PLACES } from "@/game/terrain/island";
import { createRng } from "@/lib/random";
import { useSceneKit } from "../assets/scene-kit";
import { blade, blob, merge, paint, place } from "../models/shapes";
import { mossyStone } from "../models/props";
import { currentSky, setColor } from "./current-sky";

const pose = new Object3D();

function buildCloud() {
  const rng = createRng(51, "model-cloud");
  const puffs = [[0, 0, 0, 1], [0.95, -0.12, 0.1, 0.72], [-1, -0.15, 0, 0.75], [0.45, 0.32, -0.2, 0.68], [-0.45, 0.26, 0.15, 0.62], [1.65, -0.28, 0, 0.42], [-1.65, -0.28, 0.1, 0.45]] as const;
  return merge(puffs.map(([x, y, z, r]) => paint(place(blob(r, 3, rng, 0.04), [x, y, z], [0, 0, 0], [1, 0.62, 0.85]), "#f3e4ea", { to: "#ffffff", soft: true })));
}

/** Clouds circle below and beyond the island, so none ever crosses the view of it. */
function placeClouds() {
  const rng = createRng(52, "clouds");
  return Array.from({ length: 17 }, (_, i) => {
    const low = i < 10;
    return {
      angle: (i / (low ? 10 : 7)) * Math.PI * 2 + rng.range(-0.25, 0.25),
      radius: low ? rng.range(10, 17) : rng.range(44, 54),
      y: low ? rng.range(-9.5, -5.5) : rng.range(-15, -3),
      scale: low ? rng.range(1, 1.9) : rng.range(2.6, 4.4),
      speed: rng.range(0.004, 0.009),
    };
  });
}

function Clouds() {
  const mesh = useRef<InstancedMesh>(null);
  const { uniforms } = useSceneKit();
  const geometry = useMemo(() => buildCloud(), []);
  const material = useMemo(() => new MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.92, emissiveIntensity: 0.3 }), []);
  const clouds = useMemo(() => placeClouds(), []);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame(() => {
    const target = mesh.current;
    const sky = currentSky();
    if (!target || !sky) return;
    clouds.forEach(({ angle, radius, y, scale, speed }, i) => {
      const at = angle + uniforms.breeze.value * speed;
      pose.position.set(Math.sin(at) * radius, y, Math.cos(at) * radius);
      pose.rotation.set(0, at, 0);
      pose.scale.setScalar(scale);
      pose.updateMatrix();
      target.setMatrixAt(i, pose.matrix);
    });
    target.instanceMatrix.needsUpdate = true;
    // Clouds take on the colour of the horizon behind them.
    setColor((target.material as MeshLambertMaterial).emissive, sky.horizon);
  });

  return <instancedMesh ref={mesh} args={[geometry, material, clouds.length]} frustumCulled={false} dispose={null} />;
}

/** Tiny islets that bob beside the main one. */
const ISLETS = [
  { x: -8.3, y: -0.9, z: -3.4, scale: 0.75, turn: 0.4 },
  { x: -9.3, y: 0.2, z: -1.6, scale: 0.34, turn: 2 },
  { x: 11.4, y: 1.3, z: -2.1, scale: 0.5, turn: 3.6 },
  { x: 8.1, y: -1.5, z: 4.6, scale: 0.42, turn: 5 },
  { x: -6.8, y: -2.4, z: 5.4, scale: 0.5, turn: 1.2 },
] as const;

function buildIslet() {
  const rng = createRng(53, "model-islet");
  return merge([
    mossyStone(rng, 1, 0.55, 0.35),
    place(mossyStone(rng, 0.78, 1.5, 2), [0, -1.35, 0]),
    place(mossyStone(rng, 0.4, 1.4, 2), [0.1, -2, 0.05]),
    ...Array.from({ length: 22 }, () => {
      const [angle, reach] = [rng.range(0, Math.PI * 2), Math.sqrt(rng.next()) * 0.62];
      return place(paint(blade(rng.range(0.16, 0.3), 0.05, -0.2), "#86ad78", { to: "#b4d094", soft: true }), [Math.cos(angle) * reach, 0.84 - reach * 0.3, Math.sin(angle) * reach * 0.86], [-1.2, angle, 0]);
    }),
  ]);
}

function Islets() {
  const mesh = useRef<InstancedMesh>(null);
  const { uniforms, materials } = useSceneKit();
  const geometry = useMemo(() => buildIslet(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame(() => {
    const target = mesh.current;
    if (!target) return;
    const time = uniforms.time.value;
    ISLETS.forEach(({ x, y, z, scale, turn }, i) => {
      pose.position.set(x, y + Math.sin(time * 0.45 + i * 1.9) * 0.16, z);
      pose.rotation.set(Math.sin(time * 0.3 + i) * 0.04, turn + time * 0.02, 0);
      pose.scale.setScalar(scale);
      pose.updateMatrix();
      target.setMatrixAt(i, pose.matrix);
    });
    target.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={mesh} args={[geometry, materials.solid, ISLETS.length]} frustumCulled={false} dispose={null} />;
}

/** Petals let go of the blossom tree and spiral down. */
function Petals({ island, count }: { island: Island; count: number }) {
  const mesh = useRef<InstancedMesh>(null);
  const { uniforms, materials } = useSceneKit();
  const geometry = useMemo(() => paint(blade(0.085, 0.07, 0.35), "#f6c9cb", { to: "#fde6df", soft: true }), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const petals = useMemo(() => {
    const rng = createRng(54, "petals");
    return Array.from({ length: count }, () => ({
      angle: rng.range(0, Math.PI * 2), reach: rng.range(0.5, 1.6), offset: rng.next(), speed: rng.range(0.055, 0.09), spin: rng.range(0.8, 2),
    }));
  }, [count]);
  const ground = useMemo(() => island.heightAt(PLACES.blossomTree.x, PLACES.blossomTree.z), [island]);

  useFrame(() => {
    const target = mesh.current;
    if (!target) return;
    const [time, wind] = [uniforms.breeze.value, uniforms.wind.value];
    petals.forEach(({ angle, reach, offset, speed, spin }, i) => {
      const fall = (offset + time * speed) % 1;
      const drift = reach + fall * 0.9;
      const swirl = angle + fall * 2.2;
      pose.position.set(
        PLACES.blossomTree.x + Math.cos(swirl) * drift - fall * 0.8 * wind,
        ground + 2.5 - fall * 3.1,
        PLACES.blossomTree.z + Math.sin(swirl) * drift + fall * 0.5,
      );
      pose.rotation.set(time * spin + i, angle + time * spin * 0.6, 0);
      // Shrinks in and out, so petals never pop.
      pose.scale.setScalar(Math.min(fall * 8, (1 - fall) * 5, 1));
      pose.updateMatrix();
      target.setMatrixAt(i, pose.matrix);
    });
    target.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={mesh} args={[geometry, materials.canopy, count]} frustumCulled={false} dispose={null} />;
}

const PUFFS = 12;

function ChimneySmoke({ island }: { island: Island }) {
  const mesh = useRef<InstancedMesh>(null);
  const { uniforms } = useSceneKit();
  const { cottage } = PLACES;
  const base = useMemo(() => {
    // Top of the chimney in cottage space, turned and scaled as the layout places it.
    const [x, z] = [0.42 * 1.22, -0.42 * 1.22];
    const [cos, sin] = [Math.cos(cottage.turn), Math.sin(cottage.turn)];
    return [cottage.x + x * cos + z * sin, island.heightAt(cottage.x, cottage.z) + 2.42 * 1.22, cottage.z - x * sin + z * cos] as const;
  }, [island, cottage]);

  useFrame(() => {
    const target = mesh.current;
    if (!target) return;
    for (let i = 0; i < PUFFS; i++) {
      const rise = (i / PUFFS + uniforms.time.value * 0.075) % 1;
      pose.position.set(base[0] + rise * rise * 0.7 * uniforms.wind.value + Math.sin(rise * 7 + i) * 0.05, base[1] + rise * 1.35, base[2] - rise * 0.15);
      pose.rotation.set(0, i, 0);
      pose.scale.setScalar(0.2 * Math.sin(Math.PI * Math.min(rise * 0.92 + 0.08, 1)) ** 0.7 * (0.5 + rise * 0.9));
      pose.updateMatrix();
      target.setMatrixAt(i, pose.matrix);
    }
    target.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, PUFFS]} frustumCulled={false}>
      <icosahedronGeometry args={[1, 2]} />
      <meshBasicMaterial color="#fbf1ea" transparent opacity={0.2} depthWrite={false} />
    </instancedMesh>
  );
}

/** Everything that moves by itself: clouds, islets, petals, smoke and motes of light. */
export function Drifting({ island, petals, motes, calm }: { island: Island; petals: number; motes: number; calm: boolean }) {
  return (
    <>
      <Clouds />
      <Islets />
      <Petals key={petals} island={island} count={petals} />
      <ChimneySmoke island={island} />
      <Sparkles key={motes} count={motes} position={[0, 1.7, 0]} scale={[10.5, 2, 8.4]} size={4} speed={calm ? 0 : 0.22} opacity={0.8} color="#fff0c4" />
    </>
  );
}
