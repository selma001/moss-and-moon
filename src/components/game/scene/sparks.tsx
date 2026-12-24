import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { AdditiveBlending, BufferAttribute, BufferGeometry, type Points, ShaderMaterial, Vector3 } from "three";
import type { Island } from "@/game/terrain/island";
import { createRng } from "@/lib/random";
import { useInteractionStore } from "@/store/interaction-store";
import { selectWorld, useWorldStore } from "@/store/world-store";

const COUNT = 26;
const SECONDS = 1.1;

const vertexShader = /* glsl */ `
  attribute vec4 flight; // direction, and how large and how late
  uniform float age;
  uniform vec3 origin;
  uniform float reach;
  uniform float pixels;
  varying float vFade;
  void main() {
    float t = clamp((age - flight.w * 0.25) / 0.75, 0.0, 1.0);
    float out_ = 1.0 - pow(1.0 - t, 2.5);
    vec3 at = origin + vec3(flight.x * reach * (0.6 + 0.6 * out_), 0.08 + flight.y * out_ * 0.75, flight.z * reach * (0.6 + 0.6 * out_));
    vFade = sin(3.1416 * t);
    vec4 seen = modelViewMatrix * vec4(at, 1.0);
    gl_Position = projectionMatrix * seen;
    gl_PointSize = pixels * (0.055 + 0.05 * flight.w) * vFade / -seen.z;
  }
`;
const fragmentShader = /* glsl */ `
  varying float vFade;
  void main() {
    vec2 p = abs(gl_PointCoord - 0.5) * 2.0;
    // A soft star with four points.
    float star = max(0.0, 1.0 - (p.x + p.y)) + max(0.0, 0.35 - p.x * p.y * 9.0) * max(0.0, 1.0 - max(p.x, p.y));
    gl_FragColor = vec4(vec3(1.0, 0.9, 0.62), star * vFade);
    #include <colorspace_fragment>
  }
`;

/** Bright specks that rise where something was just gathered or placed. Nothing is drawn in between. */
export function Sparks({ island, calm }: { island: Island; calm: boolean }) {
  const points = useRef<Points>(null);
  const age = useRef(1);
  const geometry = useMemo(() => {
    const rng = createRng(12, "sparks");
    const flights = new Float32Array(COUNT * 4);
    for (let i = 0; i < COUNT; i++) {
      const angle = (i / COUNT) * Math.PI * 2 + rng.range(-0.2, 0.2);
      const out = Math.sqrt(rng.next());
      flights.set([Math.cos(angle) * out, rng.range(0.3, 1), Math.sin(angle) * out, rng.next()], i * 4);
    }
    const made = new BufferGeometry();
    made.setAttribute("position", new BufferAttribute(new Float32Array(COUNT * 3), 3));
    made.setAttribute("flight", new BufferAttribute(flights, 4));
    return made;
  }, []);
  const material = useMemo(
    () => new ShaderMaterial({ vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { age: { value: 1 }, origin: { value: new Vector3() }, reach: { value: 0.4 }, pixels: { value: 800 } } }),
    [],
  );
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useEffect(() => {
    if (calm) return;
    const burst = (x: number, z: number, reach: number) => {
      const { uniforms } = points.current?.material as ShaderMaterial;
      (uniforms.origin!.value as Vector3).set(x, island.heightAt(x, z), z);
      uniforms.reach!.value = reach;
      age.current = 0;
    };
    const stopGathering = useInteractionStore.subscribe(({ note, selected }, before) => {
      const outline = selected?.outlines[0];
      if (!outline || note === before.note || note?.tone !== "gathered") return;
      const x = outline.reduce((sum, [px]) => sum + px, 0) / outline.length;
      const z = outline.reduce((sum, [, pz]) => sum + pz, 0) / outline.length;
      burst(x, z, Math.min(Math.hypot(outline[0]![0] - x, outline[0]![1] - z), 1.1));
    });
    const stopPlacing = useWorldStore.subscribe((state, before) => {
      const [now, then] = [selectWorld(state)?.decorations, selectWorld(before)?.decorations];
      const added = now?.at(-1);
      if (now && then && added && now.length === then.length + 1) burst(added.x, added.z, 0.45);
    });
    return () => {
      stopGathering();
      stopPlacing();
    };
  }, [calm, island]);

  useFrame(({ gl }, delta) => {
    const mesh = points.current;
    if (!mesh || (age.current >= 1 && !mesh.visible)) return;
    age.current = Math.min(age.current + Math.min(delta, 0.1) / SECONDS, 1);
    mesh.visible = age.current < 1;
    const { uniforms } = mesh.material as ShaderMaterial;
    uniforms.age!.value = age.current;
    uniforms.pixels!.value = gl.domElement.height * 1.6;
  });

  return <points ref={points} geometry={geometry} material={material} visible={false} frustumCulled={false} renderOrder={4} />;
}
