export interface PointerSample {
  pointerId: number;
  pointerType: string;
  button: number;
  x: number;
  y: number;
  /** Milliseconds. */
  time: number;
}

/** Fingers wobble more than a mouse does. */
const slack = (pointerType: string) => (pointerType === "mouse" ? 5 : 12);
const LONGEST_TAP = 600;

/** Tells a click or tap apart from a camera drag, a pinch and a long press. */
export function createTapTracker() {
  const down = new Set<number>();
  let start: PointerSample | null = null;

  const strayed = (at: PointerSample) => start !== null && Math.hypot(at.x - start.x, at.y - start.y) > slack(at.pointerType);

  return {
    /** Whether any button or finger is down. */
    isPressed: () => down.size > 0,
    press(at: PointerSample) {
      down.add(at.pointerId);
      // A second finger or another button turns it into a gesture.
      start = down.size === 1 && at.button === 0 ? at : null;
    },
    move(at: PointerSample) {
      // Once it has been a drag, coming back does not make it a tap.
      if (start?.pointerId === at.pointerId && strayed(at)) start = null;
    },
    /** Returns whether this release completes a tap. */
    release(at: PointerSample): boolean {
      down.delete(at.pointerId);
      const isTap = start !== null && start.pointerId === at.pointerId && !strayed(at) && at.time - start.time <= LONGEST_TAP;
      if (start?.pointerId === at.pointerId) start = null;
      return isTap;
    },
    cancel() {
      down.clear();
      start = null;
    },
  };
}
