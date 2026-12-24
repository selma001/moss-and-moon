import "fake-indexeddb/auto";
import { openDB } from "idb";
import { beforeEach, describe, expect, it } from "vitest";
import { advanceWorld } from "@/game/simulation/engine";
import { createWorld } from "@/game/world/world";
import { decodeSave, encodeSave } from "./codec";
import { createSaveRepository, type SaveRepository } from "./repository";

const world = createWorld(9, 1000);
/** A save exactly as version 1 wrote it. Never update it: real players have these. */
const VERSION_1 = {
  format: "moss-and-moon",
  version: 1,
  savedAt: 1_800_000_000_000,
  world: { seed: 1234, islandName: "Bramblewick", createdAt: 1_799_000_000_000, tick: 30_410, lastSimulatedAt: 1_800_000_000_000 },
};

/** A save as version 2 wrote it. Never update it either. */
const VERSION_2 = {
  format: "moss-and-moon",
  version: 2,
  savedAt: 1_800_000_000_000,
  world: {
    seed: 1234,
    islandName: "Bramblewick",
    createdAt: 1_799_000_000_000,
    tick: 30_410,
    lastSimulatedAt: 1_800_000_000_000,
    weather: { kind: "rainy", previous: "cloudy", startedAt: 30_300, endsAt: 30_600, spell: 41 },
    plants: [
      { id: "sprout", species: "moonbell", x: 0.25, z: -1.25, stage: "flowering", progress: 0.4, water: 0.6, health: 0.9, plantedAt: 0, updatedAt: 30_410 },
      { id: "poppy-1", species: "poppy", x: -0.65, z: 4, stage: "young", progress: 0.2, water: 0.5, health: 1, plantedAt: 0, updatedAt: 30_410 },
    ],
    discoveries: [{ objectId: "blossom-tree-1", tick: 20_000 }],
  },
};

describe("version 2 saves", () => {
  it("keep everything they had and are joined by creatures", () => {
    const result = decodeSave(structuredClone(VERSION_2));
    if (!result.ok) throw new Error(result.detail);
    const { creatures, ...rest } = result.world;
    expect(rest).toEqual(VERSION_2.world);
    expect(creatures.length).toBeGreaterThan(8);
    expect(creatures.every(({ spawnedAt, updatedAt }) => spawnedAt === 30_410 && updatedAt === 30_410)).toBe(true);
    // Opening the same save again must not bring somebody else.
    expect(decodeSave(structuredClone(VERSION_2))).toEqual(result);
  });
});

describe("creatures in a save", () => {
  const [creature] = world.creatures;
  const withCreature = (change: object) => encodeSave({ ...world, creatures: [{ ...creature!, ...change }] }, 1);

  it("keep who they are and what they were doing", () => {
    const { world: later } = advanceWorld(world, world.lastSimulatedAt + 250_000);
    const result = decodeSave(JSON.parse(JSON.stringify(encodeSave(later, 1))));
    if (!result.ok) throw new Error(result.detail);
    expect(result.world.creatures).toEqual(later.creatures);
  });

  it.each([
    ["an unknown species", { species: "dragon" }],
    ["a position in the sky", { x: 900 }],
    ["a position that is not a number", { z: NaN }],
    ["a plan without an end", { until: 1e9 }],
    ["a plan that ends before it began", { updatedAt: 50, until: 40 }],
    ["a journey without speed", { path: [[0, 0], [1, 1]], speed: 0 }],
    ["an impossible character", { personality: { ...creature!.personality, curiosity: 4 } }],
  ])("are rejected with %s", (_, change) => expect(decodeSave(withCreature(change))).toMatchObject({ ok: false, reason: "invalid" }));

  it("are rejected as twins or as a crowd", () => {
    const crowd = Array.from({ length: 25 }, (_, i) => ({ ...creature!, id: `mossling-${i}` }));
    for (const creatures of [[creature!, creature!], crowd]) expect(decodeSave(encodeSave({ ...world, creatures }, 1))).toMatchObject({ ok: false, reason: "invalid" });
  });
});

describe("decodeSave", () => {
  it("round-trips through JSON", () => {
    const stored = JSON.parse(JSON.stringify(encodeSave(world, 2000)));
    expect(decodeSave(stored)).toEqual({ ok: true, world });
  });

  it.each([null, "text", {}, { ...encodeSave(world, 1), format: "other" }, encodeSave({ ...world, tick: -1 }, 1), encodeSave({ ...world, tick: NaN }, 1)])(
    "rejects invalid data (%#)",
    (raw) => expect(decodeSave(raw)).toMatchObject({ ok: false, reason: "invalid" }),
  );

  it("runs each migration in order", () => {
    const { islandName, ...rest } = world;
    const old = { ...encodeSave(world, 1), version: 1, world: { ...rest, title: islandName } };
    const migrations = {
      1: (w: unknown) => ({ ...(w as object), step: 1 }),
      2: (w: unknown) => ({ ...rest, islandName: `${(w as { title: string }).title}${(w as { step: number }).step}` }),
    };
    expect(decodeSave(old, migrations, 3)).toEqual({ ok: true, world: { ...world, islandName: `${islandName}1` } });
  });

  it("reports missing and failing migrations as invalid", () => {
    const save = { ...encodeSave(world, 1), version: 1 };
    const throws = { 1: () => { throw new Error("no"); } };
    expect(decodeSave(save, {}, 2)).toMatchObject({ ok: false, reason: "invalid" });
    expect(decodeSave(save, throws, 2)).toMatchObject({ ok: false, reason: "invalid" });
  });

  it("recognises saves from a newer build", () => {
    expect(decodeSave({ ...encodeSave(world, 1), version: 99 })).toMatchObject({ ok: false, reason: "newer-version" });
  });
});

describe("version 1 saves", () => {
  it("keep their island and gain weather, plants and an empty collection", () => {
    const result = decodeSave(structuredClone(VERSION_1));
    if (!result.ok) throw new Error(result.detail);
    expect(result.world).toMatchObject(VERSION_1.world);
    expect(result.world.discoveries).toEqual([]);
    expect(result.world.plants.map(({ id }) => id)).toContain("sprout");
    expect(result.world.plants.every(({ plantedAt, updatedAt }) => plantedAt === 30_410 && updatedAt === 30_410)).toBe(true);
    expect(result.world.weather).toMatchObject({ kind: "sunny", startedAt: 30_410 });
  });

  it("migrate the same way every time", () => {
    expect(decodeSave(VERSION_1)).toEqual(decodeSave(VERSION_1));
  });

  it("are set aside when they are damaged", () => {
    expect(decodeSave({ ...VERSION_1, world: { islandName: "Bramblewick" } })).toMatchObject({ ok: false, reason: "invalid" });
    expect(decodeSave({ ...VERSION_1, world: null })).toMatchObject({ ok: false, reason: "invalid" });
  });
});

describe("the living world in a save", () => {
  const [plant] = world.plants;
  it.each([
    ["an unknown species", { plants: [{ ...plant, species: "cactus" }] }],
    ["impossible water", { plants: [{ ...plant, water: 3 }] }],
    ["a missing stage", { plants: [{ ...plant, stage: undefined }] }],
    ["two plants with one id", { plants: [plant, plant] }],
    ["unknown weather", { weather: { ...world.weather, kind: "tornado" } }],
    ["a repeated discovery", { discoveries: [{ objectId: "sprout", tick: 1 }, { objectId: "sprout", tick: 2 }] }],
    ["a nameless discovery", { discoveries: [{ objectId: "", tick: 1 }] }],
  ])("rejects %s", (_, change) => {
    const raw = JSON.parse(JSON.stringify({ ...encodeSave(world, 1), world: { ...world, ...change } }));
    expect(decodeSave(raw)).toMatchObject({ ok: false, reason: "invalid" });
  });
});

describe("save repository", () => {
  let name: string;
  let repository: SaveRepository;
  let count = 0;

  beforeEach(async () => {
    name = `test-${count++}`;
    repository = createSaveRepository(name);
    expect(await repository.load(0)).toEqual({ status: "empty" });
  });

  const overwrite = async (slot: string, value: unknown) => {
    const db = await openDB(name);
    await db.put("saves", value, slot);
    db.close();
  };
  const quarantined = async () => {
    const db = await openDB(name);
    const all = await db.getAll("quarantine");
    db.close();
    return all;
  };

  it("loads what was saved", async () => {
    await repository.save(world, 5);
    expect(await repository.load(0)).toEqual({ status: "loaded", world, from: "current" });
  });

  it("falls back to the previous save and sets the damaged one aside", async () => {
    await repository.save(world, 5);
    await repository.save({ ...world, tick: 10 }, 6);
    await overwrite("current", { broken: true });
    expect(await repository.load(7)).toEqual({ status: "loaded", world, from: "previous" });
    expect(await quarantined()).toMatchObject([{ at: 7, raw: { broken: true } }]);
  });

  it("reports damage when no save is readable", async () => {
    await overwrite("current", "bad");
    await overwrite("previous", "worse");
    expect(await repository.load(0)).toEqual({ status: "damaged" });
    expect(await quarantined()).toHaveLength(2);
  });

  it("opens a version 1 save, and keeps the original as the previous one", async () => {
    await overwrite("current", VERSION_1);
    const loaded = await repository.load(0);
    if (loaded.status !== "loaded") throw new Error(loaded.status);
    expect(loaded.world.islandName).toBe("Bramblewick");
    await repository.save(loaded.world, 5);
    const db = await openDB(name);
    expect(await db.get("saves", "previous")).toEqual(VERSION_1);
    expect(await db.get("saves", "current")).toMatchObject({ version: 3 });
    db.close();
  });

  it("keeps discoveries", async () => {
    const discoveries = [{ objectId: "blossom-tree-1", tick: 4 }, { objectId: "sprout", tick: 9 }];
    await repository.save({ ...world, discoveries }, 5);
    expect(await repository.load(0)).toMatchObject({ status: "loaded", world: { discoveries } });
  });

  it("leaves a newer save untouched", async () => {
    const newer = { ...encodeSave(world, 1), version: 99 };
    await overwrite("current", newer);
    expect(await repository.load(0)).toEqual({ status: "newer-version" });
    expect(await quarantined()).toEqual([]);
    expect(await repository.load(0)).toEqual({ status: "newer-version" });
  });

  it("clears both slots", async () => {
    await repository.save(world, 5);
    await repository.save(world, 6);
    await repository.clear();
    expect(await repository.load(0)).toEqual({ status: "empty" });
  });
});
