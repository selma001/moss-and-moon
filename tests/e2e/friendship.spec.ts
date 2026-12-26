import { expect, type Page, test } from "@playwright/test";
import { editSave, openGame, panel } from "./helpers";

/** A stretch of grass beside the path, and where it is on screen after zooming in, at 1280 × 720. */
const HERE = { x: -1.2, z: 1.75 };
const ON_SCREEN = [297, 478] as const;
const MORNING = 200;
const NIGHT = 15 * 60;

const standing = (species: string) => ({ species, behavior: "idle", activity: "looking-around", ...HERE });
const chips = (page: Page) => page.getByRole("list", { name: "Right now" });
async function comeCloser(page: Page) {
  await openGame(page);
  for (let i = 0; i < 12; i++) await page.keyboard.press("=");
  await page.waitForTimeout(1800);
}
const bondOf = (creature: string, warmth: number, lastVisitAt = 100) => ({ creature, warmth, metAt: 50, visits: 6, lastVisitAt, gifts: [] });

test.beforeEach(async ({ page }) => openGame(page));

test("a creature takes a gift, warms to the player, and remembers it after a reload", async ({ page }) => {
  await editSave(page, { tick: MORNING, weather: "sunny", only: standing("puffkin"), inventory: [{ item: "stone", count: 2 }, { item: "garden-bench", count: 1 }] });
  const { name } = (await editSave(page)).world.creatures[0]!;
  await comeCloser(page);
  await page.mouse.click(...ON_SCREEN);
  const card = panel(page, name);
  await expect(card.getByText("Just met")).toBeVisible();

  await card.getByRole("button", { name: "Give a gift" }).click();
  const choices = card.getByRole("group", { name: "Give a gift" });
  await expect(choices.getByRole("button")).toHaveCount(1);
  await choices.getByRole("button", { name: "Smooth stone" }).click();
  await expect(card.getByText("delighted that you thought of it")).toBeVisible();
  // One present a day is plenty.
  await expect(card.getByRole("button", { name: "Give a gift" })).toBeHidden();

  const { world } = await editSave(page);
  expect(world.inventory).toContainEqual({ item: "stone", count: 1 });
  expect(world.bonds).toMatchObject([{ visits: 1, gifts: [{ item: "stone", count: 1 }] }]);
  await openGame(page);
  await page.getByRole("button", { name: /^Journal/ }).click();
  await page.getByRole("tab", { name: "Creatures" }).click();
  await page.locator(`[data-entry="creature:${world.creatures[0]!.id}"]`).click();
  const friendship = page.getByRole("region", { name: "Friendship" });
  await expect(friendship.getByText("You brought it a smooth stone on day 1.")).toBeVisible();
  await expect(friendship.getByText("You have not found out yet. A gift might tell.")).toBeVisible();
  await page.getByRole("tab", { name: "Memories" }).click();
  await expect(page.getByRole("button", { name: /The first present/ })).toBeVisible();
});

test("a Lumi that trusts the player stays", async ({ page }) => {
  const { world } = await editSave(page);
  const lumi = world.creatures.find(({ species }) => species === "lumi")!.id;
  await editSave(page, { tick: NIGHT, weather: "sunny", only: standing("lumi"), bonds: [bondOf(lumi, 90)] });
  await comeCloser(page);
  await page.mouse.click(...ON_SCREEN);
  await expect(page.getByText("Good friend", { exact: true })).toBeVisible();
  await expect(chips(page)).toContainText("Dancing with you");
});

test("nobody holds an absence against the player", async ({ page }) => {
  const { world } = await editSave(page);
  const bonds = [bondOf(world.creatures[0]!.id, 70)];
  await editSave(page, { tick: 4000, bonds, hoursAgo: 6 });
  await openGame(page);
  const { world: after } = await editSave(page);
  expect(after.tick).toBeGreaterThan(20_000);
  expect(after.bonds).toEqual(bonds);
});

test("an island from before there was friendship keeps everything, and those who were met remember it", async ({ page }) => {
  const { world } = await editSave(page);
  const { id } = world.creatures[0]!;
  await editSave(page, { version: 5, tick: 4000, discoveries: [{ id: `creature:${id}`, tick: 700, about: id }], only: standing("mossling") });
  await openGame(page);
  const { version, world: after } = await editSave(page);
  expect(version).toBe(7);
  expect(after.bonds).toMatchObject([{ creature: id, metAt: 700, visits: 1, gifts: [] }]);
  expect(after.discoveries).toHaveLength(1);
});
