import { describe, expect, it } from "vitest";
import { gather } from "@/game/gathering/gathering";
import { RESOURCES } from "@/game/gathering/resources";
import { addItems, countOf, type Inventory, POCKETS, removeItems } from "@/game/items/inventory";
import { isItemId, itemOf } from "@/game/items/items";
import { isDecorationId } from "@/game/placement/decorations";
import { WAYSTONE_SECRET } from "@/game/terrain/moonrest";
import { settleMoonrest } from "@/game/world/moonrest";
import { createWorld, type WorldState } from "@/game/world/world";
import { craft, isUnlocked, readinessOf, requirementsOf } from "./crafting";
import { NEW_JOURNAL } from "@/game/discovery/milestones";
import { recipeById, RECIPES } from "./recipes";

const everything = ["secret:glowcap-ring-1", "secret:blossom-tree-1"].map((id) => ({ id, tick: 0 }));
const journal = NEW_JOURNAL;
const artisan = { ...NEW_JOURNAL, milestones: [{ id: "little-artisan" as const, tick: 0 }] };
const having = (...items: Inventory) => ({ inventory: items, discoveries: [], journal });

describe("recipes", () => {
  it("have ids of their own", () => expect(new Set(RECIPES.map(({ id }) => id)).size).toBe(RECIPES.length));

  it.each(RECIPES.map((recipe) => [recipe.id, recipe] as const))("%s uses real items and makes something that can be placed", (_, { ingredients, output }) => {
    expect(ingredients.length).toBeGreaterThan(0);
    expect(new Set(ingredients.map(({ item }) => item)).size).toBe(ingredients.length);
    expect([...ingredients, output].every(({ item, count }) => isItemId(item) && Number.isInteger(count) && count > 0)).toBe(true);
    expect(output.count).toBeLessThanOrEqual(itemOf(output.item).maxStack);
    expect(isDecorationId(output.item)).toBe(true);
  });

  it("need only what can be gathered", () => {
    const found = new Set(Object.values(RESOURCES).flatMap(({ yields }) => yields.map(({ item }) => item)));
    for (const { ingredients } of RECIPES) for (const { item } of ingredients) expect(found).toContain(item);
  });

  it("can all be made on a real island, by gathering and nothing else", () => {
    let world: WorldState = settleMoonrest({ ...createWorld(2728666226, 0), discoveries: [...everything, { id: WAYSTONE_SECRET, tick: 0 }], journal: artisan });
    world = { ...world, plants: world.plants.map((plant) => ({ ...plant, stage: "flowering" as const })) };
    const kinds = ["daisy", "tulip", "lavender", "bluebell", "toadstool", "glowcap", "rock", "reeds", "round-tree", "conifer"];
    const places = [...kinds.flatMap((kind) => [1, 2, 3].map((n) => `${kind}-${n}`)), "blossom-tree-1", "sprout", "sunflower-1", "moonstones-1", "starflower-1", "starflower-2"];
    for (let round = 0; round < 4; round++) {
      for (const id of places) {
        const result = gather(world, id);
        if (result.ok) world = { ...world, inventory: result.inventory, gathered: result.gathered };
      }
      world = { ...world, tick: world.tick + 1440 };
    }
    for (const { id, output } of RECIPES) {
      const result = craft(world, id);
      if (!result.ok) throw new Error(`${id}: ${result.reason}`);
      expect(countOf(result.inventory, output.item)).toBe(output.count);
      // Set down on the island, so the pocket is free again.
      const rest = removeItems(result.inventory, [output]);
      if (rest.ok) world = { ...world, inventory: rest.inventory };
    }
  });
});

describe("crafting", () => {
  it("uses up exactly the ingredients and adds the result", () => {
    const bench = having({ item: "branch", count: 7 }, { item: "stone", count: 2 }, { item: "daisy", count: 1 });
    expect(craft(bench, "garden-bench")).toEqual({
      ok: true,
      made: { item: "garden-bench", count: 1 },
      inventory: [{ item: "branch", count: 2 }, { item: "daisy", count: 1 }, { item: "garden-bench", count: 1 }],
    });
  });

  it("is the same every time", () => {
    const bench = having({ item: "stone", count: 9 });
    expect(craft(bench, "pebble-path")).toEqual(craft(bench, "pebble-path"));
    expect(craft(bench, "pebble-path")).toMatchObject({ made: { item: "pebble-path", count: 2 } });
  });

  it("uses nothing when something is missing", () => {
    const inventory: Inventory = Object.freeze([{ item: "branch" as const, count: 5 }, { item: "stone" as const, count: 1 }]);
    expect(craft({ inventory, discoveries: [], journal }, "garden-bench")).toEqual({ ok: false, reason: "missing-ingredients" });
    expect(inventory).toEqual([{ item: "branch", count: 5 }, { item: "stone", count: 1 }]);
  });

  it("tells what is needed and what is there", () => {
    expect(requirementsOf(recipeById("garden-bench")!, [{ item: "branch", count: 3 }])).toEqual([{ item: "branch", needed: 5, owned: 3 }, { item: "stone", needed: 2, owned: 0 }]);
  });

  it("uses nothing when there is no pocket for the result", () => {
    // Three stones are used, but none of the pockets becomes free.
    const inventory: Inventory = Array.from({ length: POCKETS }, () => ({ item: "stone", count: 20 }));
    expect(craft({ inventory, discoveries: [], journal }, "pebble-path")).toEqual({ ok: false, reason: "full" });
    expect(readinessOf({ inventory, discoveries: [], journal }, recipeById("pebble-path")!)).toBe("full");
  });

  it("may use the pocket that the ingredients leave behind", () => {
    const inventory: Inventory = [...Array.from({ length: POCKETS - 1 }, () => ({ item: "moss" as const, count: 20 })), { item: "stone", count: 3 }];
    expect(craft({ inventory, discoveries: [], journal }, "pebble-path")).toMatchObject({ ok: true });
  });

  it("keeps some recipes for those who have looked around", () => {
    const recipe = recipeById("ring-stone")!;
    const filled = addItems([], recipe.ingredients);
    const inventory = filled.ok ? filled.inventory : [];
    expect(craft({ inventory, discoveries: [], journal }, "ring-stone")).toEqual({ ok: false, reason: "locked" });
    const discoveries = [{ id: "secret:glowcap-ring-1", tick: 3 }];
    expect(isUnlocked(recipe, { discoveries, journal })).toBe(true);
    expect(craft({ inventory, discoveries, journal }, "ring-stone")).toMatchObject({ ok: true });
  });

  it.each(["", "sword", "toString"])("does not know the recipe %j", (id) => expect(craft(having(), id)).toEqual({ ok: false, reason: "unknown-recipe" }));
});
