import { expect, type Page } from "@playwright/test";

export interface StoredPlant {
  id: string;
  stage: string;
  progress: number;
  water: number;
}
export interface StoredCreature {
  id: string;
  species: string;
  name: string;
  x: number;
  z: number;
  path: [number, number][];
  turn: number;
  spawnedAt: number;
}
export interface StoredWorld {
  tick: number;
  lastSimulatedAt: number;
  weather: { kind: string; previous: string; startedAt: number; endsAt: number };
  plants: StoredPlant[];
  creatures: StoredCreature[];
  bonds: { creature: string; warmth: number; metAt: number; visits: number; lastVisitAt: number; gifts: { item: string; count: number; firstAt: number; lastAt: number }[] }[];
  friendships: { between: [string, string]; warmth: number; since: number; lastAt: number }[];
  discoveries: { id: string; tick: number; about?: string; isEarlier?: boolean }[];
  journal: { milestones: { id: string; tick: number }[]; read: number; title: string | null; cover: string };
  inventory: { item: string; count: number }[];
  gathered: { objectId: string; gatheredAt: number; readyAt: number }[];
  decorations: { id: string; item: string; x: number; z: number; turn: number }[];
}
export interface Change {
  version?: number;
  hoursAgo?: number;
  tick?: number;
  weather?: "sunny" | "cloudy" | "rainy" | "windy";
  stage?: string;
  water?: number;
  inventory?: StoredWorld["inventory"];
  gathered?: StoredWorld["gathered"];
  decorations?: StoredWorld["decorations"];
  discoveries?: StoredWorld["discoveries"];
  journal?: StoredWorld["journal"];
  bonds?: StoredWorld["bonds"];
  friendships?: StoredWorld["friendships"];
  /**
   * Keeps only this creature, busy with this for the next few minutes. Creatures wander where they
   * like, so tests that look at something else leave them out: that is what happens by default.
   */
  only?: { species: string; activity: string; behavior: string; x: number; z: number; path?: [number, number][]; speed?: number; seconds?: number };
}

export const panel = (page: Page, name: string) => page.getByRole("region", { name });

export async function openGame(page: Page) {
  await page.goto("/game");
  await expect(page.locator("[data-world=drawn]")).toBeVisible();
  // The veil has to lift before the island can be seen.
  await page.waitForTimeout(900);
}

/** Changes the stored island from outside the game, and returns what is stored. */
export async function editSave(page: Page, change: Change = {}): Promise<{ version: number; world: StoredWorld }> {
  await page.goto("/");
  return page.evaluate(async (change) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("moss-and-moon");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const save = await new Promise<{ version: number; world: StoredWorld }>((resolve, reject) => {
      const tx = db.transaction("saves", "readwrite");
      tx.onerror = () => reject(tx.error);
      const saves = tx.objectStore("saves");
      const read = saves.get("current");
      read.onsuccess = () => {
        const save = read.result;
        const { world } = save;
        if (change.hoursAgo) world.lastSimulatedAt -= change.hoursAgo * 3_600_000;
        if (change.tick !== undefined) world.tick = change.tick;
        if (change.weather) world.weather = { kind: change.weather, previous: change.weather, startedAt: 0, endsAt: world.tick + 400, spell: 0 };
        for (const kept of ["inventory", "gathered", "decorations", "discoveries", "journal", "bonds", "friendships"] as const) if (change[kept]) Object.assign(world, { [kept]: change[kept] });
        for (const plant of world.plants) {
          plant.updatedAt = Math.min(plant.updatedAt, world.tick);
          if (change.stage) Object.assign(plant, { stage: change.stage, progress: 0.5 });
          if (change.water !== undefined) plant.water = change.water;
        }
        const isEdited = Object.keys(change).length > 0;
        const { only } = change;
        if (only) {
          const { seconds = 300, ...plan } = only;
          const chosen = world.creatures.find((creature: StoredCreature) => creature.species === only.species) ?? world.creatures[0]!;
          world.lastSimulatedAt = Date.now();
          world.creatures = [Object.assign(chosen, { path: [], heading: 0.3, focus: null, purpose: "visit" }, plan, { updatedAt: world.tick, until: world.tick + seconds, busyUntil: world.tick + (only.path ? seconds : 0) })];
        } else if (isEdited) world.creatures = [];
        if (change.version !== undefined && change.version < 6) {
          const added: Record<number, string[]> = { 2: ["weather", "plants", "discoveries"], 3: ["creatures"], 4: ["inventory", "gathered", "decorations"], 5: ["journal"], 6: ["bonds", "friendships"] };
          // Until version 5 only secrets were remembered, by the object they belong to.
          if (change.version < 5) Object.assign(world, { discoveries: world.discoveries.filter(({ id }: { id: string }) => id.startsWith("secret:")).map(({ id, tick }: { id: string; tick: number }) => ({ objectId: id.slice("secret:".length), tick })) });
          for (const [since, fields] of Object.entries(added)) if (Number(since) > change.version) for (const field of fields) delete world[field];
          save.version = change.version;
        }
        if (isEdited) saves.put(save, "current");
        tx.oncomplete = () => resolve(save);
      };
    });
    db.close();
    return save;
  }, change);
}

/** Average colour of a part of the picture. */
export async function colorOf(page: Page, clip = { x: 320, y: 60, width: 640, height: 480 }) {
  const shot = (await page.screenshot({ clip })).toString("base64");
  return page.evaluate(async (data) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
    context.drawImage(image, 0, 0);
    const { data: pixels } = context.getImageData(0, 0, image.width, image.height);
    const sum = [0, 0, 0];
    pixels.forEach((value, i) => i % 4 < 3 && (sum[i % 4]! += value));
    const [red, green, blue] = sum.map((total) => total / (pixels.length / 4)) as [number, number, number];
    return { red, green, blue, brightness: (red + green + blue) / 3 };
  }, shot);
}
