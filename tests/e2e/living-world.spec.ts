import { expect, type Page, test } from "@playwright/test";

/** Where things stand in the opening view at 1280 × 720. */
const HYDRANGEA = [673, 467] as const;
const BLOSSOM = [880, 150] as const;
const SKY = [100, 330] as const;

interface StoredPlant {
  id: string;
  stage: string;
  progress: number;
  water: number;
}
interface StoredWorld {
  tick: number;
  lastSimulatedAt: number;
  weather: { kind: string; previous: string; startedAt: number; endsAt: number };
  plants: StoredPlant[];
  discoveries: { objectId: string }[];
}
interface Change {
  version?: number;
  hoursAgo?: number;
  tick?: number;
  weather?: "sunny" | "cloudy" | "rainy" | "windy";
  stage?: string;
  water?: number;
}

const panel = (page: Page, name: string) => page.getByRole("region", { name });

async function openGame(page: Page) {
  await page.goto("/game");
  await expect(page.locator("[data-world=drawn]")).toBeVisible();
  // The veil has to lift before the island can be seen.
  await page.waitForTimeout(900);
}

/** Changes the stored island from outside the game, and returns what is stored. */
async function editSave(page: Page, change: Change = {}): Promise<{ version: number; world: StoredWorld }> {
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
        for (const plant of world.plants) {
          plant.updatedAt = Math.min(plant.updatedAt, world.tick);
          if (change.stage) Object.assign(plant, { stage: change.stage, progress: 0.5 });
          if (change.water !== undefined) plant.water = change.water;
        }
        if (change.version === 1) {
          for (const added of ["weather", "plants", "discoveries"]) delete world[added];
          save.version = 1;
        }
        if (Object.keys(change).length > 0) saves.put(save, "current");
        tx.oncomplete = () => resolve(save);
      };
    });
    db.close();
    return save;
  }, change);
}

/** Average colour of a part of the picture. */
async function colorOf(page: Page, clip = { x: 320, y: 60, width: 640, height: 480 }) {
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

test("shows the weather and the season, and rain changes the light", async ({ page }) => {
  await openGame(page);
  await expect(page.getByText("spring, sunny")).toBeVisible();
  await editSave(page, { weather: "sunny", tick: 300 });
  await openGame(page);
  const sunny = await colorOf(page);

  await editSave(page, { weather: "rainy", tick: 300 });
  await openGame(page);
  await expect(page.getByText("spring, rainy")).toBeVisible();
  const rainy = await colorOf(page);
  expect(rainy.brightness).toBeLessThan(sunny.brightness - 5);
  // Clouds take the warmth out of the picture.
  expect(rainy.red - rainy.blue).toBeLessThan(sunny.red - sunny.blue);
});

test("calls a cloudless night clear, not sunny", async ({ page }) => {
  await openGame(page);
  await editSave(page, { weather: "sunny", tick: 15 * 60 });
  await openGame(page);
  await expect(page.getByText("spring, clear")).toBeVisible();
});

test("shows each stage of a plant, in the world and in its panel", async ({ page }) => {
  const bed = { x: 640, y: 440, width: 65, height: 50 };
  await openGame(page);
  await editSave(page, { stage: "mature", weather: "sunny", tick: 300 });
  await openGame(page);
  const leaves = await colorOf(page, bed);
  await editSave(page, { stage: "flowering", weather: "sunny", tick: 300, water: 0.1 });
  await openGame(page);
  const flowers = await colorOf(page, bed);
  // Blue and lilac flowers over green leaves.
  expect(flowers.blue - flowers.green).toBeGreaterThan(leaves.blue - leaves.green + 8);

  await page.mouse.click(...HYDRANGEA);
  const hydrangea = panel(page, "Hydrangea");
  await expect(hydrangea).toContainText("In flower");
  await expect(hydrangea).toContainText("Dry soil");
  await hydrangea.getByRole("button", { name: "Inspect" }).click();
  await expect(hydrangea.getByRole("status")).toContainText("Round clusters of small flowers");
});

test("shows plants before they flower, clearly apart from soil and grass", async ({ page }) => {
  const poppies = { x: 480, y: 415, width: 60, height: 70 };
  const look = async (stage: string) => {
    await editSave(page, { stage, weather: "sunny", tick: 300 });
    await openGame(page);
    return colorOf(page, poppies);
  };
  await openGame(page);
  const seeds = await look("seed");
  const young = await look("young");
  // Poppy leaves are deeper and bluer than both.
  expect(young.blue - young.red).toBeGreaterThan(seeds.blue - seeds.red + 5);
});

test("grows and drinks while the player is away", async ({ page }) => {
  await openGame(page);
  const before = await editSave(page, { hoursAgo: 2 });
  await openGame(page);
  const { world } = await editSave(page);
  expect(world.tick).toBeGreaterThanOrEqual(before.world.tick + 7200);
  for (const plant of world.plants) {
    const earlier = before.world.plants.find(({ id }) => id === plant.id)!;
    expect([plant.stage, plant.progress], plant.id).not.toEqual([earlier.stage, earlier.progress]);
  }
});

test("remembers discoveries after a reload", async ({ page }) => {
  await openGame(page);
  await page.mouse.click(...BLOSSOM);
  const tree = panel(page, "Old blossom tree");
  await tree.getByRole("button", { name: "Discover" }).click();
  await expect(tree.getByRole("status")).toContainText("You discovered something");

  await page.reload();
  await expect(page.locator("[data-world=drawn]")).toBeVisible();
  await page.waitForTimeout(900);
  await page.mouse.click(...BLOSSOM);
  await expect(tree.getByRole("status")).toContainText("tiny lavender door");
  await expect(tree.getByRole("button", { name: "Discover" })).toHaveCount(0);
  expect((await editSave(page)).world.discoveries.map(({ objectId }) => objectId)).toEqual(["blossom-tree-1"]);
});

test("opens an island saved before plants and weather existed", async ({ page }) => {
  await openGame(page);
  const name = await page.getByRole("heading", { level: 1 }).innerText();
  await editSave(page, { version: 1 });
  await openGame(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  await expect(page.getByText(/couldn’t be read|damaged/)).toHaveCount(0);
  const save = await editSave(page);
  expect(save.version).toBe(2);
  expect(save.world.plants.length).toBeGreaterThan(10);
});

test("keeps the water flowing, and holds it still for calm motion", async ({ page }) => {
  const pond = { x: 660, y: 425, width: 60, height: 20 };
  const changes = async () => {
    await page.mouse.move(...SKY);
    const first = await page.screenshot({ clip: pond });
    await page.waitForTimeout(1200);
    return !first.equals(await page.screenshot({ clip: pond }));
  };
  await page.clock.setFixedTime(new Date());
  await openGame(page);
  expect(await changes()).toBe(true);
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByText("Still", { exact: true }).click();
  await page.getByRole("button", { name: "Done" }).click();
  await page.waitForTimeout(500);
  expect(await changes()).toBe(false);
});
