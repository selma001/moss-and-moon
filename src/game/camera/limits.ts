import { clamp, mix } from "@/lib/noise";

/** All limits of the orbiting camera, in world units and radians. Polar 0 looks straight down. */
export const CAMERA = {
  fieldOfView: 32,
  minDistance: 7.5,
  minPolar: 0.3,
  /** The point the camera looks at stays inside this circle and at this height. */
  focusRadius: 3.2,
  focusHeight: 0.7,
  homeAzimuth: 0.32,
  homePolar: 1.2,
} as const;

/** Nothing on the island is wider or taller than this. */
export const ISLAND_BOUNDS = { radius: 7.4, height: 4.3 } as const;

const CLOSE = { distance: CAMERA.minDistance, polar: 0.98 };
const FAR = { distance: 14, polar: 1.42 };

/**
 * How low the camera may sink at a given distance. Up close it stays above the
 * treetops; it only comes down near the horizon once it is well clear of the
 * coast. It can never pass below the island.
 */
export function maxPolarAt(distance: number): number {
  return mix(CLOSE.polar, FAR.polar, clamp((distance - CLOSE.distance) / (FAR.distance - CLOSE.distance)));
}

/** Starting distance that fits the island. Tall, narrow screens stand further back. */
export function homeDistance(aspect: number): number {
  return clamp(28 / Math.max(aspect, 0.1), 21.5, 62);
}

/** The view of Moonrest. It is small, so the camera may come closer, but it has to stay above the big island next to it. */
export const MOONREST_CAMERA = { minDistance: 6, focusRadius: 1.4, focusHeight: 0.85, homeAzimuth: 0.5, homePolar: 1.02 } as const;
const ABOVE_EVERYTHING = ISLAND_BOUNDS.height + 0.15;
export const moonrestPolarAt = (distance: number) => Math.acos(clamp((ABOVE_EVERYTHING - MOONREST_CAMERA.focusHeight) / distance));
export const moonrestDistance = (aspect: number) => clamp(10.5 / Math.max(aspect, 0.1), 10.2, 26);

/** How low the camera may sink when it stands this far from the middle of Moonrest, on its way around the big island. */
export function clearOfMoonrest(lowest: number, distance: number, away: number): number {
  const above = Math.acos(clamp((3.9 - CAMERA.focusHeight) / distance));
  return Math.min(lowest, mix(above, lowest, clamp((away - 3) / 2)));
}

export const maxDistance = (aspect: number) => homeDistance(aspect) * 1.35;
