import { CameraControls, CameraControlsImpl } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { type RefObject, useEffect, useRef } from "react";
import { homeDistance } from "@/game/camera/limits";
import { applyLimits, goHome, keepAboveTreetops } from "./camera-moves";

export type CameraRig = CameraControls;

const { ACTION } = CameraControlsImpl;
/** Panning slides across the ground, never up or down. */
const MOUSE = { left: ACTION.ROTATE, right: ACTION.SCREEN_PAN, middle: ACTION.SCREEN_PAN, wheel: ACTION.DOLLY } as const;
const TOUCH = {
  one: ACTION.TOUCH_ROTATE,
  // Documented and supported by camera-controls 3, but missing from its type for two fingers.
  two: ACTION.TOUCH_DOLLY_SCREEN_PAN as number as typeof ACTION.TOUCH_DOLLY_TRUCK,
  three: ACTION.TOUCH_SCREEN_PAN,
} as const;

const KEYS: Record<string, (rig: CameraRig) => void> = {
  ArrowLeft: (rig) => void rig.rotate(-0.25, 0, true),
  ArrowRight: (rig) => void rig.rotate(0.25, 0, true),
  ArrowUp: (rig) => void rig.rotate(0, -0.12, true),
  ArrowDown: (rig) => void rig.rotate(0, 0.12, true),
  "+": (rig) => void rig.dolly(2, true),
  "=": (rig) => void rig.dolly(2, true),
  "-": (rig) => void rig.dolly(-2, true),
};

export function CameraRigControls({ rigRef, calm }: { rigRef: RefObject<CameraRig | null>; calm: boolean }) {
  const aspect = useThree((state) => state.size.width / state.size.height);

  const framedAspect = useRef<number | null>(null);

  useEffect(() => {
    const rig = rigRef.current;
    if (!rig) return;
    applyLimits(rig, aspect);
    // A resized window keeps the player's view and only adjusts how far back it stands.
    if (framedAspect.current === null) goHome(rig, aspect, false);
    else void rig.dollyTo((rig.distance * homeDistance(aspect)) / homeDistance(framedAspect.current), false);
    framedAspect.current = aspect;
  }, [rigRef, aspect]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const rig = rigRef.current;
      // Leave the keys alone while a dialog, a field or a browser shortcut wants them.
      if (!rig || event.ctrlKey || event.metaKey || event.altKey || document.querySelector("dialog[open]")) return;
      if (event.target instanceof HTMLElement && event.target.closest("input, textarea, select")) return;
      const act = KEYS[event.key];
      if (!act) return;
      event.preventDefault();
      act(rig);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [rigRef]);

  // Runs before the controls update. Zooming in lifts the camera over the treetops.
  useFrame(() => {
    if (rigRef.current) keepAboveTreetops(rigRef.current);
  }, -2);

  return (
    <CameraControls
      ref={rigRef}
      makeDefault
      smoothTime={calm ? 0.05 : 0.28}
      draggingSmoothTime={calm ? 0.02 : 0.12}
      azimuthRotateSpeed={0.7}
      polarRotateSpeed={0.6}
      dollySpeed={0.6}
      truckSpeed={1.4}
      mouseButtons={MOUSE}
      touches={TOUCH}
    />
  );
}
