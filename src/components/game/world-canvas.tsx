import { PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { type RefObject, useRef } from "react";
import { CAMERA } from "@/game/camera/limits";
import { lowerTier, QUALITY_PROFILES } from "@/game/quality/quality";
import { selectTier, useSettingsStore } from "@/store/settings-store";
import { selectWorld, useWorldStore } from "@/store/world-store";
import { SceneKitProvider } from "./assets/scene-kit";
import { Atmosphere } from "./scene/atmosphere";
import { type CameraRig, CameraRigControls } from "./scene/camera-rig";
import { IslandScene } from "./scene/island";
import { useCalmMotion } from "./use-calm-motion";

function FirstFrame({ onDrawn }: { onDrawn: () => void }) {
  const frames = useRef(0);
  useFrame(() => {
    // The callback runs before drawing, so the second call means one frame is on screen.
    if (++frames.current === 2) onDrawn();
  });
  return null;
}

function stepDownWhenSlow() {
  const { quality, autoTier, setAutoTier } = useSettingsStore.getState();
  if (quality === "auto") setAutoTier(lowerTier(autoTier));
}

export function WorldCanvas({ rigRef, onDrawn }: { rigRef: RefObject<CameraRig | null>; onDrawn: () => void }) {
  const profile = QUALITY_PROFILES[useSettingsStore(selectTier)];
  const seed = useWorldStore((state) => selectWorld(state)?.seed ?? 0);
  const calm = useCalmMotion();

  return (
    <Canvas
      className="!absolute inset-0 cursor-grab touch-none active:cursor-grabbing"
      role="img"
      aria-label="A small floating island with a wooden cottage, a stream running into a pond, a waterfall, and a pink blossom tree on a hill"
      dpr={[1, profile.maxPixelRatio]}
      shadows="percentage"
      // No tone mapping: filmic curves darken and shift the pastel palette.
      flat
      camera={{ fov: CAMERA.fieldOfView, near: 0.5, far: 180 }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
    >
      <PerformanceMonitor bounds={() => [42, 1000]} onDecline={stepDownWhenSlow} />
      <CameraRigControls rigRef={rigRef} calm={calm} />
      <Atmosphere shadowMapSize={profile.shadowMapSize} />
      <SceneKitProvider>
        <IslandScene seed={seed} profile={profile} calm={calm} />
      </SceneKitProvider>
      <FirstFrame onDrawn={onDrawn} />
    </Canvas>
  );
}
