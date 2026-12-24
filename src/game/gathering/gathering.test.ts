import { describe, expect, it } from "vitest";
import { KINDS, type ObjectKind } from "@/game/interaction/kinds";
import { createIslandObjects } from "@/game/interaction/objects";
import { countOf, type Inventory, POCKETS } from "@/game/items/inventory";
import { groundOf } from "@/game/terrain/ground";
import { createWorld, type WorldState } from "@/game/world/world";
import { gather, harvestOf, regrowthOf } from "./gathering";
import { LONGEST_REGROWTH, RESOURCES } from "./resources";

const world = createWorld(7, 0);
const take = (from: WorldState, objectId: string) => {
  const result = gather(from, objectId);
  if (!result.ok) throw new Error(`${objectId}: ${result.reason}`);
  return { ...from, inventory: result.inventory, gathered: result.gathered };
};

describe("resources", () => {
  it.each(Object.entries(RESOURCES))("%s offers an action, gives something and grows back", (kind, resource) => {
    const { actions } = KINDS[kind as keyof typeof KINDS] as ObjectKind;
    expect(actions.includes("collect") || actions.includes("gather")).toBe(true);
    expect(resource.yields.every(({ count }) => count > 0)).toBe(true);
    expect(resource.regrows).toBeGreaterThan(0);
    expect(resource.regrows).toBeLessThanOrEqual(LONGEST_REGROWTH);
  });

  it("back every kind that offers to be gathered from", () => {
    for (const [id, kind] of Object.entries(KINDS) as [string, ObjectKind][]) if (kind.actions.includes("collect") || kind.actions.includes("gather")) expect(RESOURCES).toHaveProperty(id);
  });

  it("are all present on any island", () => {
    for (const seed of [7, 99, 2728666226]) {
      const { island, layout } = groundOf(seed);
      const names = new Set(createIslandObjects(island, layout).map(({ kind }) => kind.name));
      for (const id of ["daisy", "tulip", "lavender", "bluebell", "toadstool", "glowcap", "glowcap-ring", "rock", "reeds", "round-tree", "conifer", "blossom-tree"] as const) expect(names).toContain(KINDS[id].name);
    }
  });
});

describe("gathering", () => {
  it("puts the yield into the satchel and remembers the object", () => {
    const after = take({ ...world, tick: 50 }, "daisy-1");
    expect(after.inventory).toEqual([{ item: "daisy", count: 2 }, { item: "wildflower-seed", count: 1 }]);
    expect(after.gathered).toEqual([{ objectId: "daisy-1", gatheredAt: 50, readyAt: 50 + RESOURCES.daisy!.regrows }]);
  });

  it("gives nothing twice, until it has grown back", () => {
    const after = take(world, "rock-1");
    const { regrows } = RESOURCES.rock!;
    expect(gather(after, "rock-1")).toEqual({ ok: false, reason: "not-ready" });
    expect(harvestOf(after, "rock-1")).toMatchObject({ status: "regrowing", ticksLeft: regrows });
    expect(gather({ ...after, tick: regrows - 1 }, "rock-1")).toEqual({ ok: false, reason: "not-ready" });
    const again = take({ ...after, tick: regrows }, "rock-1");
    expect(countOf(again.inventory, "stone")).toBe(4);
    expect(again.gathered).toHaveLength(1);
  });

  it("leaves other objects of the same kind alone, and forgets those that are ready", () => {
    const after = take(take(world, "rock-1"), "rock-2");
    expect(after.gathered.map(({ objectId }) => objectId)).toEqual(["rock-1", "rock-2"]);
    expect(take({ ...after, tick: 5000 }, "daisy-1").gathered.map(({ objectId }) => objectId)).toEqual(["daisy-1"]);
  });

  it.each(["cottage-1", "pond", "lantern-1", "daisy-99", "mossling-1", "constructor", ""])("refuses %j", (id) => {
    expect(harvestOf(world, id)).toBeUndefined();
    expect(gather(world, id)).toEqual({ ok: false, reason: "nothing-here" });
  });

  it("takes from living plants only at the right stage, without changing them", () => {
    const at = (stage: "young" | "flowering"): WorldState => ({ ...world, plants: world.plants.map((plant) => ({ ...plant, stage })) });
    expect(harvestOf(at("young"), "sunflower-1")).toMatchObject({ status: "too-early" });
    expect(gather(at("young"), "sunflower-1")).toEqual({ ok: false, reason: "not-ready" });
    expect(take(at("flowering"), "sunflower-1").inventory).toEqual([{ item: "sunflower-seed", count: 3 }]);
    expect(take(at("flowering"), "sprout").inventory).toEqual([{ item: "moonbell-dew", count: 1 }]);
    expect(harvestOf(at("flowering"), "hydrangea-1")).toBeUndefined();
  });

  it("changes nothing when the satchel is full, even if part of it would fit", () => {
    // Room for stones, but none for the moss that comes with them.
    const inventory: Inventory = Array.from({ length: POCKETS }, (_, i) => ({ item: "stone", count: i === 0 ? 5 : 20 }));
    expect(gather({ ...world, inventory }, "rock-1")).toEqual({ ok: false, reason: "full" });
  });

  it("measures how far something has grown back", () => {
    const entry = { objectId: "daisy-1", gatheredAt: 100, readyAt: 300 };
    expect([50, 100, 200, 300, 900].map((tick) => regrowthOf(entry, tick))).toEqual([0, 0, 0.5, 1, 1]);
  });
});
