import { itemOf } from "@/game/items/items";
import { type Decoration, footprintAt, shapeOf } from "@/game/placement/decorations";
import type { Island } from "@/game/terrain/island";
import type { ObjectKind } from "./kinds";
import { circle, type WorldObject } from "./objects";

/** Everything the player has placed, under the same ids as in the world. `index` is its place among copies of the same model. */
export function createDecorationObjects(island: Island, decorations: readonly Decoration[]): WorldObject[] {
  const copies = new Map<string, number>();
  return decorations.map((decoration) => {
    const { id, item, x, z } = decoration;
    const index = copies.get(item) ?? 0;
    copies.set(item, index + 1);
    const { name, description } = itemOf(item);
    const { height, closer } = shapeOf(item);
    const kind: ObjectKind = { name, category: "decoration", description, actions: ["inspect", "put-away"], closer };
    const patches = footprintAt(item, decoration);
    const reach = Math.max(...patches.map((patch) => Math.hypot(patch.x - x, patch.z - z) + patch.radius));
    const y = island.heightAt(x, z);
    return {
      id,
      kind,
      shapes: patches.map((patch) => ({ form: "box" as const, center: [patch.x, y + height / 2, patch.z] as const, half: [patch.radius, Math.max(height / 2, 0.05), patch.radius] as const, turn: decoration.turn })),
      parts: [{ asset: item, index }],
      outlines: [circle(x, z, reach + 0.1)],
    };
  });
}
