import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { BufferAttribute, BufferGeometry, Color, DoubleSide, type Mesh, ShaderMaterial, Vector3 } from "three";
import { type Island, PLACES, WATER_LEVEL } from "@/game/terrain/island";
import { useSceneKit } from "../assets/scene-kit";
import { currentSky, lightDirection, setColor } from "./current-sky";

const vertexShader = /* glsl */ `
  attribute vec4 flow; // shore distance (0 at the bank), across, along, speed
  attribute float fade;
  varying vec4 vFlow;
  varying float vFade;
  varying vec3 vWorld;
  void main() {
    vFlow = flow;
    vFade = fade;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragmentShader = /* glsl */ `
  uniform float time;
  uniform vec3 skyColor;
  uniform vec3 lightColor;
  uniform vec3 lightFrom;
  uniform vec3 ambient;
  uniform float rain;
  uniform vec3 glint; // hover glow of the pond, the stream and the waterfall
  varying vec4 vFlow;
  varying float vFade;
  varying vec3 vWorld;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }

  void main() {
    float shore = vFlow.x;
    float speed = vFlow.w;
    float falling = step(1.5, speed);
    // The pond drifts in place. Streams and the waterfall slide along their course.
    vec2 still = vWorld.xz * 2.4;
    vec2 moving = vec2(vFlow.y * 2.2, vFlow.z * 3.0 - time * speed * 1.6);
    vec2 p = speed > 0.01 ? moving : still;
    float drift = time * 0.22;
    float a = noise(p + vec2(drift, drift * 0.7));
    float b = noise(p * 1.9 - vec2(drift * 0.8, -drift) + 7.0);
    vec3 normal = normalize(vec3((a - 0.5) * 0.5, 1.0, (b - 0.5) * 0.5));

    vec3 view = normalize(cameraPosition - vWorld);
    float glancing = pow(1.0 - max(dot(normal, view), 0.0), 3.0);
    vec3 body = mix(vec3(0.42, 0.72, 0.68), vec3(0.12, 0.37, 0.45), smoothstep(0.0, 0.75, shore)) * ambient;
    vec3 color = mix(body, skyColor, clamp(0.1 + glancing * 0.7, 0.0, 0.8));

    // Soft bands of light, then small glints where the surface tips towards the light.
    float bands = smoothstep(0.47, 0.5, abs(a - b) + 0.36) * smoothstep(0.62, 0.52, a);
    color += lightColor * bands * 0.07;
    vec3 halfway = normalize(normalize(lightFrom) + view);
    color += lightColor * pow(max(dot(normal, halfway), 0.0), 150.0) * 0.9;

    // Foam hugs the banks and breaks into ripples that fade inwards.
    float edge = smoothstep(0.13, 0.03, shore + (a - 0.5) * 0.1);
    float ripple = smoothstep(0.86, 1.0, sin(shore * 34.0 + time * 1.1 + a * 3.0)) * smoothstep(0.42, 0.1, shore) * step(speed, 0.01);
    float streaks = smoothstep(0.62, 0.85, noise(vec2(vFlow.y * 7.0, vFlow.z * 1.6 - time * speed * 1.7))) * smoothstep(0.0, 0.5, speed);
    float foam = clamp(edge * 0.55 + ripple * 0.28 + streaks * mix(0.35, 0.8, falling), 0.0, 1.0);
    color = mix(color, vec3(0.93, 0.97, 0.95) * ambient, foam);

    // Raindrops open small rings, one after another in each cell of the surface.
    if (rain > 0.01 && speed < 1.0) {
      vec2 cell = vWorld.xz * 2.8;
      vec2 id = floor(cell);
      float seed = hash(id);
      float age = fract(time * (0.7 + seed * 0.5) + seed * 9.0);
      vec2 middle = 0.5 + (vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5) * 0.4;
      float away = length(fract(cell) - middle);
      color += vec3(0.5, 0.55, 0.55) * ambient * smoothstep(0.035, 0.0, abs(away - age * 0.3)) * (1.0 - age) * step(seed, rain) * 0.8;
    }

    float lit = speed < 0.01 ? glint.x : mix(glint.y, glint.z, falling);
    color += lit * vec3(0.14, 0.15, 0.12) * (0.75 + a * 0.5);

    float alpha = mix(0.72, 0.93, smoothstep(0.0, 0.6, shore)) + foam * 0.2;
    // The waterfall thins into mist before it ends.
    alpha *= mix(1.0, smoothstep(0.0, 0.55, vFade + (noise(vec2(vFlow.y * 6.0, vFlow.z * 1.5 - time * 2.4)) - 0.5) * 0.7), falling);
    gl_FragColor = vec4(color, clamp(alpha, 0.0, 1.0) * smoothstep(0.0, 0.2, vFade));
    #include <colorspace_fragment>
  }
`;

const WHITE = new Color("#ffffff");
const ACROSS = [-1.25, -0.7, 0, 0.7, 1.25] as const;

/** Pond, streams and waterfall as one mesh, so all the water is one draw call. */
function buildWater(island: Island): BufferGeometry {
  const positions: number[] = [];
  const flows: number[] = [];
  const fades: number[] = [];
  const indices: number[] = [];
  const vertex = (at: readonly [number, number, number], flow: readonly [number, number, number, number], fade: number) => {
    positions.push(...at);
    flows.push(...flow);
    fades.push(fade);
  };
  const grid = (start: number, rows: number, columns: number) => {
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < columns - 1; c++) {
        const a = start + r * columns + c;
        indices.push(a, a + columns, a + 1, a + 1, a + columns, a + columns + 1);
      }
    }
  };

  const [rings, spokes] = [16, 72];
  const { pond } = PLACES;
  for (let spoke = 0; spoke <= spokes; spoke++) {
    const angle = (spoke / spokes) * Math.PI * 2;
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
    // Reach grows evenly with distance along any one direction.
    const shoreline = 1 / island.pondReachAt(pond.x + dx, pond.z + dz);
    for (let ring = 0; ring < rings; ring++) {
      const reach = (ring / (rings - 1)) * 1.07;
      vertex([pond.x + dx * shoreline * reach, WATER_LEVEL, pond.z + dz * shoreline * reach], [Math.max(1 - reach, 0), 0, 0, 0], 1);
    }
  }
  grid(0, spokes + 1, rings);

  for (const stream of island.streams) {
    const start = positions.length / 3;
    let along = 0;
    stream.forEach((point, i) => {
      const [before, after] = [stream[Math.max(i - 1, 0)]!, stream[Math.min(i + 1, stream.length - 1)]!];
      const length = Math.hypot(after.x - before.x, after.z - before.z);
      const [tx, tz] = [(after.x - before.x) / length, (after.z - before.z) / length];
      if (i > 0) along += Math.hypot(point.x - before.x, point.z - before.z);
      const inPond = island.pondReachAt(point.x, point.z);
      const fade = Math.min(Math.max((inPond - 0.84) * 4.5, 0), 1);
      for (const a of ACROSS) {
        vertex([point.x - tz * a * point.halfWidth, point.level, point.z + tx * a * point.halfWidth], [Math.max(1 - Math.abs(a), 0) * 0.6, a, along, 0.55], fade);
      }
    });
    grid(start, stream.length, ACROSS.length);
  }

  // The outflow leaves the coast and falls, spreading as it goes.
  const outflow = island.streams[1];
  const [last, previous] = [outflow.at(-1)!, outflow.at(-2)!];
  const length = Math.hypot(last.x - previous.x, last.z - previous.z);
  const [tx, tz] = [(last.x - previous.x) / length, (last.z - previous.z) / length];
  const start = positions.length / 3;
  const drops = 18;
  for (let i = 0; i < drops; i++) {
    const s = i / (drops - 1);
    const out = s === 0 ? 0 : 0.16 + 0.42 * s ** 0.55;
    const width = last.halfWidth * (1 + s * 0.55);
    for (const a of ACROSS) {
      // Bowed outwards, so the fall has body when seen from the side.
      const bow = s === 0 ? 0 : (1 - a * a * 0.64) * 0.14;
      vertex(
        [last.x + tx * (out + bow) - tz * a * width, last.level - 0.02 * Math.min(i, 1) - 3.6 * s ** 1.6, last.z + tz * (out + bow) + tx * a * width],
        [Math.max(1 - Math.abs(a), 0) * 0.6, a, s * 3.4, i === 0 ? 0.55 : 1.9],
        1 - s,
      );
    }
  }
  grid(start, drops, ACROSS.length);

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("flow", new BufferAttribute(new Float32Array(flows), 4));
  geometry.setAttribute("fade", new BufferAttribute(new Float32Array(fades), 1));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

export function Water({ island }: { island: Island }) {
  const mesh = useRef<Mesh>(null);
  const haze = useRef(new Color());
  const { uniforms: scene, highlights } = useSceneKit();
  const geometry = useMemo(() => buildWater(island), [island]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  // Built here rather than in JSX: React Three Fiber would copy the uniforms, and the shared time would stand still.
  const material = useMemo(
    () => new ShaderMaterial({ vertexShader, fragmentShader, transparent: true, depthWrite: false, side: DoubleSide, uniforms: {
      time: scene.time,
      rain: scene.rain,
      skyColor: { value: new Color() },
      lightColor: { value: new Color() },
      lightFrom: { value: new Vector3() },
      ambient: { value: new Color() },
      glint: { value: new Vector3() },
    } }),
    [scene],
  );
  useEffect(() => () => material.dispose(), [material]);


  useEffect(() => {
    const glow = (axis: 0 | 1 | 2) => (level: number) => {
      (mesh.current?.material as ShaderMaterial | undefined)?.uniforms.glint?.value.setComponent(axis, level);
    };
    const detach = [highlights.attachSurface("pond", glow(0)), highlights.attachSurface("stream", glow(1)), highlights.attachSurface("waterfall", glow(2))];
    return () => detach.forEach((stop) => stop());
  }, [highlights]);

  useFrame(() => {
    const sky = currentSky();
    const live = (mesh.current?.material as ShaderMaterial | undefined)?.uniforms;
    if (!sky || !live) return;
    // By night the surface picks up the brighter haze around the moon.
    setColor(live.skyColor!.value, sky.zenith).lerp(setColor(haze.current, sky.horizon), sky.night).lerp(WHITE, 0.25);
    setColor(live.lightColor!.value, sky.light).multiplyScalar(Math.min(sky.lightIntensity, 1));
    live.lightFrom!.value.set(...lightDirection(sky));
    // Kept close to neutral: a pink sky multiplied over teal water turns to mud.
    setColor(live.ambient!.value, sky.horizon).lerp(WHITE, 0.6 * (1 - sky.night)).multiplyScalar(1 + sky.night * 0.9);
  });

  return <mesh ref={mesh} geometry={geometry} material={material} renderOrder={1} />;
}
