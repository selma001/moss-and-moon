import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { BufferAttribute, BufferGeometry, Color, DoubleSide, type Group, type Mesh, MeshBasicMaterial, MeshLambertMaterial, Vector2, Vector3 } from "three";
import { createTapTracker } from "@/game/interaction/tap";
import { aimAtGround } from "@/game/placement/aim";
import { type DecorationId, shapeOf } from "@/game/placement/decorations";
import { type Island, WATER_LEVEL } from "@/game/terrain/island";
import { planner, setView, usePlacementStore } from "@/store/placement-store";
import { useSceneKit } from "../assets/scene-kit";
import { sample, toView } from "./pointer";

const FITS = { body: new Color("#ffffff"), glow: new Color("#3f5f3c"), line: new Color("#f4f7d8") };
const CLASHES = { body: new Color("#f0b4ae"), glow: new Color("#7a2f2f"), line: new Color("#e07f7a") };
const SEGMENTS = 48;

/** Rings from the middle outwards: a faint fill, then a clear line. */
const ROWS = [
  { share: 0, extra: 0, strength: 0.16 },
  { share: 1, extra: -0.01, strength: 0.3 },
  { share: 1, extra: 0, strength: 0.95 },
  { share: 1, extra: 0.045, strength: 0.95 },
  { share: 1, extra: 0.055, strength: 0 },
] as const;

/** A light patch on the ground under the preview, bent to the shape of the land. */
const standingHeight = (island: Island, x: number, z: number) => Math.max(island.heightAt(x, z), WATER_LEVEL);

function layLine(geometry: BufferGeometry, island: Island, x: number, z: number, radius: number) {
  const position = geometry.getAttribute("position") as BufferAttribute;
  for (let i = 0; i <= SEGMENTS; i++) {
    const angle = (i / SEGMENTS) * Math.PI * 2;
    ROWS.forEach(({ share, extra }, row) => {
      const reach = radius * share + extra;
      const [px, pz] = [x + Math.cos(angle) * reach, z + Math.sin(angle) * reach];
      position.setXYZ(i * ROWS.length + row, px, standingHeight(island, px, pz) + 0.03, pz);
    });
  }
  position.needsUpdate = true;
}

function Ghost({ item, island, calm }: { item: DecorationId; island: Island; calm: boolean }) {
  const { models } = useSceneKit();
  const get = useThree((state) => state.get);
  const canvas = useThree((state) => state.gl.domElement);
  const body = useRef<Group>(null);
  const ring = useRef<Mesh>(null);
  /** Where the pointer is, if the plan still has to catch up with it. */
  const pointer = useRef<{ x: number; y: number } | null>(null);

  const line = useMemo(() => {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array((SEGMENTS + 1) * ROWS.length * 3), 3));
    geometry.setAttribute("color", new BufferAttribute(new Float32Array(Array.from({ length: SEGMENTS + 1 }, () => ROWS.map(({ strength }) => [1, 1, 1, strength])).flat(2)), 4));
    const n = ROWS.length;
    geometry.setIndex(Array.from({ length: SEGMENTS * (n - 1) }, (_, q) => {
      const a = Math.floor(q / (n - 1)) * n + (q % (n - 1));
      return [a, a + n, a + 1, a + 1, a + n, a + n + 1];
    }).flat());
    return geometry;
  }, []);
  const surface = useMemo(() => new MeshLambertMaterial({ vertexColors: true, side: DoubleSide, transparent: true, opacity: 0.8 }), []);
  const lineMaterial = useMemo(() => new MeshBasicMaterial({ transparent: true, vertexColors: true, side: DoubleSide, depthWrite: false, depthTest: false }), []);
  useEffect(
    () => () => {
      line.dispose();
      surface.dispose();
      lineMaterial.dispose();
    },
    [line, surface, lineMaterial],
  );

  useEffect(() => {
    const taps = createTapTracker();
    const spot = new Vector2();
    const groundAt = (x: number, y: number) => {
      const { raycaster, camera } = get();
      raycaster.setFromCamera(toView(canvas, x, y, spot), camera);
      const { origin, direction } = raycaster.ray;
      return aimAtGround(island, [origin.x, origin.y, origin.z], [direction.x, direction.y, direction.z]);
    };
    const onPress = (event: PointerEvent) => taps.press(sample(event));
    const onMove = (event: PointerEvent) => {
      taps.move(sample(event));
      if (event.pointerType !== "touch" && event.target === canvas && !taps.isPressed()) pointer.current = { x: event.clientX, y: event.clientY };
    };
    const onRelease = (event: PointerEvent) => {
      if (!taps.release(sample(event))) return;
      const at = groundAt(event.clientX, event.clientY);
      if (at) planner.setDown(...at);
    };
    const onCancel = () => taps.cancel();
    // Follows the mouse at most once per frame, because every step is checked against the island.
    let frame = requestAnimationFrame(function follow() {
      frame = requestAnimationFrame(follow);
      const at = pointer.current && groundAt(pointer.current.x, pointer.current.y);
      pointer.current = null;
      if (at) planner.follow(...at);
    });
    canvas.addEventListener("pointerdown", onPress);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onRelease);
    window.addEventListener("pointercancel", onCancel);
    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener("pointerdown", onPress);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onRelease);
      window.removeEventListener("pointercancel", onCancel);
    };
  }, [canvas, get, island]);

  const radius = Math.max(...shapeOf(item).footprint.map(([right, front, size]) => Math.hypot(right, front) + size)) + 0.05;
  const isNew = useRef(true);
  useFrame(({ clock }, delta) => {
    const { plan } = usePlacementStore.getState();
    const group = body.current;
    if (!plan || !group) return;
    const ease = calm || isNew.current ? 1 : 1 - Math.exp(-22 * Math.min(delta, 0.1));
    isNew.current = false;
    const { position, rotation } = group;
    position.x += (plan.x - position.x) * ease;
    position.z += (plan.z - position.z) * ease;
    rotation.y += (plan.turn - rotation.y) * ease;
    position.y = standingHeight(island, position.x, position.z) + (calm ? 0.02 : 0.03 + Math.sin(clock.elapsedTime * 3) * 0.015);
    layLine(line, island, position.x, position.z, radius);
    const look = plan.verdict.ok ? FITS : CLASHES;
    surfaceLook(group, look.body, look.glow, ease);
    if (ring.current) (ring.current.material as MeshBasicMaterial).color.lerp(look.line, ease);
  });

  return (
    <>
      <group ref={body}>
        {models.get(item).map(({ geometry }, i) => (
          <mesh key={i} geometry={geometry} material={surface} dispose={null} />
        ))}
      </group>
      <mesh ref={ring} geometry={line} material={lineMaterial} frustumCulled={false} renderOrder={-1} dispose={null} />
    </>
  );
}

function surfaceLook(group: Group, body: Color, glow: Color, ease: number) {
  const material = (group.children[0] as Mesh | undefined)?.material as MeshLambertMaterial | undefined;
  material?.color.lerp(body, ease);
  material?.emissive.lerp(glow, ease);
}

const looking = new Vector3();

/** The preview of whatever is being placed. Also tells the planner where the player is looking, so it can suggest a spot. */
export function PlacementGhost({ island, calm }: { island: Island; calm: boolean }) {
  const item = usePlacementStore(({ plan }) => plan?.item);
  useFrame(({ camera, controls }) => {
    if (!controls || !("getTarget" in controls)) return;
    (controls as unknown as { getTarget(out: Vector3): Vector3 }).getTarget(looking);
    setView(looking.x, looking.z, camera.position.x, camera.position.z);
  });
  return item ? <Ghost key={item} item={item} island={island} calm={calm} /> : null;
}

