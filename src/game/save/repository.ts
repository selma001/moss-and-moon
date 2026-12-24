import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { WorldState } from "@/game/world/world";
import { decodeSave, encodeSave } from "./codec";

interface SaveDatabase extends DBSchema {
  saves: { key: "current" | "previous"; value: unknown };
  /** Unreadable saves are moved here instead of being deleted. */
  quarantine: { key: number; value: { at: number; detail: string; raw: unknown } };
}

export type LoadResult =
  | { status: "empty" }
  | { status: "loaded"; world: WorldState; from: "current" | "previous" }
  | { status: "damaged" }
  | { status: "newer-version" };

export interface SaveRepository {
  load(now: number): Promise<LoadResult>;
  save(world: WorldState, now: number): Promise<void>;
  clear(): Promise<void>;
}

export const DATABASE_NAME = "moss-and-moon";

export function createSaveRepository(name: string = DATABASE_NAME): SaveRepository {
  let connection: Promise<IDBPDatabase<SaveDatabase>> | undefined;

  const connect = () => {
    connection ??= openDB<SaveDatabase>(name, 1, {
      upgrade(db) {
        db.createObjectStore("saves");
        db.createObjectStore("quarantine", { autoIncrement: true });
      },
      terminated() {
        connection = undefined;
      },
    }).catch((error: unknown) => {
      connection = undefined;
      throw error;
    });
    return connection;
  };

  return {
    async load(now) {
      const tx = (await connect()).transaction(["saves", "quarantine"], "readwrite");
      const saves = tx.objectStore("saves");
      let foundDamage = false;
      let result: LoadResult | undefined;

      for (const slot of ["current", "previous"] as const) {
        const raw = await saves.get(slot);
        if (raw === undefined) continue;

        const decoded = decodeSave(raw);
        if (decoded.ok) {
          result = { status: "loaded", world: decoded.world, from: slot };
          break;
        }
        // Leave it untouched: a newer build can still read it.
        if (decoded.reason === "newer-version") {
          result = { status: "newer-version" };
          break;
        }
        foundDamage = true;
        await tx.objectStore("quarantine").add({ at: now, detail: decoded.detail, raw });
        await saves.delete(slot);
      }

      await tx.done;
      return result ?? { status: foundDamage ? "damaged" : "empty" };
    },

    async save(world, now) {
      const tx = (await connect()).transaction("saves", "readwrite");
      const current = await tx.store.get("current");
      if (current !== undefined) await tx.store.put(current, "previous");
      await tx.store.put(encodeSave(world, now), "current");
      await tx.done;
    },

    async clear() {
      await (await connect()).clear("saves");
    },
  };
}
