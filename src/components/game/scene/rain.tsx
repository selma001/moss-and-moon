import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { BufferAttribute, Color, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, type Mesh, ShaderMaterial } from "three";
import { MOONREST } from "@/game/terrain/moonrest";
import { createRng } from "@/lib/random";
import { useSceneKit } from "../assets/scene-kit";
import { currentSky, setColor } from "./current-sky";

/** The shower covers the island and a little sky around it. One drop in nine falls on Moonrest. */
const HEIGHT = 11;
const FLOOR = -3.2;
const RADIUS = 7.6;

const vertexShader = /* glsl */ `
  attribute vec4 drop; // x, z, start, speed
  uniform float time;
  uniform float wind;
  uniform float rain;
  varying float vFade;
  void main() {
    // Each drop loops down its own line, so nothing is computed on the processor.
    float fall = fract(drop.z + time * drop.w);
    vec3 at = vec3(drop.x, ${(FLOOR + HEIGHT).toFixed(1)} - fall * ${HEIGHT.toFixed(1)}, drop.y);
    vec3 along = normalize(vec3(-0.07 * wind, -1.0, 0.03 * wind));
    at += along * position.y * 0.42;
    at.x -= fall * 0.8 * wind;
    vec4 view = viewMatrix * vec4(at, 1.0);
    view.x += position.x * 0.008;
    // Drops arrive a few at a time as the shower builds.
    float present = step(fract(drop.z * 7.31), rain);
    vFade = present * smoothstep(0.0, 0.08, fall) * smoothstep(1.0, 0.86, fall) * (0.5 + 0.5 * position.y);
    gl_Position = projectionMatrix * view;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 tint;
  varying float vFade;
  void main() {
    if (vFade < 0.01) discard;
    gl_FragColor = vec4(tint, vFade * 0.6);
    #include <colorspace_fragment>
  }
`;

const WHITE = new Color("#ffffff");

/** One draw call of falling streaks, moved entirely by the shader. Not drawn at all in dry weather. */
export function Rain({ count }: { count: number }) {
  const mesh = useRef<Mesh>(null);
  const { uniforms: scene } = useSceneKit();

  const geometry = useMemo(() => {
    const rng = createRng(55, "rain");
    const shape = new InstancedBufferGeometry();
    shape.setAttribute("position", new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
    const drops = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const { x, z, radius } = i % 9 === 0 ? { ...MOONREST, radius: MOONREST.radius + 0.4 } : { x: 0, z: 0, radius: RADIUS };
      const [angle, reach] = [rng.range(0, Math.PI * 2), Math.sqrt(rng.next()) * radius];
      drops.set([x + Math.cos(angle) * reach, z + Math.sin(angle) * reach * 0.85, rng.next(), rng.range(0.55, 0.8)], i * 4);
    }
    shape.setAttribute("drop", new InstancedBufferAttribute(drops, 4));
    shape.instanceCount = count;
    return shape;
  }, [count]);
  const material = useMemo(
    () => new ShaderMaterial({ vertexShader, fragmentShader, transparent: true, depthWrite: false, side: DoubleSide, uniforms: { time: scene.time, wind: scene.wind, rain: scene.rain, tint: { value: new Color() } } }),
    [scene],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  useFrame(() => {
    const target = mesh.current;
    if (!target) return;
    target.visible = scene.rain.value > 0.01;
    const sky = target.visible && currentSky();
    if (sky) setColor((target.material as ShaderMaterial).uniforms.tint!.value, sky.horizon).lerp(WHITE, 0.55 - sky.night * 0.25);
  });

  return <mesh ref={mesh} geometry={geometry} material={material} frustumCulled={false} renderOrder={2} visible={false} dispose={null} />;
}
