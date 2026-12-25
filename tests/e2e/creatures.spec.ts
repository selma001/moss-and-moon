import { expect, type Page, test } from "@playwright/test";
import { colorOf, editSave, openGame, panel, type StoredWorld } from "./helpers";

/** A stretch of grass beside the path, and where it is on screen after zooming in, at 1280 × 720. */
const HERE = { x: -1.2, z: 1.75 };
const ON_SCREEN = [297, 478] as const;
const AROUND = { x: 247, y: 420, width: 100, height: 90 };
const MORNING = 200;

async function comeCloser(page: Page) {
  await openGame(page);
  for (let i = 0; i < 12; i++) await page.keyboard.press("=");
  await page.waitForTimeout(1800);
}
const who = ({ creatures }: StoredWorld) => creatures.map(({ id, species, name }) => `${id} ${species} ${name}`);
const chips = (page: Page) => page.getByRole("list", { name: "Right now" });

test.beforeEach(async ({ page }) => {
  await openGame(page);
});

test("a new island has inhabitants, who go about their day and are still there after a reload", async ({ page }) => {
  const { world: first } = await editSave(page);
  expect(new Set(first.creatures.map(({ species }) => species))).toEqual(new Set(["mossling", "lumi", "puffkin", "dewdrop"]));
  expect(first.creatures.length).toBeGreaterThan(8);

  await openGame(page);
  // Long enough for the island to be saved again.
  await page.waitForTimeout(16_000);
  const { world: later } = await editSave(page);
  expect(who(later)).toEqual(who(first));
  // They decided things and went places in the meantime.
  expect(later.creatures.filter(({ turn }, i) => turn > first.creatures[i]!.turn).length).toBeGreaterThan(3);
  expect(later.creatures.some(({ x, z }, i) => Math.hypot(x - first.creatures[i]!.x, z - first.creatures[i]!.z) > 0.3)).toBe(true);
});

test("each species can be told apart at a glance", async ({ page }) => {
  // Opens the island once for each of them.
  test.slow();
  const looks: Record<string, Awaited<ReturnType<typeof colorOf>>> = {};
  for (const species of ["mossling", "lumi", "puffkin", "dewdrop", "nobody"]) {
    const only = { species, behavior: "idle", activity: "looking-around", ...HERE };
    await editSave(page, { tick: MORNING, weather: "sunny", ...(species !== "nobody" && { only }) });
    await comeCloser(page);
    looks[species] = await colorOf(page, AROUND);
  }
  const all = Object.entries(looks);
  all.forEach(([name, a], i) => {
    for (const [other, b] of all.slice(0, i)) expect(Math.hypot(a.red - b.red, a.green - b.green, a.blue - b.blue), `${name} and ${other}`).toBeGreaterThan(6);
  });
});

test("a creature walks across the island on its own", async ({ page }) => {
  const start: [number, number] = [0.4, 1.2];
  // Off to the place this test watches, where it then stays.
  await editSave(page, { tick: MORNING, weather: "sunny", only: { species: "dewdrop", behavior: "wander", activity: "strolling", x: start[0], z: start[1], path: [start, [HERE.x, HERE.z]], speed: 0.2 } });
  await comeCloser(page);
  await expect(async () => {
    await page.mouse.click(...ON_SCREEN);
    await expect(page.getByText("Dewdrop", { exact: true })).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 25_000 });
  await expect(chips(page)).toContainText("Out for a stroll");
});

test("a creature can be pointed at, selected, inspected and discovered", async ({ page }) => {
  await editSave(page, { tick: MORNING, weather: "sunny", only: { species: "mossling", behavior: "sleep", activity: "sleeping", ...HERE } });
  const { world } = await editSave(page);
  const { name, id } = world.creatures[0]!;
  await comeCloser(page);
  await page.mouse.move(...ON_SCREEN);
  await expect(page.locator("canvas")).toHaveCSS("cursor", "pointer");
  await page.mouse.click(...ON_SCREEN);

  const card = panel(page, name);
  await expect(card.getByRole("heading", { name })).toBeVisible();
  await expect(card.getByText("Mossling", { exact: true })).toBeVisible();
  await expect(card.getByText("Curious and gentle.")).toBeVisible();
  await expect(chips(page)).toContainText("Fast asleep");
  await card.getByRole("button", { name: "Inspect" }).click();
  await expect(card.getByText("Curled up, it could pass for a mossy stone.")).toBeVisible();
  await card.getByRole("button", { name: "Discover" }).click();
  await expect(card.getByText(`${name} has a favourite place`)).toBeVisible();

  // What was learned about it is remembered.
  expect((await editSave(page)).world.discoveries.map((discovery) => discovery.id)).toEqual(expect.arrayContaining([`creature:${id}`, `favourite:${id}`]));
});

test("creatures answer in character when the player turns to them", async ({ page }) => {
  await editSave(page, { tick: MORNING, weather: "sunny", only: { species: "puffkin", behavior: "idle", activity: "looking-around", ...HERE } });
  await comeCloser(page);
  await page.mouse.click(...ON_SCREEN);
  await expect(chips(page)).toContainText("Greeting you");
});

test("a Lumi would rather not be watched", async ({ page }) => {
  await editSave(page, { tick: 15 * 60, weather: "sunny", only: { species: "lumi", behavior: "idle", activity: "looking-around", ...HERE } });
  await comeCloser(page);
  await page.mouse.click(...ON_SCREEN);
  await expect(chips(page)).toContainText("Slipping away");
  // On some islands the nearest hiding place is almost half a minute away.
  test.slow();
  await expect(chips(page)).toContainText("Hiding", { timeout: 45_000 });
});

test("an island saved before there were creatures gets them, and keeps everything else", async ({ page }) => {
  const { world: before } = await editSave(page, { version: 2, tick: 4000 });
  await openGame(page);
  const { version, world } = await editSave(page);
  expect(version).toBe(6);
  expect(world.creatures.length).toBeGreaterThan(8);
  expect(world.creatures.every(({ spawnedAt }) => spawnedAt === 4000)).toBe(true);
  expect(world.plants.map(({ id }) => id)).toEqual(before.plants.map(({ id }) => id));
  expect(world.tick).toBeGreaterThanOrEqual(4000);
});
