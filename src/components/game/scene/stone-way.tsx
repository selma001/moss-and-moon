import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { type InstancedMesh, Object3D } from "three";
import type { Island } from "@/game/terrain/island";
import { clamp } from "@/lib/noise";
import { useSceneKit } from "../assets/scene-kit";

const pose = new Object3D();
/** Seconds one stone takes to rise, and how long the next one waits. */
const RISE = 1.4;
const WAIT = 0.28;

/** The floating stones that lead to Moonrest. They rise one after another when the way opens, and are simply there from then on. */
export function StoneWay({ island, isOpen, calm }: { island: Island; isOpen: boolean; calm: boolean }) {
  const mesh = useRef<InstancedMesh>(null);
  const { models, materials, uniforms } = useSceneKit();
  const { stones } = island.crossing;
  const [part] = models.get("float-stone");
  const age = useRef(isOpen ? Infinity : 0);

  useFrame((_, delta) => {
    const target = mesh.current;
    if (!target) return;
    target.visible = isOpen;
    if (!isOpen) {
      age.current = 0;
      return;
    }
    age.current = calm ? Infinity : age.current + Math.min(delta, 0.1);
    stones.forEach(({ x, y, z }, i) => {
      const left = 1 - clamp((age.current - i * WAIT) / RISE);
      const sway = Math.sin(uniforms.time.value * 0.9 + i * 1.3);
      pose.position.set(x, y - 0.012 - left ** 3 * 1.5 + sway * 0.008, z);
      pose.rotation.set(0, i * 2.1, sway * 0.02);
      pose.scale.setScalar(Math.max(1 - left ** 3, 1e-4));
      pose.updateMatrix();
      target.setMatrixAt(i, pose.matrix);
    });
    target.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={mesh} name="stone-way" args={[part!.geometry, materials.crafted, stones.length]} visible={isOpen} receiveShadow frustumCulled={false} dispose={null} />;
}
