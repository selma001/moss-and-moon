import { type DecorationId, isDecorationId, type Pose } from "./decorations";
import type { Refusal, Verdict } from "./placement";

/** What is being placed, and where it would go. Nothing here is part of the world until it is confirmed. */
export interface Plan extends Pose {
  item: DecorationId;
  verdict: Verdict;
  /** Set down by a click or tap. Until then it follows the pointer. */
  isPinned: boolean;
}

export type ConfirmResult = { ok: true } | { ok: false; reason: "nothing-planned" | Refusal | "not-owned" };

export interface PlannerOptions {
  check(item: DecorationId, pose: Pose): Verdict;
  /** A good place to begin: beside the given pose, or near where the player is looking. */
  suggest(item: DecorationId, near?: Pose): Pose;
  isOwned(item: DecorationId): boolean;
  /** Puts it into the world, after checking everything again. */
  place(item: DecorationId, pose: Pose): ConfirmResult;
  output(plan: Plan | null): void;
}

export interface Planner {
  /** Returns whether there is something to place. */
  begin(item: string): boolean;
  /** Follows the pointer. Ignored once it has been set down. */
  follow(x: number, z: number): void;
  setDown(x: number, z: number): void;
  nudge(dx: number, dz: number): void;
  rotate(by: number): void;
  confirm(): ConfirmResult;
  cancel(): void;
}

/** A quarter of a right angle: enough choice without fiddling. */
export const TURN_STEP = Math.PI / 8;

export function createPlanner({ check, suggest, isOwned, place, output }: PlannerOptions): Planner {
  let plan: Plan | null = null;
  const show = (next: Plan | null) => output((plan = next));
  const change = (changes: Partial<Plan>) => {
    if (!plan) return;
    const next = { ...plan, ...changes };
    show({ ...next, verdict: check(next.item, next) });
  };

  const start = (item: DecorationId, near?: Pose) => {
    const pose = suggest(item, near);
    show({ item, ...pose, verdict: check(item, pose), isPinned: false });
  };

  return {
    begin(item) {
      if (!isDecorationId(item) || !isOwned(item)) return false;
      start(item);
      return true;
    },
    follow(x, z) {
      if (plan && !plan.isPinned) change({ x, z });
    },
    setDown: (x, z) => change({ x, z, isPinned: true }),
    nudge(dx, dz) {
      if (plan) change({ x: plan.x + dx, z: plan.z + dz, isPinned: true });
    },
    rotate(by) {
      if (plan) change({ turn: plan.turn + by });
    },
    confirm() {
      if (!plan) return { ok: false, reason: "nothing-planned" };
      const { item, x, z, turn } = plan;
      const result = place(item, { x, z, turn });
      if (!result.ok) change({});
      // With more of them in the satchel, the next one follows on, right beside this one.
      else if (isOwned(item)) start(item, { x, z, turn });
      else show(null);
      return result;
    },
    cancel() {
      if (plan) show(null);
    },
  };
}
