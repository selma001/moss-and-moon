import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { AdditiveBlending, BufferAttribute, BufferGeometry, type Points, ShaderMaterial } from "three";
import type { Decoration } from "@/game/placement/decorations";
import type { Island } from "@/game/terrain/island";
import { createRng } from "@/lib/random";
import { useSceneKit } from "../assets/scene-kit";

const EACH = 5;

const vertexShader = /* glsl */ `
  attribute vec4 habit; // two phases, reach, pace
  uniform float time;
  uniform float pixels;
  varying float vLight;
  void main() {
    float t = time * habit.w;
    vec3 at = position + vec3(cos(t + habit.x) * habit.z, sin(t * 1.7 + habit.y) * 0.12, sin(t * 0.8 + habit.x) * habit.z);
    vLight = smoothstep(-0.35, 0.8, sin(time * (0.8 + habit.w) + habit.y));
    vec4 seen = modelViewMatrix * vec4(at, 1.0);
    gl_Position = projectionMatrix * seen;
    gl_PointSize = pixels * 0.075 / -seen.z;
  }
`;
const fragmentShader = /* glsl */ `
  uniform float night;
  varying float vLight;
  void main() {
    float away = length(gl_PointCoord - 0.5) * 2.0;
    float glow = smoothstep(1.0, 0.0, away);
    gl_FragColor = vec4(mix(vec3(0.86, 0.93, 0.45), vec3(1.0, 0.98, 0.8), smoothstep(0.35, 0.0, away)), glow * glow * vLight * night);
    #include <colorspace_fragment>
  }
`;

/** A reward of the journal: a few fireflies around everything the player has placed, after dark. One draw call, moved by the graphics card. */
export function Fireflies({ island, decorations }: { island: Island; decorations: readonly Decoration[] }) {
  const { uniforms } = useSceneKit();
  const points = useRef<Points>(null);
  const geometry = useMemo(() => {
    const count = decorations.length * EACH;
    const [spots, habits] = [new Float32Array(count * 3), new Float32Array(count * 4)];
    decorations.forEach(({ id, x, z }, d) => {
      const rng = createRng(d, `fireflies-${id}`);
      const ground = island.heightAt(x, z);
      for (let i = 0; i < EACH; i++) {
        spots.set([x + rng.range(-0.2, 0.2), ground + rng.range(0.25, 0.85), z + rng.range(-0.2, 0.2)], (d * EACH + i) * 3);
        habits.set([rng.range(0, 6.28), rng.range(0, 6.28), rng.range(0.15, 0.4), rng.range(0.25, 0.6)], (d * EACH + i) * 4);
      }
    });
    const made = new BufferGeometry();
    made.setAttribute("position", new BufferAttribute(spots, 3));
    made.setAttribute("habit", new BufferAttribute(habits, 4));
    return made;
  }, [island, decorations]);
  const material = useMemo(() => new ShaderMaterial({ vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { time: uniforms.time, night: uniforms.night, pixels: { value: 800 } } }), [uniforms]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  useFrame(({ gl }) => {
    const mesh = points.current;
    if (!mesh) return;
    mesh.visible = uniforms.night.value > 0.02;
    (mesh.material as ShaderMaterial).uniforms.pixels!.value = gl.domElement.height * 1.6;
  });

  return <points ref={points} geometry={geometry} material={material} visible={false} frustumCulled={false} renderOrder={4} />;
}
