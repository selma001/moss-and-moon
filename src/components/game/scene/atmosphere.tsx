import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import {
  BackSide,
  Color,
  type DirectionalLight,
  type Fog,
  type Group,
  type HemisphereLight,
  type Mesh,
  type MeshBasicMaterial,
  type PointsMaterial,
  type ShaderMaterial,
  Vector3,
} from "three";
import { createRng } from "@/lib/random";
import { currentSky, lightDirection, setColor } from "./current-sky";

const vertexShader = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 zenith;
  uniform vec3 horizon;
  uniform vec3 glow;
  uniform vec3 body;
  uniform float glowStrength;
  varying vec3 vWorld;
  void main() {
    vec3 dir = normalize(vWorld - cameraPosition);
    vec3 color = mix(horizon, zenith, smoothstep(-0.42, 0.22, dir.y));
    float facing = max(dot(dir, normalize(body - cameraPosition)), 0.0);
    color = mix(color, glow, (pow(facing, 500.0) * 0.55 + pow(facing, 40.0) * 0.3) * glowStrength);
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

const STAR_COUNT = 520;
const WHITE = new Color("#ffffff");
/** Shadows follow the slow sun four times a second. Redrawing them every frame would show no difference. */
const SHADOW_INTERVAL = 0.25;
/** The shadow map covers both islands: its middle lies between them. */
const SHADOW_CENTER = [2.1, 0, -1.65] as const;
const SHADOW_REACH = 9.8;

/** Stars all around, thinning out towards the ground haze. */
function placeStars(): Float32Array {
  const rng = createRng(7, "stars");
  const positions = new Float32Array(STAR_COUNT * 3);
  for (let i = 0; i < STAR_COUNT; i++) {
    const angle = rng.range(0, Math.PI * 2);
    const height = -0.42 + 1.4 * rng.next() ** 1.3;
    const ring = Math.sqrt(1 - Math.min(height * height, 0.98));
    positions.set([Math.cos(angle) * ring * 88, height * 88, Math.sin(angle) * ring * 88], i * 3);
  }
  return positions;
}

/** Sky, sun, moon, stars, fog and lights, all driven by the world clock. */
export function Atmosphere({ shadowMapSize }: { shadowMapSize: number | false }) {
  const heavens = useRef<Group>(null);
  const dome = useRef<ShaderMaterial>(null);
  const fog = useRef<Fog>(null);
  const keyLight = useRef<DirectionalLight>(null);
  const skyLight = useRef<HemisphereLight>(null);
  const sun = useRef<Mesh>(null);
  const moon = useRef<Mesh>(null);
  const stars = useRef<PointsMaterial>(null);

  const shadowAge = useRef(Infinity);

  const starPositions = useMemo(() => placeStars(), []);
  const uniforms = useMemo(
    () => ({
      zenith: { value: new Color() },
      horizon: { value: new Color() },
      glow: { value: new Color() },
      body: { value: new Vector3() },
      glowStrength: { value: 0 },
    }),
    [],
  );

  useFrame(({ camera, gl }, delta) => {
    const sky = currentSky();
    if (!sky || !dome.current || !fog.current || !keyLight.current || !skyLight.current) return;
    if (!sun.current || !moon.current || !stars.current || !heavens.current) return;

    const isDay = sky.sunHeight > 0;

    // The sky travels with the camera, so its edge can never be reached.
    heavens.current.position.copy(camera.position);
    // The arc is low and flat, because the camera mostly looks down past the island.
    sun.current.position.set(sky.sunAcross * 20, sky.sunHeight * 6.5 - 5.5, -34);
    moon.current.position.set(-sky.sunAcross * 20, -sky.sunHeight * 6.5 - 6, -34);
    sun.current.visible = isDay;
    moon.current.visible = !isDay;

    const live = dome.current.uniforms;
    setColor(live.zenith!.value, sky.zenith);
    setColor(live.horizon!.value, sky.horizon);
    setColor(live.glow!.value, sky.light);
    live.body!.value.copy((isDay ? sun : moon).current!.position);
    live.glowStrength!.value = Math.min(sky.lightIntensity, 1) * (1 - sky.cloud * 0.8);
    // Behind clouds the sun and moon fade to a pale disc, then vanish.
    (sun.current.material as MeshBasicMaterial).opacity = Math.max(1 - sky.cloud * 1.2, 0);
    (moon.current.material as MeshBasicMaterial).opacity = Math.max(1 - sky.cloud * 1.2, 0);

    setColor(fog.current.color, sky.horizon);
    // Measured from the middle of the island, so zooming never washes it out.
    const distance = camera.position.length();
    fog.current.near = distance - 2;
    fog.current.far = distance + 48;
    setColor(keyLight.current.color, sky.light);
    keyLight.current.intensity = sky.lightIntensity;
    const [x, y, z] = lightDirection(sky);
    const [cx, cy, cz] = SHADOW_CENTER;
    keyLight.current.position.set(x + cx, y + cy, z + cz);
    keyLight.current.target.position.set(cx, cy, cz);
    keyLight.current.target.updateMatrixWorld();
    // Mostly neutral, so night tints the pastels instead of blacking them out.
    // It also makes up for the light that fades while the sun and moon trade places.
    setColor(skyLight.current.color, sky.horizon).lerp(WHITE, 0.45);
    skyLight.current.intensity = sky.ambientIntensity * 1.7 + (1 - Math.min(sky.lightIntensity, 1)) * 0.55;
    stars.current.opacity = Math.max(sky.night - 0.3, 0) * (1 - sky.cloud);

    shadowAge.current += delta;
    if (shadowAge.current > SHADOW_INTERVAL) {
      shadowAge.current = 0;
      gl.shadowMap.autoUpdate = false;
      gl.shadowMap.needsUpdate = true;
    }
  });

  return (
    <>
      <fog ref={fog} attach="fog" args={["#f5dcc0", 9, 34]} />
      <group ref={heavens}>
      <mesh frustumCulled={false} renderOrder={-2}>
        <sphereGeometry args={[120, 32, 20]} />
        <shaderMaterial
          ref={dome}
          side={BackSide}
          depthWrite={false}
          uniforms={uniforms}
          vertexShader={vertexShader}
          fragmentShader={fragmentShader}
        />
      </mesh>
      <points renderOrder={-1} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[starPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial ref={stars} color="#f8ecdd" size={0.3} transparent opacity={0} depthWrite={false} fog={false} />
      </points>
      </group>
      <mesh ref={sun}>
        <sphereGeometry args={[1.9, 32, 24]} />
        <meshBasicMaterial color="#fff3d6" fog={false} transparent />
      </mesh>
      <mesh ref={moon}>
        <sphereGeometry args={[2.5, 32, 24]} />
        <meshBasicMaterial color="#f6e7c8" fog={false} transparent />
      </mesh>
      <hemisphereLight ref={skyLight} groundColor="#d9c3cf" />
      <directionalLight
        // Shadow maps cannot be resized in place.
        key={String(shadowMapSize)}
        ref={keyLight}
        castShadow={shadowMapSize !== false}
        shadow-mapSize={[shadowMapSize || 512, shadowMapSize || 512]}
        shadow-normalBias={0.05}
        shadow-radius={4}
      >
        <orthographicCamera attach="shadow-camera" args={[-SHADOW_REACH, SHADOW_REACH, SHADOW_REACH, -SHADOW_REACH, 1, 32]} />
      </directionalLight>
    </>
  );
}
