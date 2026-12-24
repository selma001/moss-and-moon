import { isItemId, type ItemCategory, type ItemCount, itemOf } from "./items";

/** What the player carries: one entry per filled pocket. Part of the save. Replaced on every change, never edited. */
export type Inventory = readonly ItemCount[];

/** Pockets in the satchel. */
export const POCKETS = 30;

export const EMPTY_INVENTORY: Inventory = [];

export type InventoryChange =
  | { ok: true; inventory: Inventory }
  | { ok: false; reason: "invalid" | "full" | "not-enough" };

export const countOf = (inventory: Inventory, item: string) => inventory.reduce((sum, stack) => (stack.item === item ? sum + stack.count : sum), 0);

const isValid = (amounts: readonly ItemCount[]) => amounts.length > 0 && amounts.every(({ item, count }) => isItemId(item) && Number.isSafeInteger(count) && count > 0);

/** Adds everything or nothing. Fills pockets that hold the same item first. */
export function addItems(inventory: Inventory, added: readonly ItemCount[]): InventoryChange {
  if (!isValid(added)) return { ok: false, reason: "invalid" };
  const next = [...inventory];
  for (const { item, count } of added) {
    const { maxStack } = itemOf(item);
    let left = count;
    for (let i = 0; i < next.length && left > 0; i++) {
      const stack = next[i]!;
      if (stack.item !== item || stack.count >= maxStack) continue;
      const moved = Math.min(maxStack - stack.count, left);
      next[i] = { item, count: stack.count + moved };
      left -= moved;
    }
    for (; left > 0; left -= maxStack) {
      if (next.length >= POCKETS) return { ok: false, reason: "full" };
      next.push({ item, count: Math.min(left, maxStack) });
    }
  }
  return { ok: true, inventory: next };
}

/** Removes everything or nothing. Takes from the last pocket first, so full pockets stay full. */
export function removeItems(inventory: Inventory, removed: readonly ItemCount[]): InventoryChange {
  if (!isValid(removed)) return { ok: false, reason: "invalid" };
  const next = [...inventory];
  for (const { item, count } of removed) {
    let left = count;
    for (let i = next.length - 1; i >= 0 && left > 0; i--) {
      const stack = next[i]!;
      if (stack.item !== item) continue;
      const taken = Math.min(stack.count, left);
      left -= taken;
      if (taken === stack.count) next.splice(i, 1);
      else next[i] = { item, count: stack.count - taken };
    }
    if (left > 0) return { ok: false, reason: "not-enough" };
  }
  return { ok: true, inventory: next };
}

export const inCategory = (inventory: Inventory, category: ItemCategory | "all"): Inventory =>
  category === "all" ? inventory : inventory.filter(({ item }) => itemOf(item).category === category);
