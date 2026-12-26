import { expect, test } from "@playwright/test";
import { colorOf, editSave, openGame, panel } from "./helpers";

/** Where the old stone stands in the opening view at 1280 × 720. The composition is the same on every island. */
const WAYSTONE = [871, 298] as const;
const secrets = ["blossom-tree-1", "stream", "sprout"].map((id, i) => ({ id: `secret:${id}`, tick: 10 + i }));

test("the waystone keeps its meaning to itself until the island is known a little", async ({ page }) => {
  await openGame(page);
  await editSave(page, { tick: 300, weather: "sunny", discoveries: secrets.slice(0, 2) });
  await openGame(page);
  await page.mouse.click(...WAYSTONE);
  const stone = panel(page, "Old waystone");
  await expect(stone).toBeVisible();
  await expect(stone.getByRole("button", { name: "Discover" })).toHaveCount(0);
  await stone.getByRole("button", { name: "Inspect" }).click();
  await expect(stone).toContainText("Whoever knows three of them could follow the rest");
  await expect(page.getByRole("button", { name: "Go to Moonrest" })).toHaveCount(0);
});

test("reading the waystone opens the way to Moonrest, for good", async ({ page }) => {
  test.slow();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await openGame(page);
  const before = await editSave(page, { tick: 300, weather: "sunny", discoveries: secrets });
  await openGame(page);
  await page.mouse.click(...WAYSTONE);
  const stone = panel(page, "Old waystone");
  await stone.getByRole("button", { name: "Discover" }).click();
  await expect(stone).toContainText("a map to Moonrest");
  const visit = page.getByRole("button", { name: "Go to Moonrest" });
  await expect(visit).toBeVisible();

  // The camera really goes there, and comes back.
  const middle = { x: 420, y: 330, width: 440, height: 260 };
  const home = await colorOf(page, middle);
  await visit.click();
  await page.waitForTimeout(2500);
  const there = await colorOf(page, middle);
  expect(Math.abs(there.red - home.red) + Math.abs(there.green - home.green) + Math.abs(there.blue - home.blue)).toBeGreaterThan(8);
  await page.getByRole("button", { name: "Reset view" }).click();

  // What lives there is stored with the rest of the island, once.
  for (let visits = 0; visits < 2; visits++) {
    const { version, world } = await editSave(page);
    expect(version).toBe(7);
    expect(world.creatures.filter(({ species }) => species === "nimbling")).toHaveLength(3);
    expect(world.plants).toHaveLength(before.world.plants.length + 6);
    expect(world.plants.slice(0, before.world.plants.length).map(({ id }) => id)).toEqual(before.world.plants.map(({ id }) => id));
    await openGame(page);
    await expect(visit).toBeVisible();
  }
  expect(errors).toEqual([]);
});
