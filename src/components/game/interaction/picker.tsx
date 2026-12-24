import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Vector2, Vector3 } from "three";
import { pickSizeOf, type WorldObject } from "@/game/interaction/objects";
import { createTapTracker, type PointerSample } from "@/game/interaction/tap";
import type { Island } from "@/game/terrain/island";
import { interaction, useInteractionStore } from "@/store/interaction-store";
import { selectWorld, useWorldStore } from "@/store/world-store";
import { useSceneKit } from "../assets/scene-kit";
import { createPickScene } from "./pick-scene";

const sample = (event: PointerEvent): PointerSample => ({
  pointerId: event.pointerId,
  pointerType: event.pointerType,
  button: event.button,
  x: event.clientX,
  y: event.clientY,
  time: event.timeStamp,
});

function showCursor(canvas: HTMLCanvasElement, isOverObject: boolean) {
  const cursor = isOverObject ? "pointer" : "";
  if (canvas.style.cursor !== cursor) canvas.style.cursor = cursor;
}

/** Position in the canvas, from -1 to 1 on both axes. */
function toView(canvas: HTMLCanvasElement, x: number, y: number, into: Vector2) {
  const { left, top, width, height } = canvas.getBoundingClientRect();
  return into.set(((x - left) / width) * 2 - 1, 1 - ((y - top) / height) * 2);
}

/** Seconds between checks for creatures that wander under the pointer. */
const LOOK_AGAIN = 0.1;

/**
 * Turns pointer events into hovering and selecting. It only listens and never
 * stops an event, so the camera controls keep working exactly as before.
 */
export function Picker({ island, objects, calm }: { island: Island; objects: readonly WorldObject[]; calm: boolean }) {
  const { highlights, whereabouts } = useSceneKit();
  const get = useThree((state) => state.get);
  const canvas = useThree((state) => state.gl.domElement);
  const scene = useMemo(() => createPickScene(island, objects), [island, objects]);
  useEffect(() => () => scene.dispose(), [scene]);

  const taps = useRef(createTapTracker());
  /** Where the mouse rests on the island. Null on touchscreens, which cannot hover. */
  const resting = useRef<{ x: number; y: number } | null>(null);
  const moved = useRef(false);
  const lastEye = useRef(new Vector3());
  const spot = useRef(new Vector2());

  useEffect(() => interaction.register(objects), [objects]);

  useEffect(() => {
    const tracker = taps.current;
    const pickAt = (x: number, y: number) => {
      const { raycaster, camera } = get();
      raycaster.setFromCamera(toView(canvas, x, y, spot.current), camera);
      return scene.pick(raycaster);
    };
    const onMove = (event: PointerEvent) => {
      tracker.move(sample(event));
      if (event.pointerType === "touch") return;
      resting.current = event.target === canvas ? { x: event.clientX, y: event.clientY } : null;
      moved.current = true;
    };
    const onPress = (event: PointerEvent) => tracker.press(sample(event));
    const onRelease = (event: PointerEvent) => {
      moved.current = true;
      if (tracker.release(sample(event))) interaction.select(pickAt(event.clientX, event.clientY));
    };
    const onLeave = () => {
      resting.current = null;
      moved.current = true;
    };
    const onCancel = () => tracker.cancel();

    canvas.addEventListener("pointerdown", onPress);
    canvas.addEventListener("pointerleave", onLeave);
    // A drag may end anywhere, so these listen on the whole window.
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onRelease);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("blur", onCancel);
    return () => {
      canvas.removeEventListener("pointerdown", onPress);
      canvas.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onRelease);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("blur", onCancel);
      interaction.hover(null);
      showCursor(canvas, false);
    };
  }, [canvas, get, scene]);

  const sinceLook = useRef(0);
  const measured = useRef<{ scene: typeof scene; plants: unknown }>(null);

  useFrame(({ camera, raycaster }, delta) => {
    // Plants are as easy to hit as they are large. The list is replaced only when they grow.
    const plants = selectWorld(useWorldStore.getState())?.plants;
    if (plants && (measured.current?.plants !== plants || measured.current.scene !== scene)) {
      measured.current = { scene, plants };
      plants.forEach((plant) => scene.resize(plant.id, pickSizeOf(plant)));
    }
    const { hovered, selected } = useInteractionStore.getState();
    // At most one ray per frame. A gliding camera changes what is under a still mouse, and so does a passing creature.
    sinceLook.current += delta;
    if (sinceLook.current > LOOK_AGAIN) {
      sinceLook.current = 0;
      whereabouts.forEach((at, id) => scene.move(id, at));
      moved.current ||= whereabouts.size > 0 && resting.current !== null;
    }
    if (moved.current || lastEye.current.distanceToSquared(camera.position) > 1e-6) {
      moved.current = false;
      lastEye.current.copy(camera.position);
      const at = taps.current.isPressed() ? null : resting.current;
      if (at) raycaster.setFromCamera(toView(canvas, at.x, at.y, spot.current), camera);
      const id = at && scene.pick(raycaster);
      interaction.hover(id);
      showCursor(canvas, id !== null);
    }
    highlights.update(hovered, selected, delta, calm);
  });

  return null;
}
