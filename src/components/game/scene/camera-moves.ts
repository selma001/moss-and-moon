import type { CameraControlsImpl } from "@react-three/drei";
import { Box3, Spherical, Vector3 } from "three";
import { CAMERA, clearOfMoonrest, homeDistance, maxPolarAt, MOONREST_CAMERA, moonrestDistance, moonrestPolarAt } from "@/game/camera/limits";
import { MOONREST } from "@/game/terrain/moonrest";

const middle = { home: { x: 0, z: 0, ...CAMERA }, moonrest: { x: MOONREST.x, z: MOONREST.z, ...MOONREST_CAMERA } } as const;
type Place = keyof typeof middle;
/** The square that fits inside the focus circle. */
function focusArea(place: Place) {
  const { x, z, focusRadius, focusHeight } = middle[place];
  const reach = focusRadius * Math.SQRT1_2;
  return new Box3(new Vector3(x - reach, focusHeight, z - reach), new Vector3(x + reach, focusHeight, z + reach));
}
const FOCUS_AREAS = { home: focusArea("home"), moonrest: focusArea("moonrest") };
/** Which island a camera is looking at. Home, unless it was sent to Moonrest. */
const visiting = new WeakMap<CameraControlsImpl, Place>();

const heading = new Spherical();
const focus = new Vector3();

/** The distance at which a view shows its whole island. */
export const fittingDistance = (rig: CameraControlsImpl, aspect: number) => (visiting.get(rig) === "moonrest" ? moonrestDistance(aspect) : homeDistance(aspect));

export function applyLimits(rig: CameraControlsImpl, aspect: number) {
  const place = visiting.get(rig) ?? "home";
  rig.setBoundary(FOCUS_AREAS[place]);
  rig.minDistance = middle[place].minDistance;
  rig.maxDistance = fittingDistance(rig, aspect) * 1.35;
  rig.minPolarAngle = CAMERA.minPolar;
}

/**
 * Lifts the camera as it zooms in, so it never dips into the trees. Works on
 * where the camera is heading rather than where it is: a glide between two
 * allowed views stays allowed, and limiting it halfway would bend its goal.
 */
export function keepAboveTreetops(rig: CameraControlsImpl) {
  rig.getSpherical(heading, true);
  const lowest = lowestPolar(rig);
  rig.maxPolarAngle = lowest;
  if (heading.phi > lowest) void rig.rotatePolarTo(lowest, true);
}

function lowestPolar(rig: CameraControlsImpl): number {
  const { radius, phi, theta } = heading;
  if (visiting.get(rig) === "moonrest") return moonrestPolarAt(radius);
  rig.getTarget(focus, true);
  const across = radius * Math.sin(phi);
  return clearOfMoonrest(maxPolarAt(radius), radius, Math.hypot(focus.x + Math.sin(theta) * across - MOONREST.x, focus.z + Math.cos(theta) * across - MOONREST.z));
}

/** Glides back to the opening view. */
export const goHome = (rig: CameraControlsImpl, aspect: number, smooth: boolean) => goTo("home", rig, aspect, smooth);
/** Glides over to the small island. Its own limits hold there, until the camera goes home. */
export const visitMoonrest = (rig: CameraControlsImpl, aspect: number, smooth: boolean) => goTo("moonrest", rig, aspect, smooth);

function goTo(place: Place, rig: CameraControlsImpl, aspect: number, smooth: boolean) {
  visiting.set(rig, place);
  applyLimits(rig, aspect);
  const { x, z, focusHeight, homeAzimuth, homePolar } = middle[place];
  const distance = fittingDistance(rig, aspect);
  // Take the short way round, however many turns the player has made.
  rig.normalizeRotations();
  void rig.moveTo(x, focusHeight, z, smooth);
  void rig.dollyTo(distance, smooth);
  // The limit of a close view would otherwise cut the tilt short.
  rig.maxPolarAngle = place === "moonrest" ? moonrestPolarAt(distance) : maxPolarAt(distance);
  void rig.rotateTo(homeAzimuth, homePolar, smooth);
}
