import "fake-indexeddb/auto";
import { openDB } from "idb";
import { beforeEach, describe, expect, it } from "vitest";
import { advanceWorld } from "@/game/simulation/engine";
import { WAYSTONE_SECRET } from "@/game/terrain/moonrest";
import { settleMoonrest } from "@/game/world/moonrest";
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

/** A save as version 3 wrote it. Never update it either. */
const VERSION_3 = {
  ...VERSION_2,
  version: 3,
  world: {
    ...VERSION_2.world,
    creatures: [
      {
        id: "mossling-1",
        species: "mossling",
        name: "Bracken",
        personality: { curiosity: 0.6, playfulness: 0.4, shyness: 0.3, sociability: 0.7, liveliness: 0.5 },
        favorite: "flower",
        behavior: "idle",
        activity: "looking-around",
        purpose: "visit",
        spot: null,
        focus: null,
        x: -1.5,
        z: 2.25,
        heading: 0.5,
        path: [],
        speed: 0,
        energy: 0.8,
        turn: 12,
        busyUntil: 0,
        spawnedAt: 100,
        updatedAt: 30_400,
        until: 30_420,
      },
    ],
  },
};
const NOTHING_CARRIED = { inventory: [], gathered: [], decorations: [] };
const NOBODY_KNOWN = { bonds: [], friendships: [] };
const NEW_JOURNAL = { milestones: [], read: 0, title: null, cover: "moss" };

/** A save as version 4 wrote it. Never update it either. */
const VERSION_4 = {
  ...VERSION_3,
  version: 4,
  world: {
    ...VERSION_3.world,
    discoveries: [{ objectId: "blossom-tree-1", tick: 20_000 }, { objectId: "mossling-1", tick: 25_000 }],
    inventory: [{ item: "daisy", count: 4 }, { item: "stone", count: 2 }, { item: "garden-bench", count: 1 }],
    gathered: [{ objectId: "daisy-1", gatheredAt: 30_200, readyAt: 30_560 }],
    decorations: [{ id: "placed-1", item: "mushroom-lantern", x: 1.5, z: 2.25, turn: 0.3927 }],
  },
};
/** A save as version 5 wrote it. Never update it either. */
const VERSION_5 = {
  ...VERSION_4,
  version: 5,
  world: {
    ...VERSION_4.world,
    discoveries: [
      { id: "species:mossling", about: "mossling-1", tick: 25_000 },
      { id: "creature:mossling-1", about: "mossling-1", tick: 25_000 },
      { id: "memory:first-creature", about: "mossling-1", tick: 25_000 },
      { id: "creature:lumi-9", about: "lumi-9", tick: 26_000 },
    ],
    journal: { milestones: [], read: 2, title: null, cover: "moss" },
  },
};
/** What the one secret in the older saves becomes. */
const REMEMBERED = [
  { id: "nature:blossom-tree", about: "blossom-tree-1", isEarlier: true, tick: 20_000 },
  { id: "secret:blossom-tree-1", about: "blossom-tree-1", tick: 20_000 },
  { id: "memory:first-discovery", about: "secret:blossom-tree-1", tick: 20_000 },
];

describe("version 4 saves", () => {
  const open = (save: object) => {
    const result = decodeSave(structuredClone(save));
    if (!result.ok) throw new Error(result.detail);
    return result.world;
  };

  it("keep everything they had and gain a journal", () => {
    const { discoveries, journal, bonds, friendships, ...kept } = open(VERSION_4);
    const { discoveries: secrets, ...before } = VERSION_4.world;
    expect(kept).toEqual(before);
    expect(journal).toEqual(NEW_JOURNAL);
    expect([bonds.length, friendships]).toEqual([1, []]);
    expect(secrets.every(({ objectId, tick }) => discoveries.some(({ id, tick: at }) => id.endsWith(`:${objectId}`) && at === tick))).toBe(true);
  });

  it("remember what the island proves, and mark what has no date of its own", () => {
    const { discoveries } = open(VERSION_4);
    expect(discoveries).toEqual(expect.arrayContaining([
      ...REMEMBERED,
      { id: "favourite:mossling-1", about: "mossling-1", tick: 25_000 },
      { id: "creature:mossling-1", about: "mossling-1", isEarlier: true, tick: 25_000 },
      { id: "nature:daisy", about: "daisy-1", isEarlier: true, tick: 30_200 },
      { id: "collected:stone", isEarlier: true, tick: 30_410 },
      { id: "made:mushroom-lantern", about: "mushroom-lantern", isEarlier: true, tick: 30_410 },
      { id: "memory:first-decoration", isEarlier: true, tick: 30_410 },
    ]));
    expect(discoveries.map(({ tick }) => tick)).toEqual(discoveries.map(({ tick }) => tick).toSorted((a, b) => a - b));
  });

  it("invent nothing for an island where nothing was found, taken or placed", () => {
    expect(open({ ...VERSION_4, world: { ...VERSION_4.world, discoveries: [], ...NOTHING_CARRIED } }).discoveries).toEqual([]);
  });

  it("drop secrets of things that do not exist", () => {
    expect(open({ ...VERSION_4, world: { ...VERSION_4.world, ...NOTHING_CARRIED, discoveries: [{ objectId: "dragon", tick: 5 }] } }).discoveries).toEqual([]);
  });

  it("are set aside when they are damaged", () => {
    for (const change of [{ decorations: "none" }, { discoveries: null }, { inventory: [{ item: "sword", count: 1 }] }]) expect(decodeSave({ ...VERSION_4, world: { ...VERSION_4.world, ...change } })).toMatchObject({ ok: false, reason: "invalid" });
  });
});

describe("version 5 saves", () => {
  it("keep everything, and whoever was met remembers it", () => {
    expect(decodeSave(structuredClone(VERSION_5))).toEqual({
      ok: true,
      world: { ...VERSION_5.world, bonds: [{ creature: "mossling-1", warmth: 5.6, metAt: 25_000, visits: 1, lastVisitAt: 25_000, gifts: [] }], friendships: [] },
    });
  });

  it("are set aside when they are damaged", () => expect(decodeSave({ ...VERSION_5, world: { ...VERSION_5.world, creatures: null } })).toMatchObject({ ok: false, reason: "invalid" }));
});

describe("version 6 saves", () => {
  const VERSION_6 = { ...VERSION_5, version: 6, world: { ...VERSION_5.world, bonds: [], friendships: [] } };
  it("are taken over as they are: Moonrest is waiting, and nothing else changes", () => expect(decodeSave(structuredClone(VERSION_6))).toEqual({ ok: true, world: VERSION_6.world }));

  it("keep who and what lives on Moonrest from then on", () => {
    const open = settleMoonrest({ ...world, discoveries: [{ id: WAYSTONE_SECRET, tick: 0 }] });
    expect(decodeSave(structuredClone(encodeSave(open, 0)))).toEqual({ ok: true, world: open });
  });
});

describe("friendship in a save", () => {
  const bond = { creature: "lumi-1", warmth: 31.5, metAt: 4, visits: 3, lastVisitAt: 400, gifts: [{ item: "glowcap", count: 2, firstAt: 9, lastAt: 400 }] } as const;
  const friendship = { between: ["lumi-1", "puffkin-2"], warmth: 12.4, since: 3, lastAt: 90 } as const;
  const kept = { ...world, tick: 900, bonds: [bond], friendships: [friendship] };

  it("comes back exactly as it was", () => expect(decodeSave(JSON.parse(JSON.stringify(encodeSave(kept, 1))))).toEqual({ ok: true, world: kept }));

  it.each([
    ["no bonds", { bonds: undefined }],
    ["endless warmth", { bonds: [{ ...bond, warmth: 101 }] }],
    ["a creature that remembers twice", { bonds: [bond, bond] }],
    ["an unknown gift", { bonds: [{ ...bond, gifts: [{ ...bond.gifts[0], item: "sword" }] }] }],
    ["a gift listed twice", { bonds: [{ ...bond, gifts: [bond.gifts[0], bond.gifts[0]] }] }],
    ["somebody who is their own friend", { friendships: [{ ...friendship, between: ["lumi-1", "lumi-1"] }] }],
    ["the same friendship twice", { friendships: [friendship, friendship] }],
  ])("is rejected with %s", (_, change) => expect(decodeSave(JSON.parse(JSON.stringify({ ...encodeSave(kept, 1), world: { ...kept, ...change } })))).toMatchObject({ ok: false, reason: "invalid" }));
});

describe("the journal in a save", () => {
  const kept = { ...world, tick: 500, discoveries: [{ id: "plant:poppy", about: "poppy-1", tick: 4 }, { id: "memory:first-rain", tick: 90 }], journal: { milestones: [{ id: "little-botanist", tick: 200 }], read: 1, title: "little-botanist", cover: "meadow" } } as const satisfies Partial<typeof world>;

  it("comes back exactly as it was", () => expect(decodeSave(JSON.parse(JSON.stringify(encodeSave(kept, 1))))).toEqual({ ok: true, world: kept }));

  it.each([
    ["an unknown discovery", { discoveries: [{ id: "plant:cactus", tick: 1 }] }],
    ["a discovery without a time", { discoveries: [{ id: "plant:poppy" }] }],
    ["an unknown milestone", { journal: { ...kept.journal, milestones: [{ id: "champion", tick: 1 }], title: null, cover: "moss" } }],
    ["a milestone reached twice", { journal: { ...kept.journal, milestones: [kept.journal.milestones[0], kept.journal.milestones[0]] } }],
    ["a title that was never earned", { journal: { ...kept.journal, title: "garden-keeper" } }],
    ["a cover that was never unlocked", { journal: { ...kept.journal, cover: "moonlit" } }],
    ["no journal", { journal: undefined }],
  ])("is rejected with %s", (_, change) => expect(decodeSave(JSON.parse(JSON.stringify({ ...encodeSave(kept, 1), world: { ...kept, ...change } })))).toMatchObject({ ok: false, reason: "invalid" }));
});

describe("version 3 saves", () => {
  it("keep everything they had and gain an empty satchel", () => {
    expect(decodeSave(structuredClone(VERSION_3))).toEqual({ ok: true, world: { ...VERSION_3.world, ...NOTHING_CARRIED, ...NOBODY_KNOWN, discoveries: REMEMBERED, journal: NEW_JOURNAL } });
  });

  it("are set aside when they are damaged", () => {
    expect(decodeSave({ ...VERSION_3, world: null })).toMatchObject({ ok: false, reason: "invalid" });
    expect(decodeSave({ ...VERSION_3, world: { ...VERSION_3.world, plants: "none" } })).toMatchObject({ ok: false, reason: "invalid" });
  });
});

describe("what the player carries and placed, in a save", () => {
  const full = {
    ...world,
    tick: 900,
    inventory: [{ item: "daisy", count: 20 }, { item: "daisy", count: 3 }, { item: "garden-bench", count: 1 }],
    gathered: [{ objectId: "daisy-1", gatheredAt: 800, readyAt: 1160 }],
    decorations: [{ id: "placed-1", item: "moon-orb", x: 1.5, z: 2.25, turn: 0.3927 }, { id: "placed-4", item: "pebble-path", x: 0, z: 1, turn: 0 }],
  } as const satisfies Partial<typeof world>;

  it("comes back exactly as it was", () => {
    expect(decodeSave(JSON.parse(JSON.stringify(encodeSave(full, 1))))).toEqual({ ok: true, world: full });
  });

  it.each([
    ["an unknown item", { inventory: [{ item: "sword", count: 1 }] }],
    ["a negative amount", { inventory: [{ item: "daisy", count: -2 }] }],
    ["nothing in a pocket", { inventory: [{ item: "daisy", count: 0 }] }],
    ["part of an item", { inventory: [{ item: "daisy", count: 1.5 }] }],
    ["an overfull pocket", { inventory: [{ item: "daisy", count: 21 }] }],
    ["too many pockets", { inventory: Array.from({ length: 31 }, () => ({ item: "daisy", count: 1 })) }],
    ["a missing satchel", { inventory: undefined }],
    ["something gathered twice at once", { gathered: [full.gathered[0], full.gathered[0]] }],
    ["something that never grows back", { gathered: [{ objectId: "daisy-1", gatheredAt: 0, readyAt: 1e9 }] }],
    ["growth that runs backwards", { gathered: [{ objectId: "daisy-1", gatheredAt: 50, readyAt: 40 }] }],
    ["a decoration that cannot be placed", { decorations: [{ ...full.decorations[0], item: "daisy" }] }],
    ["a decoration in the sky", { decorations: [{ ...full.decorations[0], x: 400 }] }],
    ["a decoration without a direction", { decorations: [{ ...full.decorations[0], turn: null }] }],
    ["two decorations with one id", { decorations: [full.decorations[0], full.decorations[0]] }],
    ["a crowd of decorations", { decorations: Array.from({ length: 41 }, (_, i) => ({ ...full.decorations[0], id: `placed-${i}` })) }],
  ])("is rejected with %s", (_, change) => {
    const raw = JSON.parse(JSON.stringify({ ...encodeSave(full, 1), world: { ...full, ...change } }));
    expect(decodeSave(raw)).toMatchObject({ ok: false, reason: "invalid" });
  });
});

describe("version 2 saves", () => {
  it("keep everything they had and are joined by creatures", () => {
    const result = decodeSave(structuredClone(VERSION_2));
    if (!result.ok) throw new Error(result.detail);
    const { creatures, ...rest } = result.world;
    expect(rest).toEqual({ ...VERSION_2.world, ...NOTHING_CARRIED, ...NOBODY_KNOWN, discoveries: REMEMBERED, journal: NEW_JOURNAL });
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
    expect(result.world).toMatchObject({ discoveries: [], ...NOTHING_CARRIED });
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
    ["a repeated discovery", { discoveries: [{ id: "secret:sprout", tick: 1 }, { id: "secret:sprout", tick: 2 }] }],
    ["a nameless discovery", { discoveries: [{ id: "", tick: 1 }] }],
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

  it.each([VERSION_1, VERSION_2, VERSION_3, VERSION_4, VERSION_5])("opens a version $version save, and keeps the original as the previous one", async (original) => {
    await overwrite("current", original);
    const loaded = await repository.load(0);
    if (loaded.status !== "loaded") throw new Error(loaded.status);
    expect(loaded.world.islandName).toBe("Bramblewick");
    await repository.save(loaded.world, 5);
    const db = await openDB(name);
    expect(await db.get("saves", "previous")).toEqual(original);
    expect(await db.get("saves", "current")).toMatchObject({ version: 7 });
    db.close();
  });

  it("keeps discoveries", async () => {
    const discoveries = [{ id: "secret:blossom-tree-1", tick: 4 }, { id: "secret:sprout", tick: 9 }];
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
