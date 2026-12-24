import type { Island, Point } from "@/game/terrain/island";

type Vec3 = readonly [x: number, y: number, z: number];

/** Nothing on the ground is higher than this. */
const CEILING = 2;
const STEP = 0.08;

/** Where a line of sight meets the ground. Null if it misses the island. */
export function aimAtGround(island: Island, [ox, oy, oz]: Vec3, [dx, dy, dz]: Vec3): Point | null {
  if (dy > -1e-4) return null;
  const isBelow = (t: number) => {
    const [x, z] = [ox + dx * t, oz + dz * t];
    return island.reachAt(x, z) < 1 && oy + dy * t <= island.heightAt(x, z);
  };
  const end = -oy / dy + 0.5;
  for (let t = Math.max((CEILING - oy) / dy, 0); t <= end; t += STEP) {
    if (!isBelow(t)) continue;
    let [above, below] = [t - STEP, t];
    for (let i = 0; i < 6; i++) {
      const middle = (above + below) / 2;
      if (isBelow(middle)) below = middle;
      else above = middle;
    }
    return [ox + dx * below, oz + dz * below];
  }
  return null;
}
