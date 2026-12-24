import { expect, it } from "vitest";
import { CAMERA, homeDistance, ISLAND_BOUNDS, maxDistance, maxPolarAt } from "./limits";

it("never lets the camera into the island, or below it", () => {
  for (let distance = CAMERA.minDistance; distance <= maxDistance(0.4); distance += 0.25) {
    const lowest = maxPolarAt(distance);
    for (let polar = CAMERA.minPolar; polar <= lowest; polar += 0.02) {
      const height = CAMERA.focusHeight + distance * Math.cos(polar);
      // Worst case: focus pushed to one side while the camera sits over the other.
      const outward = distance * Math.sin(polar) - CAMERA.focusRadius;
      expect(height).toBeGreaterThan(CAMERA.focusHeight);
      expect(height > ISLAND_BOUNDS.height || outward > ISLAND_BOUNDS.radius, `distance ${distance}, polar ${polar}`).toBe(true);
    }
  }
});

it("shows the whole island at the start, on phones too", () => {
  for (const aspect of [0.46, 0.6, 1, 1.6, 2.4]) {
    const halfWidth = homeDistance(aspect) * Math.tan((CAMERA.fieldOfView * Math.PI) / 360) * aspect;
    expect(halfWidth, `aspect ${aspect}`).toBeGreaterThan(ISLAND_BOUNDS.radius);
  }
});

it("starts inside its own limits on every screen shape", () => {
  for (const aspect of [0.4, 0.6, 1, 1.6, 2.4, 3.5]) {
    const distance = homeDistance(aspect);
    expect(distance).toBeGreaterThan(CAMERA.minDistance);
    expect(distance).toBeLessThan(maxDistance(aspect));
    expect(CAMERA.homePolar).toBeLessThan(maxPolarAt(distance));
  }
});
