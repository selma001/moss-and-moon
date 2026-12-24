import { makeRoom } from "@/game/creatures/behavior";
import type { Creature } from "@/game/creatures/creature";
import { addItems, countOf, type Inventory, removeItems } from "@/game/items/inventory";
import { type Decoration, type DecorationId, footprintAt, type Pose, shapeOf } from "./decorations";
import { addDecoration, type Refusal, type Site } from "./placement";

/** The parts of the world that change when something is placed or taken back. */
export interface Garden extends Site {
  tick: number;
  inventory: Inventory;
  creatures: readonly Creature[];
}

type Changes = Pick<Garden, "inventory" | "decorations" | "creatures">;
export type PlacingResult = ({ ok: true; placed: Decoration } & Changes) | { ok: false; reason: Refusal | "not-owned" };
export type TakingResult = ({ ok: true; item: DecorationId } & Changes) | { ok: false; reason: "not-there" | "full" };

/** Moves one item from the satchel onto the island. Creatures in the way step aside. */
export function placeItem(garden: Garden, item: DecorationId, pose: Pose): PlacingResult {
  if (countOf(garden.inventory, item) === 0) return { ok: false, reason: "not-owned" };
  const result = addDecoration(garden, item, pose);
  if (!result.ok) return result;
  const taken = removeItems(garden.inventory, [{ item, count: 1 }]);
  if (!taken.ok) return { ok: false, reason: "not-owned" };
  const creatures = shapeOf(item).isFlat ? garden.creatures : makeRoom(garden.creatures, footprintAt(item, result.placed), garden);
  return { ok: true, placed: result.placed, inventory: taken.inventory, decorations: result.decorations, creatures };
}

/** Puts a placed decoration back into the satchel. */
export function takeBack({ decorations, inventory, creatures }: Garden, id: string): TakingResult {
  const decoration = decorations.find((other) => other.id === id);
  if (!decoration) return { ok: false, reason: "not-there" };
  const { item } = decoration;
  const added = addItems(inventory, [{ item, count: 1 }]);
  if (!added.ok) return { ok: false, reason: "full" };
  return { ok: true, item, inventory: added.inventory, decorations: decorations.filter((other) => other !== decoration), creatures };
}
