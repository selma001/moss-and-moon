import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { CatmullRomCurve3, type Group, Mesh, type MeshStandardMaterial, Vector3 } from "three";
import { useSceneKit } from "../assets/scene-kit";

const STEM = [
  [0, -0.05, 0],
  [0.03, 0.25, 0.01],
  [-0.02, 0.5, 0],
  [0.05, 0.74, 0.02],
] as const;

function Leaf({ height, turn, size, color }: { height: number; turn: number; size: number; color: string }) {
  return (
    <group position={[0.01, height, 0]} rotation={[0, turn, 0]}>
      <mesh position={[size * 0.92, size * 0.42, 0]} rotation={[0.15, 0, 0.45]} scale={[size, size * 0.16, size * 0.52]} castShadow>
        <sphereGeometry args={[1, 14, 10]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0} roughness={0.85} />
      </mesh>
    </group>
  );
}

/** The bud always shines a little. */
const BUD_GLOW = 0.25;

function setGlow(group: Group | null, level: number) {
  group?.traverse((node) => {
    if (node instanceof Mesh) (node.material as MeshStandardMaterial).emissiveIntensity = (node.name === "bud" ? BUD_GLOW : 0) + level * 0.35;
  });
}

export function Sprout({ calm }: { calm: boolean }) {
  const group = useRef<Group>(null);
  const stem = useMemo(() => new CatmullRomCurve3(STEM.map(([x, y, z]) => new Vector3(x, y, z))), []);

  const { highlights } = useSceneKit();
  useEffect(() => highlights.attachSurface("sprout", (level) => setGlow(group.current, level)), [highlights]);

  useFrame(({ clock }) => {
    if (!group.current) return;
    const time = calm ? 0 : clock.elapsedTime;
    group.current.rotation.z = Math.sin(time * 1.1) * 0.05;
    group.current.rotation.x = Math.sin(time * 0.8 + 1) * 0.035;
  });

  return (
    <group ref={group}>
      <mesh castShadow>
        <tubeGeometry args={[stem, 20, 0.028, 8]} />
        <meshStandardMaterial color="#5f8768" emissive="#5f8768" emissiveIntensity={0} roughness={0.9} />
      </mesh>
      <Leaf height={0.26} turn={0.35} size={0.24} color="#8fb887" />
      <Leaf height={0.4} turn={3.3} size={0.27} color="#a8c69f" />
      <mesh name="bud" position={[0.05, 0.82, 0.02]} scale={[0.1, 0.13, 0.1]} castShadow>
        <sphereGeometry args={[1, 14, 12]} />
        <meshStandardMaterial color="#e8afaf" emissive="#e8afaf" emissiveIntensity={BUD_GLOW} roughness={0.7} />
      </mesh>
    </group>
  );
}
