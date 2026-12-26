import { expect, test } from "@playwright/test";
import { colorOf, editSave, openGame, panel } from "./helpers";

/** Where things stand in the opening view at 1280 × 720. */
const HYDRANGEA = [673, 467] as const;
const BLOSSOM = [880, 150] as const;
const SKY = [100, 330] as const;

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
  expect((await editSave(page)).world.discoveries.filter(({ id }) => id === "secret:blossom-tree-1")).toHaveLength(1);
});

test("opens an island saved before plants and weather existed", async ({ page }) => {
  await openGame(page);
  const name = await page.getByRole("heading", { level: 1 }).innerText();
  await editSave(page, { version: 1 });
  await openGame(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  await expect(page.getByText(/couldn’t be read|damaged/)).toHaveCount(0);
  const save = await editSave(page);
  expect(save.version).toBe(7);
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
