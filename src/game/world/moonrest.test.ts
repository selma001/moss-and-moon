import { describe, expect, it } from "vitest";
import { habitatOf } from "@/game/creatures/habitat";
import { record } from "@/game/discovery/journal";
import { tallyOf } from "@/game/discovery/pages";
import { gather } from "@/game/gathering/gathering";
import { checkPlacement } from "@/game/placement/placement";
import { advanceWorld } from "@/game/simulation/engine";
import { groundOf } from "@/game/terrain/ground";
import { isBridgeOpen, MOONREST, WAYSTONE_ID, WAYSTONE_SECRET } from "@/game/terrain/moonrest";
import { settleMoonrest } from "./moonrest";
import { createWorld, type WorldState } from "./world";

const SEED = 2728666226;
const secret = (objectId: string) => ({ type: "secret-found", objectId }) as const;
const found = (from: WorldState, ...ids: string[]) => ids.map(secret).reduce(record, from);
const closed = createWorld(SEED, 0);
const reader = found(closed, "blossom-tree-1", "stream", "sprout");
const open = settleMoonrest(found(reader, WAYSTONE_ID));
const isThere = ({ x, z }: { x: number; z: number }) => groundOf(SEED).island.moonrest.reachAt(x, z) < 1;

describe("the way to Moonrest", () => {
  it("opens only for someone who knows three secrets of the island", () => {
    expect(isBridgeOpen(found(closed, WAYSTONE_ID).discoveries)).toBe(false);
    expect(isBridgeOpen(found(closed, "blossom-tree-1", "stream", WAYSTONE_ID).discoveries)).toBe(false);
    expect(reader.discoveries.filter(({ id }) => id.startsWith("secret:"))).toHaveLength(3);
    expect(isBridgeOpen(found(reader, WAYSTONE_ID).discoveries)).toBe(true);
  });

  it("keeps everything over there out of reach until then", () => {
    for (const id of ["moonstones-1", "silver-willow-1"]) {
      expect(gather(reader, id).ok, id).toBe(false);
      expect(gather(open, id).ok, id).toBe(true);
      expect(record(reader, { type: "looked", objectId: id })).toBe(reader);
    }
    expect(found(reader, "silver-willow-1")).toBe(reader);
    expect(found(open, "silver-willow-1").discoveries.at(-1)?.id).toBeDefined();
    expect(checkPlacement(reader, "flower-pot", { x: MOONREST.x - 0.2, z: MOONREST.z - 0.1, turn: 0 })).toMatchObject({ ok: false, reason: "edge" });
  });

  it("is never built over, on either side", () => {
    const { from, to, length } = groundOf(SEED).island.crossing;
    const beyond = (by: number) => ({ x: from[0] + ((to[0] - from[0]) * by) / length, z: from[1] + ((to[1] - from[1]) * by) / length, turn: 0 });
    for (const world of [open, closed]) {
      expect(checkPlacement(world, "flower-pot", beyond(0)).ok).toBe(false);
      expect(checkPlacement(world, "flower-pot", beyond(-0.45))).toMatchObject({ ok: false, reason: "landing" });
    }
    expect(checkPlacement(open, "flower-pot", beyond(length + 0.2))).toMatchObject({ ok: false, reason: "landing" });
    // Elsewhere on Moonrest there is room.
    const free = habitatOf(SEED, open.plants, [], true).spots.filter((spot) => spot.kind === "open" && isThere(spot));
    expect(free.some(({ x, z }) => checkPlacement(open, "flower-pot", { x, z, turn: 0 }).ok)).toBe(true);
  });

  it("takes no ground away from the creatures on the island, and one or two places to stand at most", () => {
    for (const seed of [1, 99, SEED]) {
      const [before, after] = [habitatOf(seed, [], [], false), habitatOf(seed, [], [], true)];
      const { island } = groundOf(seed);
      const kept = new Set(after.spots.map(({ id }) => id));
      expect(before.spots.filter(({ id }) => !kept.has(id)).length).toBeLessThanOrEqual(3);
      expect(before.spots.every(({ x, z }) => after.isWalkable(x, z))).toBe(true);
      expect(before.isWalkable(MOONREST.x, MOONREST.z)).toBe(false);
      const [start, goal] = [before.spots.find(({ kind }) => kind === "open")!, after.spots.find(({ x, z }) => island.moonrest.reachAt(x, z) < 1)!];
      expect(before.routeTo(goal, start.x, start.z)).toBeNull();
      expect(after.routeTo(goal, start.x, start.z), `seed ${seed}`).not.toBeNull();
    }
  });
});

describe("settling Moonrest", () => {
  it("does nothing while the way is closed", () => expect(settleMoonrest(reader)).toBe(reader));

  it("adds its plants and creatures once, and leaves everyone else alone", () => {
    expect(open.plants.slice(0, closed.plants.length)).toEqual(closed.plants);
    expect(open.creatures.slice(0, closed.creatures.length)).toEqual(reader.creatures);
    const [plants, creatures] = [open.plants.slice(closed.plants.length), open.creatures.slice(closed.creatures.length)];
    expect(plants).toHaveLength(6);
    expect(creatures.map(({ species }) => species)).toEqual(["nimbling", "nimbling", "nimbling"]);
    expect([...plants, ...creatures].every(isThere)).toBe(true);
    expect(new Set(open.creatures.map(({ name }) => name)).size).toBe(open.creatures.length);
    expect(settleMoonrest(open)).toBe(open);
  });

  it("works on every island: all of them stand on ground they can walk on", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const world = settleMoonrest({ ...createWorld(seed, 0), discoveries: [{ id: WAYSTONE_SECRET, tick: 0 }] });
      const habitat = habitatOf(seed, world.plants, [], true);
      const { island } = groundOf(seed);
      const living = world.creatures.filter(({ species }) => species === "nimbling");
      expect(living, `seed ${seed}`).toHaveLength(3);
      for (const { x, z } of living) expect(habitat.isWalkable(x, z)).toBe(true);
      for (const plant of world.plants.slice(-6)) {
        expect(island.moonrest.reachAt(plant.x, plant.z), `${plant.id} on ${seed}`).toBeLessThan(0.9);
        for (const at of [groundOf(seed).layout.placements["silver-willow"]![0]!, groundOf(seed).layout.placements.moonstones![0]!]) expect(Math.hypot(at.x - plant.x, at.z - plant.z), plant.id).toBeGreaterThan(0.5);
      }
    }
  });

  it("gives them a life there: they move about, stay well and turn up in the journal", () => {
    const start = Date.UTC(2026, 0, 1);
    let world: WorldState = { ...open, lastSimulatedAt: start };
    const visited = new Set<string>();
    for (let hour = 1; hour <= 24; hour++) {
      world = advanceWorld(world, start + hour * 60_000).world;
      for (const { id, species, activity } of world.creatures) if (species === "nimbling") visited.add(`${id} ${activity}`);
    }
    expect(visited.size).toBeGreaterThan(8);
    expect(world.plants.filter(({ species }) => species === "starflower" || species === "cloudberry").every(({ health }) => health > 0.5)).toBe(true);
    const { found: before } = tallyOf(world, "creatures");
    const nimbling = world.creatures.find(({ species }) => species === "nimbling")!;
    expect(tallyOf(record(world, { type: "looked", objectId: nimbling.id }), "creatures").found).toBe(before + 2);
  });
});
