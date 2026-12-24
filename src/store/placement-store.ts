import { create } from "zustand";
import { itemOf } from "@/game/items/items";
import { countOf } from "@/game/items/inventory";
import type { Pose } from "@/game/placement/decorations";
import { checkPlacement, findRoom } from "@/game/placement/placement";
import { createPlanner, type Plan, TURN_STEP } from "@/game/placement/planner";
import { interaction } from "./interaction-store";
import { satchel } from "./satchel-store";
import { worldActions } from "./world-actions";
import { selectWorld, useWorldStore } from "./world-store";

/** Written only by the planner. */
export const usePlacementStore = create<{ plan: Plan | null }>(() => ({ plan: null }));

const world = () => selectWorld(useWorldStore.getState());

/** What the player is looking at, and from which side. Kept up to date by the scene. */
const view = { x: -0.2, z: 1.6, eyeX: 0, eyeZ: 12 };
export const setView = (x: number, z: number, eyeX: number, eyeZ: number) => void Object.assign(view, { x, z, eyeX, eyeZ });

export const planner = createPlanner({
  check(item, pose) {
    const site = world();
    return site ? checkPlacement(site, item, pose) : { ok: false, reason: "edge" };
  },
  suggest(item, near) {
    // Turned towards the player, in steps, so that things placed one after another line up.
    const turn = Math.round(Math.atan2(view.eyeX - view.x, view.eyeZ - view.z) / TURN_STEP) * TURN_STEP;
    const wanted: Pose = near ?? { x: view.x, z: view.z, turn };
    const site = world();
    return (site && findRoom(site, item, wanted)) ?? wanted;
  },
  isOwned: (item) => countOf(world()?.inventory ?? [], item) > 0,
  place(item, pose) {
    const result = worldActions()?.place(item, pose);
    if (result?.ok) {
      satchel.tell(`${itemOf(item).name} placed`);
      return { ok: true };
    }
    return { ok: false, reason: !result || result.reason === "closed" ? "edge" : result.reason };
  },
  output: (plan) => usePlacementStore.setState({ plan }),
});

// A new island starts with empty hands.
useWorldStore.subscribe((state, before) => {
  if (world()?.seed !== selectWorld(before)?.seed) planner.cancel();
});

/** Leaves the satchel and starts placing. Returns whether there was one to place. */
export function beginPlacing(item: string): boolean {
  if (!planner.begin(item)) return false;
  interaction.select(null);
  interaction.hover(null);
  satchel.close();
  return true;
}
