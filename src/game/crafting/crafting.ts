import { addItems, countOf, type Inventory, removeItems } from "@/game/items/inventory";
import type { ItemCount, ItemId } from "@/game/items/items";
import { type Discovery, isDiscovered } from "@/game/world/discoveries";
import { type Recipe, recipeById } from "./recipes";

/** What crafting depends on. Recipes stay known because discoveries are saved. */
export interface Workbench {
  inventory: Inventory;
  discoveries: readonly Discovery[];
}

export interface Requirement {
  item: ItemId;
  needed: number;
  owned: number;
}

export type CraftResult =
  | { ok: true; made: ItemCount; inventory: Inventory }
  | { ok: false; reason: "unknown-recipe" | "locked" | "missing-ingredients" | "full" };

export const isUnlocked = ({ unlock }: Recipe, discoveries: readonly Discovery[]) => !unlock || unlock.discoveries.some((id) => isDiscovered(discoveries, id));

export const requirementsOf = ({ ingredients }: Recipe, inventory: Inventory): Requirement[] =>
  ingredients.map(({ item, count }) => ({ item, needed: count, owned: countOf(inventory, item) }));

/** Makes one batch. Works on copies, so a failure at any point leaves the satchel as it was. */
export function craft({ inventory, discoveries }: Workbench, recipeId: string): CraftResult {
  const recipe = recipeById(recipeId);
  if (!recipe) return { ok: false, reason: "unknown-recipe" };
  if (!isUnlocked(recipe, discoveries)) return { ok: false, reason: "locked" };
  const used = removeItems(inventory, recipe.ingredients);
  if (!used.ok) return { ok: false, reason: "missing-ingredients" };
  // The ingredients leave their pockets first, which may be just the room the result needs.
  const made = addItems(used.inventory, [recipe.output]);
  if (!made.ok) return { ok: false, reason: "full" };
  return { ok: true, made: recipe.output, inventory: made.inventory };
}

/** Whether, and if not why not, a recipe can be made right now. */
export function readinessOf(workbench: Workbench, recipe: Recipe): "ready" | "locked" | "missing-ingredients" | "full" {
  const result = craft(workbench, recipe.id);
  return result.ok ? "ready" : result.reason === "unknown-recipe" ? "locked" : result.reason;
}
