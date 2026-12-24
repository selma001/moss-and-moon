import { type Rgb, sampleSky, type SkySample } from "@/game/environment/sky";
import { visualTick } from "@/game/simulation/engine";
import { minuteOfDayAt } from "@/game/time/clock";
import { type Color, SRGBColorSpace } from "three";
import { selectWorld, useWorldStore } from "@/store/world-store";

/** The sky at this moment of the world clock. Call it inside a frame, not while rendering. */
export function currentSky(): SkySample | undefined {
  const world = selectWorld(useWorldStore.getState());
  return world && sampleSky(minuteOfDayAt(visualTick(world, Date.now())));
}

export const setColor = (target: Color, [r, g, b]: Rgb) => target.setRGB(r, g, b, SRGBColorSpace);

/** Direction the light comes from: the sun by day, the moon by night. */
export function lightDirection({ sunHeight, sunAcross }: SkySample): readonly [x: number, y: number, z: number] {
  const side = sunHeight > 0 ? 1 : -1;
  // Leans towards the viewer's side, so the cottage front is never fully in shade.
  return [side * sunAcross * 9, 4 + Math.abs(sunHeight) * 8, 5];
}
