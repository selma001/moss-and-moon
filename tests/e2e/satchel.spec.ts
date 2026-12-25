import { expect, type Page, test } from "@playwright/test";
import { editSave, openGame, panel } from "./helpers";

/** Points on the untouched view at 1280 × 720. The large rock by the garden has several, because a tulip may stand in front of it. */
const ROCK = [[468, 388], [458, 380], [478, 382], [466, 398], [482, 396], [452, 392]] as const;
const POND = [715, 440] as const;

const selectRock = (page: Page) =>
  expect(async () => {
    for (const [x, y] of ROCK) {
      await page.mouse.click(x, y);
      if (await panel(page, "Mossy rock").isVisible()) return;
    }
    throw new Error("The rock was not found");
  }).toPass();
const satchel = (page: Page) => page.getByRole("dialog", { name: "Satchel and crafting" });
const openSatchel = async (page: Page, view: "Satchel" | "Crafting" = "Satchel") => {
  await page.getByRole("button", { name: "Satchel", exact: true }).click();
  await expect(satchel(page)).toBeVisible();
  if (view === "Crafting") await satchel(page).getByRole("tab", { name: "Crafting" }).click();
};
/** An island with these things in the satchel, and nobody walking through the picture. */
const startWith = async (page: Page, inventory: Record<string, number>, change: Parameters<typeof editSave>[1] = {}) => {
  await openGame(page);
  await editSave(page, { ...change, inventory: Object.entries(inventory).map(([item, count]) => ({ item, count })) });
  await openGame(page);
};
const stored = async (page: Page) => (await editSave(page)).world;

test("the satchel opens from the island, explains itself while empty, and closes again", async ({ page }) => {
  await openGame(page);
  await openSatchel(page);
  await expect(satchel(page).getByText("Your satchel is empty")).toBeVisible();
  await expect(satchel(page).getByText("0 of 30 pockets filled")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(satchel(page)).toBeHidden();
  await openSatchel(page);
  await satchel(page).getByRole("button", { name: "Close satchel" }).click();
  await expect(satchel(page)).toBeHidden();
});

test("things can be filtered by category and looked at", async ({ page }) => {
  await startWith(page, { daisy: 4, toadstool: 2, stone: 9, "garden-bench": 1 });
  await openSatchel(page);
  const pockets = satchel(page).getByRole("listitem").getByRole("button", { name: /, \d+$/ });
  await expect(pockets).toHaveCount(4);
  await satchel(page).getByRole("button", { name: "Mushrooms", exact: true }).click();
  await expect(pockets).toHaveCount(1);
  await expect(satchel(page).getByRole("region", { name: "Red toadstool" })).toContainText("You have 2.");
  await satchel(page).getByRole("button", { name: "Seeds", exact: true }).click();
  await expect(satchel(page).getByText("Nothing here yet")).toBeVisible();
  await satchel(page).getByRole("button", { name: "Everything", exact: true }).click();
  await pockets.nth(2).click();
  await expect(satchel(page).getByRole("region", { name: "Smooth stone" })).toContainText("You have 9.");
  // From a material straight to what it is good for.
  await satchel(page).getByRole("button", { name: "Pebble path" }).click();
  await expect(satchel(page).getByRole("tab", { name: "Crafting" })).toHaveAttribute("aria-selected", "true");
  await expect(satchel(page).getByRole("region", { name: "Pebble path" })).toBeVisible();
});

test("gathering fills the satchel, once, and is still there after a reload", async ({ page }) => {
  await startWith(page, { stone: 1 });
  await selectRock(page);
  await panel(page, "Mossy rock").getByRole("button", { name: "Gather" }).click();
  await expect(panel(page, "Mossy rock")).toContainText("+2 Smooth stone");
  await expect(panel(page, "Mossy rock")).toContainText("has not grown back yet");
  await expect(panel(page, "Mossy rock").getByRole("button", { name: "Gather" })).toHaveCount(0);
  await openSatchel(page);
  await expect(satchel(page).getByRole("button", { name: "Smooth stone, 3" })).toBeVisible();

  await page.reload();
  await expect(page.locator("[data-world=drawn]")).toBeVisible();
  await page.waitForTimeout(900);
  await selectRock(page);
  await expect(panel(page, "Mossy rock")).toContainText("has not grown back yet");
  const { inventory, gathered } = await stored(page);
  expect(inventory).toEqual([{ item: "stone", count: 3 }, { item: "moss", count: 1 }]);
  expect(gathered).toHaveLength(1);

  // A few hours later there is moss again.
  await editSave(page, { hoursAgo: 1 });
  await openGame(page);
  await selectRock(page);
  await expect(panel(page, "Mossy rock").getByRole("button", { name: "Gather" })).toBeVisible();
});

test("a full satchel says so and takes nothing", async ({ page }) => {
  await openGame(page);
  await editSave(page, { inventory: Array.from({ length: 30 }, () => ({ item: "daisy", count: 20 })) });
  await openGame(page);
  await selectRock(page);
  await panel(page, "Mossy rock").getByRole("button", { name: "Gather" }).click();
  await expect(panel(page, "Mossy rock")).toContainText(/satchel is full|no room/i);
  expect((await stored(page)).gathered).toEqual([]);
});

test("a recipe uses its ingredients, and only when there are enough", async ({ page }) => {
  await startWith(page, { branch: 9, stone: 3 });
  await openSatchel(page, "Crafting");
  await satchel(page).getByRole("button", { name: /^Garden bench/ }).click();
  const recipe = satchel(page).getByRole("region", { name: "Garden bench" });
  await expect(recipe.getByRole("listitem").first()).toContainText("9 / 5");
  await recipe.getByRole("button", { name: "Make" }).click();
  await expect(recipe).toContainText("Made and packed away. You have 1.");
  await expect(recipe.getByRole("listitem").first()).toContainText("4 / 5");
  await expect(recipe.getByRole("button", { name: "Make" })).toBeDisabled();

  // The first unknown recipe comes from a milestone, the second from a discovery.
  await satchel(page).getByRole("button", { name: "Not known yet" }).first().click();
  await expect(satchel(page).getByRole("region", { name: "Unknown recipe" })).toContainText("a gift from your journal");
  await satchel(page).getByRole("button", { name: "Not known yet" }).nth(1).click();
  await expect(satchel(page).getByRole("region", { name: "Unknown recipe" })).toContainText("mushrooms that grow in a circle");
  await satchel(page).getByRole("tab", { name: "Satchel" }).click();
  await expect(satchel(page).getByRole("button", { name: "Garden bench, 1" })).toBeVisible();
  expect((await stored(page)).inventory).toEqual([{ item: "branch", count: 4 }, { item: "stone", count: 1 }, { item: "garden-bench", count: 1 }]);
});

test("something made can be turned, placed, found again after a reload, and put away", async ({ page }) => {
  await startWith(page, { "flower-pot": 1 });
  await openSatchel(page);
  await satchel(page).getByRole("button", { name: "Place on the island" }).click();
  await expect(satchel(page)).toBeHidden();
  const bar = panel(page, "Placing: Tulip pot");
  const place = bar.getByRole("button", { name: "Place", exact: true });
  // It starts on a spot where it fits.
  await expect(place).toBeEnabled();

  await page.mouse.click(...POND);
  await expect(bar).toContainText("in the water");
  await expect(place).toBeDisabled();
  // While placing, a click does not select what is under it.
  await expect(panel(page, "Pond")).toHaveCount(0);

  // The meadow in front, wherever there is room for it.
  await expect(async () => {
    for (const y of [525, 510, 540, 495, 480, 395, 380]) {
      for (const x of [600, 560, 520, 640, 680, 440]) {
        await page.mouse.click(x, y);
        if (await place.isEnabled()) return;
      }
    }
    throw new Error("No room");
  }).toPass();
  await bar.getByRole("button", { name: "Turn left" }).click();
  await page.keyboard.press("q");
  await place.click();
  await expect(bar).toHaveCount(0);

  const { inventory, decorations } = await stored(page);
  expect(inventory).toEqual([]);
  expect(decorations).toHaveLength(1);
  expect(decorations[0]).toMatchObject({ id: "placed-1", item: "flower-pot" });

  await openGame(page);
  expect((await stored(page)).decorations).toEqual(decorations);
});

test("a placed decoration can be selected and put back", async ({ page }) => {
  await openGame(page);
  await editSave(page, { decorations: [{ id: "placed-1", item: "toadstool-seat", x: 0.4, z: 0.2, turn: 0 }] });
  await openGame(page);
  const seat = panel(page, "Toadstool seat");
  await expect(async () => {
    for (const y of [362, 368, 355]) {
      for (const x of [658, 652, 664]) {
        await page.mouse.click(x, y);
        if (await seat.isVisible()) return;
      }
    }
    throw new Error("The seat was not found");
  }).toPass();
  await seat.getByRole("button", { name: "Put in satchel" }).click();
  await expect(seat).toHaveCount(0);
  const { inventory, decorations } = await stored(page);
  expect({ inventory, decorations }).toEqual({ inventory: [{ item: "toadstool-seat", count: 1 }], decorations: [] });
});

test("placing can be cancelled, and nothing is lost", async ({ page }) => {
  await startWith(page, { "stone-birdbath": 1 });
  for (const cancel of [() => page.keyboard.press("Escape"), () => page.getByRole("button", { name: "Cancel" }).click()]) {
    await openSatchel(page);
    await satchel(page).getByRole("button", { name: "Place on the island" }).click();
    const bar = panel(page, "Placing: Stone birdbath");
    await expect(bar).toBeVisible();
    await cancel();
    await expect(bar).toHaveCount(0);
  }
  // Clicks reach the island again.
  await page.mouse.click(...POND);
  await expect(panel(page, "Pond")).toBeVisible();
  const { inventory, decorations } = await stored(page);
  expect({ inventory, decorations }).toEqual({ inventory: [{ item: "stone-birdbath", count: 1 }], decorations: [] });
});

test("an island from version 3 keeps everything and gains an empty satchel", async ({ page }) => {
  await openGame(page);
  const before = await editSave(page, { version: 3, stage: "flowering", only: { species: "mossling", activity: "resting", behavior: "rest", x: 0, z: 2 } });
  expect(before.version).toBe(3);
  expect(before.world.inventory).toBeUndefined();
  await openGame(page);
  const after = await editSave(page);
  expect(after.version).toBe(6);
  expect(after.world).toMatchObject({ inventory: [], gathered: [], decorations: [] });
  expect(after.world.plants.map(({ id }) => id)).toEqual(before.world.plants.map(({ id }) => id));
  expect(after.world.creatures.map(({ id, name }) => ({ id, name }))).toEqual(before.world.creatures.map(({ id, name }) => ({ id, name })));
});

test("creatures go on with their day while the satchel is open", async ({ page }) => {
  await openGame(page);
  await editSave(page, { only: { species: "mossling", activity: "strolling", behavior: "wander", x: 0, z: 1, path: [[0, 1], [0.6, 1]], speed: 0.3, seconds: 2 } });
  await openGame(page);
  await openSatchel(page);
  const turn = (await stored(page)).creatures[0]!.turn;
  await openGame(page);
  await openSatchel(page);
  await page.waitForTimeout(6000);
  expect((await stored(page)).creatures[0]!.turn).toBeGreaterThan(turn);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
  test("the satchel, crafting and placing fit the screen", async ({ page }) => {
    await startWith(page, { branch: 6, stone: 3, daisy: 2 });
    await openSatchel(page, "Crafting");
    await satchel(page).getByRole("button", { name: /^Garden bench/ }).tap();
    await satchel(page).getByRole("button", { name: "Make", exact: true }).tap();
    await satchel(page).getByRole("button", { name: "Place it" }).tap();
    const bar = panel(page, "Placing: Garden bench");
    await expect(bar.getByRole("button", { name: "Place", exact: true })).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await bar.getByRole("button", { name: "Place", exact: true }).tap();
    await expect(bar).toHaveCount(0);
    expect((await stored(page)).decorations).toHaveLength(1);
  });
});
