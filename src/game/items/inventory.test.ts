import { describe, expect, it } from "vitest";
import { addItems, countOf, EMPTY_INVENTORY, inCategory, type Inventory, POCKETS, removeItems } from "./inventory";
import { ITEM_CATEGORIES, type ItemCount, type ItemId, ITEMS, itemOf } from "./items";

const add = (inventory: Inventory, ...items: ItemCount[]) => {
  const change = addItems(inventory, items);
  if (!change.ok) throw new Error(change.reason);
  return change.inventory;
};
const daisies = (count: number): ItemCount => ({ item: "daisy", count });
/** Every pocket taken, with room for nothing new. */
const full: Inventory = Array.from({ length: POCKETS }, () => ({ item: "stone", count: 20 }));

describe("item definitions", () => {
  it.each(Object.entries(ITEMS))("%s is complete", (id, item) => {
    expect(id).toMatch(/^[a-z]+(-[a-z]+)*$/);
    expect(item.name && item.description).toBeTruthy();
    expect(ITEM_CATEGORIES).toHaveProperty(item.category);
    expect(Number.isInteger(item.maxStack) && item.maxStack > 0).toBe(true);
  });
  it("use every category", () => expect(new Set(Object.values(ITEMS).map(({ category }) => category)).size).toBe(Object.keys(ITEM_CATEGORIES).length));
});

describe("adding", () => {
  it("stacks the same item, and opens a new pocket when one is full", () => {
    const some = add(EMPTY_INVENTORY, daisies(3), { item: "tulip", count: 1 }, daisies(2));
    expect(some).toEqual([daisies(5), { item: "tulip", count: 1 }]);
    expect(add(some, daisies(18))).toEqual([daisies(20), { item: "tulip", count: 1 }, daisies(3)]);
    expect(add(EMPTY_INVENTORY, daisies(45))).toEqual([daisies(20), daisies(20), daisies(5)]);
  });

  it("never changes the satchel it was given", () => {
    const before: Inventory = Object.freeze([Object.freeze(daisies(3))]);
    add(before, daisies(4));
    expect(before).toEqual([daisies(3)]);
  });

  it("refuses when there is no room, and adds nothing at all", () => {
    expect(addItems(full, [daisies(1)])).toEqual({ ok: false, reason: "full" });
    const nearly = [...full.slice(1), { item: "daisy", count: 19 }] as Inventory;
    expect(addItems(nearly, [daisies(2)])).toEqual({ ok: false, reason: "full" });
    expect(addItems(nearly, [daisies(1), { item: "moss", count: 1 }])).toEqual({ ok: false, reason: "full" });
    expect(countOf(add(nearly, daisies(1)), "daisy")).toBe(20);
  });

  it.each([0, -1, 1.5, NaN, Infinity])("refuses an amount of %d", (count) => {
    expect(addItems(EMPTY_INVENTORY, [daisies(count)])).toEqual({ ok: false, reason: "invalid" });
    expect(removeItems([daisies(5)], [daisies(count)])).toEqual({ ok: false, reason: "invalid" });
  });

  it.each(["dragon", "", "toString", "__proto__"])("refuses the unknown item %j", (item) => {
    expect(addItems(EMPTY_INVENTORY, [{ item: item as ItemId, count: 1 }])).toEqual({ ok: false, reason: "invalid" });
  });
});

describe("removing", () => {
  it("empties the last pocket first and gives it back", () => {
    const some = add(EMPTY_INVENTORY, daisies(25), { item: "moss", count: 2 });
    expect(removeItems(some, [daisies(7)])).toEqual({ ok: true, inventory: [daisies(18), { item: "moss", count: 2 }] });
    expect(removeItems(some, [daisies(25), { item: "moss", count: 2 }])).toEqual({ ok: true, inventory: [] });
  });

  it("takes nothing when anything is missing", () => {
    const some = add(EMPTY_INVENTORY, daisies(3));
    expect(removeItems(some, [daisies(2), { item: "moss", count: 1 }])).toEqual({ ok: false, reason: "not-enough" });
    expect(removeItems(some, [daisies(2), daisies(2)])).toEqual({ ok: false, reason: "not-enough" });
    expect(some).toEqual([daisies(3)]);
  });
});

it("filters by category", () => {
  const some = add(EMPTY_INVENTORY, daisies(3), { item: "stone", count: 1 }, { item: "garden-bench", count: 1 });
  expect(inCategory(some, "all")).toBe(some);
  expect(inCategory(some, "flowers")).toEqual([daisies(3)]);
  expect(inCategory(some, "seeds")).toEqual([]);
});

it("keeps every pocket within its limit, whatever happens", () => {
  let inventory = EMPTY_INVENTORY;
  const ids = Object.keys(ITEMS) as ItemId[];
  for (let i = 0; i < 600; i++) {
    const amount = [{ item: ids[(i * 7) % ids.length]!, count: 1 + ((i * 13) % 9) }];
    const change = i % 3 === 0 ? removeItems(inventory, amount) : addItems(inventory, amount);
    if (change.ok) inventory = change.inventory;
    expect(inventory.length).toBeLessThanOrEqual(POCKETS);
    expect(inventory.every(({ item, count }) => count > 0 && count <= itemOf(item).maxStack)).toBe(true);
  }
});
