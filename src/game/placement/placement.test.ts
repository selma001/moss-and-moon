import { describe, expect, it, vi } from "vitest";
import { habitatOf } from "@/game/creatures/habitat";
import { whereaboutsAt } from "@/game/creatures/creature";
import { createDecorationObjects } from "@/game/interaction/decorations";
import { countOf, POCKETS } from "@/game/items/inventory";
import { advanceWorld } from "@/game/simulation/engine";
import { groundOf } from "@/game/terrain/ground";
import { PLACES } from "@/game/terrain/island";
import { createWorld, type WorldState } from "@/game/world/world";
import { aimAtGround } from "./aim";
import { type Decoration, type DecorationId, DECORATION_IDS, footprintAt, MAX_DECORATIONS, obstaclesOf, type Pose } from "./decorations";
import { addDecoration, checkPlacement, findRoom } from "./placement";
import { createPlanner, type Plan, type PlannerOptions, TURN_STEP } from "./planner";
import { placeItem, takeBack } from "./placing";

const SEED = 7;
const world = createWorld(SEED, 0);
const { island, layout } = groundOf(SEED);
/** A piece of open grass with room for a few things next to each other. */
const OPEN = ((): Pose => {
  const fits = (item: DecorationId, x: number, z: number, turn = 0) => checkPlacement(world, item, { x, z, turn }).ok;
  for (let x = -4; x < 5; x += 0.1) {
    for (let z = -3; z < 5; z += 0.1) {
      const isOpen = fits("garden-bench", x, z) && fits("garden-bench", x, z - 0.6) && fits("garden-bench", x, z - 0.6, Math.PI / 2) && fits("flower-pot", x - 0.6, z) && fits("flower-pot", x, z - 0.8);
      if (isOpen) return { x: Number(x.toFixed(2)), z: Number(z.toFixed(2)), turn: 0 };
    }
  }
  throw new Error("The test island has no open grass");
})();
const refusal = (item: DecorationId, pose: Partial<Pose>, site = world) => {
  const verdict = checkPlacement(site, item, { turn: 0, x: 0, z: 0, ...pose });
  return verdict.ok ? "fits" : verdict.reason;
};
const placed = (item: DecorationId, pose: Pose, from: WorldState = world) => {
  const result = placeItem({ ...from, inventory: [...from.inventory, { item, count: 1 }] }, item, pose);
  if (!result.ok) throw new Error(result.reason);
  return { ...from, inventory: result.inventory, decorations: result.decorations, creatures: result.creatures };
};

describe("where things may stand", () => {
  it("accepts open ground, and finds some for every decoration on any island", () => {
    expect(refusal("flower-pot", OPEN)).toBe("fits");
    for (const seed of [SEED, 99, 2728666226]) {
      const site = createWorld(seed, 0);
      for (const item of DECORATION_IDS) expect(findRoom(site, item, { x: 0, z: 1.5, turn: 0 }), `${item} on ${seed}`).toBeDefined();
    }
  });

  it.each([
    ["the coast", { x: 0, z: 5.25 }, "edge"],
    ["the sky", { x: 40, z: 0 }, "edge"],
    ["nowhere", { x: NaN, z: 0 }, "edge"],
    ["the pond", PLACES.pond, "water"],
    ["the stream", { x: island.streams[1][6]!.x, z: island.streams[1][6]!.z }, "water"],
    ["the cottage", PLACES.cottage, "building"],
    ["the garden", PLACES.garden, "building"],
    ["the footpath", { x: -0.2, z: 0.95 }, "path"],
    ["a tree", layout.placements["round-tree"]![0]!, "obstacle"],
    ["a rock", layout.placements.rock![7]!, "obstacle"],
    ["a growing plant", world.plants.find(({ id }) => id === "sprout")!, "plant"],
  ])("refuses %s", (_, { x, z }, reason) => expect(refusal("flower-pot", { x, z })).toBe(reason));

  it("keeps the whole footprint clear, not just the middle", () => {
    let blocked = 0;
    for (let x = -5; x <= 5; x += 0.25) {
      for (let z = -4; z <= 5; z += 0.25) {
        if (refusal("garden-bench", { x, z }) !== "fits") continue;
        blocked++;
        for (const { x: px, z: pz, radius } of footprintAt("garden-bench", { x, z, turn: 0 })) {
          expect(island.pondReachAt(px, pz)).toBeGreaterThan(1);
          expect(island.pathDistanceAt(px, pz)).toBeGreaterThan(radius);
          expect(Math.hypot(px - PLACES.cottage.x, pz - PLACES.cottage.z)).toBeGreaterThan(1.3 + radius);
        }
      }
    }
    expect(blocked).toBeGreaterThan(40);
  });

  it("takes rotation into account", () => {
    const [across] = footprintAt("garden-bench", { x: 0, z: 0, turn: 0 });
    const [along] = footprintAt("garden-bench", { x: 0, z: 0, turn: Math.PI / 2 });
    expect([across!.x, across!.z]).toEqual([-0.27, 0]);
    expect(along!.x).toBeCloseTo(0);
    expect(along!.z).toBeCloseTo(0.27);
    // Two benches side by side need more room than two benches one behind the other.
    const site = placed("garden-bench", OPEN);
    const behind = { x: OPEN.x, z: OPEN.z - 0.6, turn: 0 };
    expect(refusal("garden-bench", behind, site)).toBe("fits");
    expect(refusal("garden-bench", { ...behind, turn: Math.PI / 2 }, site)).toBe("decoration");
  });

  it("lets pebbles lie on the footpath, and creatures walk over them", () => {
    const { x, z } = { x: -0.2, z: 0.95 };
    expect(refusal("pebble-path", { x, z })).toBe("fits");
    expect(obstaclesOf([{ item: "pebble-path", x, z, turn: 0 }])).toEqual([]);
  });

  it("refuses what would close off part of the island", () => {
    // Walls of logs, one by one. At some point the last gap must be refused.
    let site: WorldState = world;
    for (let x = -5.6; x < 5.8; x += 0.12) {
      for (let z = -5; z < 5.2; z += 0.4) {
        if (site.decorations.length >= MAX_DECORATIONS) break;
        const result = addDecoration(site, "mossy-log", { x, z, turn: Math.PI / 2 });
        if (result.ok) site = { ...site, decorations: result.decorations };
      }
    }
    expect(site.decorations.length).toBeGreaterThan(12);
    const [before, after] = [habitatOf(SEED, world.plants), habitatOf(SEED, world.plants, site.decorations)];
    const own = obstaclesOf(site.decorations);
    const lost = before.spots.filter(({ x, z }) => !after.isWalkable(x, z) && !own.some((patch) => Math.hypot(patch.x - x, patch.z - z) < patch.radius + 0.32));
    expect(lost.length).toBeLessThanOrEqual(3);
  }, 20_000);

  it("stops at a sensible number", () => {
    const decorations = Array.from({ length: MAX_DECORATIONS }, (_, i): Decoration => ({ id: `placed-${i}`, item: "pebble-path", x: 0, z: 0, turn: 0 }));
    expect(refusal("flower-pot", OPEN, { ...world, decorations })).toBe("too-many");
  });
});

describe("placing and taking back", () => {
  it("moves one item from the satchel to the island and back", () => {
    const start: WorldState = { ...world, inventory: [{ item: "flower-pot", count: 2 }] };
    const result = placeItem(start, "flower-pot", { ...OPEN, turn: -TURN_STEP });
    if (!result.ok) throw new Error(result.reason);
    expect(countOf(result.inventory, "flower-pot")).toBe(1);
    expect(result.placed).toMatchObject({ id: "placed-1", item: "flower-pot", x: OPEN.x, z: OPEN.z });
    expect(result.placed.turn).toBeCloseTo(Math.PI * 2 - TURN_STEP, 2);
    const back = takeBack({ ...start, ...result }, "placed-1");
    expect(back).toMatchObject({ ok: true, item: "flower-pot", decorations: [], inventory: start.inventory });
  });

  it("changes nothing when it is refused", () => {
    expect(placeItem(world, "flower-pot", OPEN)).toEqual({ ok: false, reason: "not-owned" });
    expect(placeItem({ ...world, inventory: [{ item: "flower-pot", count: 1 }] }, "flower-pot", { ...PLACES.pond, turn: 0 })).toEqual({ ok: false, reason: "water" });
    expect(takeBack(world, "placed-1")).toEqual({ ok: false, reason: "not-there" });
    const full = Array.from({ length: POCKETS }, () => ({ item: "stone" as const, count: 20 }));
    expect(takeBack({ ...placed("flower-pot", OPEN), inventory: full }, "placed-1")).toEqual({ ok: false, reason: "full" });
  });

  it("never gives two decorations the same id", () => {
    let site = placed("flower-pot", OPEN);
    site = placed("flower-pot", { ...OPEN, x: OPEN.x - 0.6 }, site);
    const back = takeBack(site, "placed-1");
    if (!back.ok) throw new Error(back.reason);
    expect(placed("flower-pot", OPEN, { ...site, decorations: back.decorations }).decorations.map(({ id }) => id)).toEqual(["placed-2", "placed-3"]);
  });

  it("gives every decoration a matching object to select", () => {
    const site = placed("garden-bench", OPEN, placed("flower-pot", { ...OPEN, z: OPEN.z - 0.8 }));
    const objects = createDecorationObjects(island, site.decorations);
    expect(objects.map(({ id }) => id)).toEqual(["placed-1", "placed-2"]);
    expect(objects[1]).toMatchObject({ kind: { name: "Garden bench", actions: ["inspect", "put-away"] }, parts: [{ asset: "garden-bench", index: 0 }] });
  });
});

describe("creatures and decorations", () => {
  it("walk around whatever was placed", () => {
    let garden: WorldState = world;
    for (const [item, x, z] of [["garden-bench", 0, 1.7], ["mossy-log", -1, 2], ["stone-birdbath", 1, -0.4], ["ring-stone", 0.4, 4.5], ["moon-orb", 3.9, 1.5]] as const) {
      const spot = findRoom(garden, item, { x, z, turn: 0.4 })!;
      garden = placed(item, spot, garden);
    }
    const obstacles = obstaclesOf(garden.decorations);
    // Everybody gets a moment to walk away from where something was put.
    garden = advanceWorld(garden, 20_000).world;
    const at = new Set<string>();
    for (let tick = 20; tick < 2000; tick++) {
      garden = advanceWorld(garden, (tick + 1) * 1000).world;
      for (const creature of garden.creatures) {
        const { x, z } = whereaboutsAt(creature, garden.tick);
        const closest = Math.min(...obstacles.map((patch) => Math.hypot(patch.x - x, patch.z - z) - patch.radius));
        expect(closest, `${creature.name} at ${tick}`).toBeGreaterThan(0.02);
        at.add(`${creature.id}:${Math.round(x)},${Math.round(z)}`);
      }
    }
    expect(at.size).toBeGreaterThan(40);
  }, 30_000);

  it("stop when something is put in front of them, and only then", () => {
    const [walker, sitter] = world.creatures;
    const creatures = [
      { ...walker!, x: OPEN.x - 1, z: OPEN.z, path: [[OPEN.x - 1, OPEN.z], [OPEN.x + 1, OPEN.z]] as const, speed: 0.3, behavior: "wander" as const, updatedAt: 0, until: 9 },
      { ...sitter!, x: -4, z: 2, path: [], updatedAt: 0, until: 50 },
    ];
    const after = placed("flower-pot", OPEN, { ...world, creatures });
    expect(after.creatures[0]).toMatchObject({ behavior: "idle", path: [] });
    expect(after.creatures[0]!.x).toBeCloseTo(OPEN.x - 1);
    expect(after.creatures[1]).toBe(creatures[1]);
  });
});

describe("aiming", () => {
  it("finds the ground under a line of sight", () => {
    const [x, z] = [0.4, 4];
    const [y, eye] = [island.heightAt(x, z), [3, 9, 14] as const];
    const length = Math.hypot(x - eye[0], y - eye[1], z - eye[2]);
    const hit = aimAtGround(island, eye, [(x - eye[0]) / length, (y - eye[1]) / length, (z - eye[2]) / length]);
    expect(hit![0]).toBeCloseTo(x, 1);
    expect(hit![1]).toBeCloseTo(z, 1);
  });
  it("misses the sky", () => {
    expect(aimAtGround(island, [0, 5, 12], [0, 0.2, -1])).toBeNull();
    expect(aimAtGround(island, [0, 5, 30], [0, -1, 0])).toBeNull();
  });
});

describe("planning", () => {
  const setUp = (options: Partial<PlannerOptions> = {}) => {
    let plan: Plan | null = null;
    let owned = 1;
    const place = vi.fn<PlannerOptions["place"]>(() => {
      owned--;
      return { ok: true };
    });
    const planner = createPlanner({
      check: (_, { x }) => (x > 1 ? { ok: false, reason: "edge" } : { ok: true }),
      suggest: () => ({ x: 0, z: 0, turn: 0 }),
      isOwned: () => owned > 0,
      place,
      output: (next) => (plan = next),
      ...options,
    });
    return { planner, place, plan: () => plan, own: (count: number) => (owned = count) };
  };

  it("starts only with something that can be placed and is there", () => {
    const { planner, plan, own } = setUp();
    expect(planner.begin("daisy")).toBe(false);
    own(0);
    expect(planner.begin("flower-pot")).toBe(false);
    expect(plan()).toBeNull();
    own(1);
    expect(planner.begin("flower-pot")).toBe(true);
    expect(plan()).toMatchObject({ item: "flower-pot", x: 0, z: 0, verdict: { ok: true }, isPinned: false });
  });

  it("follows the pointer until it is set down, and judges every step", () => {
    const { planner, plan } = setUp();
    planner.begin("flower-pot");
    planner.follow(2, 0);
    expect(plan()).toMatchObject({ x: 2, verdict: { ok: false, reason: "edge" } });
    planner.setDown(0.5, 1);
    planner.follow(2, 0);
    expect(plan()).toMatchObject({ x: 0.5, z: 1, verdict: { ok: true }, isPinned: true });
    planner.setDown(0.2, 0.2);
    planner.nudge(0.1, 0);
    planner.rotate(TURN_STEP);
    expect(plan()!.x).toBeCloseTo(0.3);
    expect(plan()!.turn).toBe(TURN_STEP);
  });

  it("places once and ends, or carries on while there are more", () => {
    const suggest = vi.fn<PlannerOptions["suggest"]>(() => ({ x: 0, z: 0, turn: 0 }));
    const { planner, plan, place, own } = setUp({ suggest });
    own(2);
    planner.begin("flower-pot");
    planner.setDown(0.5, 1);
    expect(planner.confirm()).toEqual({ ok: true });
    expect(suggest).toHaveBeenLastCalledWith("flower-pot", { x: 0.5, z: 1, turn: 0 });
    expect(plan()).toMatchObject({ x: 0, isPinned: false });
    expect(planner.confirm()).toEqual({ ok: true });
    expect(plan()).toBeNull();
    expect(planner.confirm()).toEqual({ ok: false, reason: "nothing-planned" });
    expect(place).toHaveBeenCalledTimes(2);
  });

  it("stays in hand when the world says no", () => {
    const { planner, plan } = setUp({ place: () => ({ ok: false, reason: "water" }) });
    planner.begin("flower-pot");
    expect(planner.confirm()).toEqual({ ok: false, reason: "water" });
    expect(plan()).not.toBeNull();
  });

  it("leaves nothing behind when cancelled", () => {
    const { planner, plan, place } = setUp();
    planner.begin("flower-pot");
    planner.setDown(0.5, 1);
    planner.cancel();
    expect(plan()).toBeNull();
    planner.follow(1, 1);
    planner.rotate(1);
    expect(plan()).toBeNull();
    expect(place).not.toHaveBeenCalled();
  });
});
