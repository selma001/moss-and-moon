import type { CameraControlsImpl } from "@react-three/drei";
import { Box3, Spherical, Vector3 } from "three";
import { CAMERA, homeDistance, maxDistance, maxPolarAt } from "@/game/camera/limits";

const { focusRadius: reach, focusHeight } = CAMERA;
/** The square that fits inside the focus circle. */
const FOCUS_AREA = new Box3(
  new Vector3(-reach * Math.SQRT1_2, focusHeight, -reach * Math.SQRT1_2),
  new Vector3(reach * Math.SQRT1_2, focusHeight, reach * Math.SQRT1_2),
);

const heading = new Spherical();

export function applyLimits(rig: CameraControlsImpl, aspect: number) {
  rig.setBoundary(FOCUS_AREA);
  rig.minDistance = CAMERA.minDistance;
  rig.maxDistance = maxDistance(aspect);
  rig.minPolarAngle = CAMERA.minPolar;
}

/**
 * Lifts the camera as it zooms in, so it never dips into the trees. Works on
 * where the camera is heading rather than where it is: a glide between two
 * allowed views stays allowed, and limiting it halfway would bend its goal.
 */
export function keepAboveTreetops(rig: CameraControlsImpl) {
  rig.getSpherical(heading, true);
  const lowest = maxPolarAt(heading.radius);
  rig.maxPolarAngle = lowest;
  if (heading.phi > lowest) void rig.rotatePolarTo(lowest, true);
}

/** Glides back to the opening view. */
export function goHome(rig: CameraControlsImpl, aspect: number, smooth: boolean) {
  const distance = homeDistance(aspect);
  // Take the short way round, however many turns the player has made.
  rig.normalizeRotations();
  void rig.moveTo(0, focusHeight, 0, smooth);
  void rig.dollyTo(distance, smooth);
  // The limit of a close view would otherwise cut the tilt short.
  rig.maxPolarAngle = maxPolarAt(distance);
  void rig.rotateTo(CAMERA.homeAzimuth, CAMERA.homePolar, smooth);
}
