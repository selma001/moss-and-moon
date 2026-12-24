import { CameraControlsImpl } from "@react-three/drei";
import * as THREE from "three";
import { expect, it, vi } from "vitest";
import { createRng } from "@/lib/random";
import { CAMERA, homeDistance, ISLAND_BOUNDS } from "@/game/camera/limits";
import { applyLimits, goHome, keepAboveTreetops } from "./camera-moves";

// The library measures its canvas with this, which Node lacks. No canvas is attached here.
vi.stubGlobal("DOMRect", class {});
CameraControlsImpl.install({ THREE });
const aspect = 16 / 9;

function createRig() {
  const rig = new CameraControlsImpl(new THREE.PerspectiveCamera(CAMERA.fieldOfView, aspect, 0.5, 180));
  rig.smoothTime = 0.28;
  applyLimits(rig, aspect);
  goHome(rig, aspect, false);
  rig.update(0);
  return rig;
}

function run(rig: CameraControlsImpl, seconds: number, each?: () => void) {
  for (let t = 0; t < seconds; t += 1 / 60) {
    keepAboveTreetops(rig);
    rig.update(1 / 60);
    each?.();
  }
}

it("returns to the opening view after zooming all the way in", () => {
  const rig = createRig();
  void rig.dolly(40, true);
  void rig.truck(3, 0, true);
  run(rig, 3);
  expect(rig.distance).toBeCloseTo(CAMERA.minDistance, 1);
  goHome(rig, aspect, true);
  run(rig, 4);
  expect(rig.distance).toBeCloseTo(homeDistance(aspect), 1);
  expect(rig.polarAngle).toBeCloseTo(CAMERA.homePolar, 2);
  expect(rig.azimuthAngle).toBeCloseTo(CAMERA.homeAzimuth, 2);
});

it("stays outside the island and above its base through any mix of moves", () => {
  const rig = createRig();
  const rng = createRng(7, "camera");
  const upTo = (size: number) => (rng.next() * 2 - 1) * size;
  for (let i = 0; i < 400; i++) {
    void rig.rotate(upTo(3), upTo(1.5), true);
    void rig.dolly(upTo(20), true);
    void rig.truck(upTo(4), upTo(4), true);
    if (i % 9 === 0) goHome(rig, aspect, true);
    run(rig, 0.05 + rng.next() * 0.6, () => {
      const { x, y, z } = rig.camera.position;
      expect(y).toBeGreaterThan(CAMERA.focusHeight);
      expect(y > ISLAND_BOUNDS.height || Math.hypot(x, z) > ISLAND_BOUNDS.radius, `move ${i}: ${x}, ${y}, ${z}`).toBe(true);
    });
  }
});
