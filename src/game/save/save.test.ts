import "fake-indexeddb/auto";
import { openDB } from "idb";
import { beforeEach, describe, expect, it } from "vitest";
import { createWorld } from "@/game/world/world";
import { decodeSave, encodeSave } from "./codec";
import { createSaveRepository, type SaveRepository } from "./repository";

const world = createWorld(9, 1000);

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
    const old = { ...encodeSave(world, 1), world: { ...rest, title: islandName } };
    const migrations = {
      1: (w: unknown) => ({ ...(w as object), step: 1 }),
      2: (w: unknown) => ({ ...rest, islandName: `${(w as { title: string }).title}${(w as { step: number }).step}` }),
    };
    expect(decodeSave(old, migrations, 3)).toEqual({ ok: true, world: { ...world, islandName: `${islandName}1` } });
  });

  it("reports missing and failing migrations as invalid", () => {
    const save = encodeSave(world, 1);
    const throws = { 1: () => { throw new Error("no"); } };
    expect(decodeSave(save, {}, 2)).toMatchObject({ ok: false, reason: "invalid" });
    expect(decodeSave(save, throws, 2)).toMatchObject({ ok: false, reason: "invalid" });
  });

  it("recognises saves from a newer build", () => {
    expect(decodeSave({ ...encodeSave(world, 1), version: 99 })).toMatchObject({ ok: false, reason: "newer-version" });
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
