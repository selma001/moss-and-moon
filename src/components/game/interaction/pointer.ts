import type { Vector2 } from "three";
import type { PointerSample } from "@/game/interaction/tap";

export const sample = (event: PointerEvent): PointerSample => ({
  pointerId: event.pointerId,
  pointerType: event.pointerType,
  button: event.button,
  x: event.clientX,
  y: event.clientY,
  time: event.timeStamp,
});

/** Position in the canvas, from -1 to 1 on both axes. */
export function toView(canvas: HTMLCanvasElement, x: number, y: number, into: Vector2) {
  const { left, top, width, height } = canvas.getBoundingClientRect();
  return into.set(((x - left) / width) * 2 - 1, 1 - ((y - top) / height) * 2);
}
