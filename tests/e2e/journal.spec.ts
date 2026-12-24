import { expect, type Page, test } from "@playwright/test";
import { editSave, openGame, panel } from "./helpers";

/** Where things stand in the opening view at 1280 × 720. */
const COTTAGE = [535, 250] as const;
const BLOSSOM = [880, 150] as const;
const POND = [715, 440] as const;

const book = (page: Page) => page.getByRole("dialog", { name: "Journal" });
const tab = (page: Page, name: string) => book(page).getByRole("tab", { name });
const openPage = (page: Page) => book(page).getByRole("article", { name: "Open page" });
const entry = (page: Page, id: string) => book(page).locator(`[data-entry="${id}"]`);
const openJournal = async (page: Page, section?: string) => {
  await page.getByRole("button", { name: /^Journal/ }).click();
  await expect(tab(page, "Journey")).toBeVisible();
  if (section) await tab(page, section).click();
};
const found = (...ids: string[]) => ids.map((id) => ({ id, tick: 60 }));
const NINE = found(..."daisy tulip lavender bluebell toadstool bridge lantern fern birch".split(" ").map((kind) => `nature:${kind}`));

test("the journal opens from the island, starts out empty but inviting, and closes again", async ({ page }) => {
  await openGame(page);
  await openJournal(page);
  await expect(book(page).getByText("The field journal of")).toBeVisible();
  await expect(book(page).getByText("There is room for a drawing here")).toBeVisible();
  await expect(book(page).locator("[data-milestone]")).toHaveCount(6);
  await expect(book(page).locator("[data-reached=true]")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(book(page)).toBeHidden();
  await openJournal(page, "Creatures");
  await expect(book(page).getByText("0 of 15 found")).toBeVisible();
  await expect(book(page).getByText("This page is waiting for you")).toBeVisible();
  await book(page).getByRole("button", { name: "Close journal" }).click();
  await expect(book(page)).toBeHidden();
  // Clicks reach the island again.
  await page.mouse.click(...POND);
  await expect(panel(page, "Pond")).toBeVisible();
});

test("every category can be turned to", async ({ page }) => {
  await openGame(page);
  await openJournal(page);
  for (const [name, heading] of [["Creatures", "Creatures"], ["Plants", "Plants"], ["Nature", "Nature & Resources"], ["Secrets", "Island Secrets"], ["Memories", "Memories"]] as const) {
    await tab(page, name).click();
    await expect(tab(page, name)).toHaveAttribute("aria-selected", "true");
    await expect(book(page).getByRole("heading", { level: 2, name: heading })).toBeVisible();
    await expect(book(page).locator("[data-entry]").first()).toBeVisible();
  }
});

test("looking at something writes it down once, and it is still there after a reload", async ({ page }) => {
  await openGame(page);
  await editSave(page, { weather: "sunny" });
  await openGame(page);
  await openJournal(page, "Nature");
  await expect(entry(page, "nature:cottage")).toHaveAccessibleName(/^Not found yet/);
  await page.keyboard.press("Escape");

  await page.mouse.click(...COTTAGE);
  await expect(page.getByRole("button", { name: /In your journal/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Journal, 1 new" })).toBeVisible();
  await openJournal(page, "Nature");
  await expect(entry(page, "nature:cottage")).toHaveAccessibleName(/, new$/);
  await entry(page, "nature:cottage").click();
  await expect(openPage(page).getByText(/^Day 1, 7:/)).toBeVisible();
  const title = await openPage(page).getByRole("heading", { level: 3 }).innerText();
  await page.keyboard.press("Escape");
  // Having been read, it is no longer new.
  await expect(page.getByRole("button", { name: "Journal", exact: true })).toBeVisible();
  // Looking again adds nothing.
  await page.mouse.click(...POND);
  await page.mouse.click(...COTTAGE);

  await openGame(page);
  await openJournal(page, "Nature");
  await expect(entry(page, "nature:cottage")).toHaveAccessibleName(title);
  const { discoveries } = (await editSave(page)).world;
  expect(discoveries.filter(({ id }) => id === "nature:cottage")).toHaveLength(1);
});

test("what has not been found shows a hint and never what it is", async ({ page }) => {
  await openGame(page);
  await openJournal(page, "Secrets");
  await entry(page, "secret:blossom-tree-1").click();
  await expect(openPage(page).getByRole("heading", { name: "Not found yet" })).toBeVisible();
  // Not even in the markup, for anyone who looks there.
  expect(await book(page).evaluate((element) => element.innerHTML)).not.toMatch(/lavender door/i);
  await page.keyboard.press("Escape");

  await page.mouse.click(...BLOSSOM);
  const tree = panel(page, "Old blossom tree");
  await tree.getByRole("button", { name: "Inspect" }).click();
  await tree.getByRole("button", { name: "Discover" }).click();
  await openJournal(page, "Secrets");
  await entry(page, "secret:blossom-tree-1").click();
  await expect(openPage(page).getByRole("heading", { name: "The lavender door" })).toBeVisible();
  await expect(openPage(page).getByText("Rare")).toBeVisible();
  await tab(page, "Memories").click();
  await expect(entry(page, "memory:first-discovery")).toHaveAccessibleName(/The first secret/);
});

test("entries can be searched and filtered", async ({ page }) => {
  await openGame(page);
  await editSave(page, { discoveries: NINE });
  await openGame(page);
  await openJournal(page, "Nature");
  await expect(book(page).getByText("9 of 23 found")).toBeVisible();
  const cards = book(page).locator("[data-entry]");
  await expect(cards).toHaveCount(23);
  await book(page).getByRole("button", { name: "Found", exact: true }).click();
  await expect(cards).toHaveCount(9);
  await book(page).getByRole("button", { name: "Still to find" }).click();
  await expect(cards).toHaveCount(14);
  await book(page).getByRole("button", { name: "All", exact: true }).click();
  const search = book(page).getByRole("searchbox");
  await search.fill("lavend");
  await expect(cards).toHaveCount(1);
  await search.fill("dragon");
  await expect(book(page).getByText("Nothing in the journal goes by that name.")).toBeVisible();
});

test("a milestone is celebrated once, brings its reward, and stays", async ({ page }) => {
  await openGame(page);
  await editSave(page, { weather: "sunny", discoveries: [...NINE, ...found("secret:blossom-tree-1", "secret:stream")] });
  await openGame(page);
  await openJournal(page);
  await expect(book(page).locator('[data-milestone="first-steps"]').getByRole("img", { name: "9 of 10" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.mouse.click(...COTTAGE);
  const note = page.getByRole("button", { name: /A new page in your journal/ });
  await expect(note).toContainText("First Steps", { timeout: 10_000 });
  await expect(note).toContainText("A map of the island");
  await note.click();
  await expect(book(page).locator('[data-milestone="first-steps"]')).toHaveAttribute("data-reached", "true");
  await expect(book(page).getByRole("figure")).toBeVisible();
  await book(page).getByRole("button", { name: "Wanderer" }).click();
  await expect(book(page).getByText("kept by a Wanderer")).toBeVisible();

  await openGame(page);
  await expect(page.getByRole("button", { name: /A new page in your journal/ })).toHaveCount(0);
  await openJournal(page);
  await expect(book(page).getByText("kept by a Wanderer")).toBeVisible();
  const { journal } = (await editSave(page)).world;
  expect(journal.milestones.map(({ id }) => id)).toEqual(["first-steps"]);
  expect(journal.title).toBe("first-steps");
});

test("the last thing on the way to Little Artisan teaches a new recipe", async ({ page }) => {
  await openGame(page);
  await editSave(page, { discoveries: found("made:garden-bench", "made:flower-pot", "made:mossy-log"), inventory: [{ item: "stone", count: 20 }] });
  await openGame(page);
  const satchel = page.getByRole("dialog", { name: "Satchel and crafting" });
  await page.getByRole("button", { name: "Satchel", exact: true }).click();
  await satchel.getByRole("tab", { name: "Crafting" }).click();
  await expect(satchel.getByRole("button", { name: /Reading stand/ })).toHaveCount(0);
  await satchel.getByRole("button", { name: /Pebble path/ }).first().click();
  await satchel.getByRole("button", { name: "Make", exact: true }).click();
  await expect(satchel.getByRole("button", { name: /Reading stand/ })).toHaveCount(1);
});

test("an island from version 4 keeps everything, and its history becomes the first pages", async ({ page }) => {
  await openGame(page);
  const bench = { id: "decoration-1", item: "garden-bench", x: -1.2, z: 1.75, turn: 0 };
  const before = await editSave(page, {
    version: 4, tick: 4000, inventory: [{ item: "daisy", count: 3 }], decorations: [bench],
    discoveries: [{ id: "secret:stream", tick: 1234 }], only: { species: "mossling", activity: "resting", behavior: "rest", x: 0, z: 2 },
  });
  expect(before).toMatchObject({ version: 4, world: { discoveries: [{ objectId: "stream", tick: 1234 }] } });
  expect(before.world.journal).toBeUndefined();
  await openGame(page);
  await openJournal(page, "Secrets");
  await expect(book(page).getByText("1 of 13 found")).toBeVisible();
  const { version, world } = await editSave(page);
  expect(version).toBe(5);
  expect(world.inventory).toEqual(before.world.inventory);
  expect(world.decorations).toEqual([bench]);
  expect(world.plants.map(({ id }) => id)).toEqual(before.world.plants.map(({ id }) => id));
  expect(world.creatures.map(({ id, name }) => [id, name])).toEqual(before.world.creatures.map(({ id, name }) => [id, name]));
  expect(world.discoveries).toContainEqual(expect.objectContaining({ id: "secret:stream", tick: 1234 }));
  expect(world.discoveries).toContainEqual(expect.objectContaining({ id: "made:garden-bench", isEarlier: true }));
  // Nobody has been met yet as far as anyone knows, so nobody is in it.
  expect(world.discoveries.filter(({ id }) => id.startsWith("creature:"))).toEqual([]);
});

for (const [name, size] of [["a phone", { width: 390, height: 844 }], ["a small phone", { width: 360, height: 640 }], ["a tablet", { width: 820, height: 1180 }], ["a phone on its side", { width: 844, height: 390 }]] as const) {
  test(`fits ${name}`, async ({ page }) => {
    await page.setViewportSize(size);
    await openGame(page);
    await editSave(page, { discoveries: NINE });
    await openGame(page);
    await openJournal(page);
    for (const section of ["Memories", "Creatures", "Nature"]) await tab(page, section).click();
    await entry(page, "nature:tulip").click();
    await expect(openPage(page).getByRole("heading", { level: 3 })).toBeVisible();
    // Nothing sticks out sideways, and the drawing keeps its place.
    const tooWide = await book(page).evaluate((element) =>
      [element, ...element.querySelectorAll("*")].filter((part) => getComputedStyle(part).overflowX !== "visible" && getComputedStyle(part).textOverflow !== "ellipsis" && !part.matches(".sr-only") && part.scrollWidth > part.clientWidth + 1).map((part) => part.outerHTML.slice(0, 160)),
    );
    expect(tooWide).toEqual([]);
    if (size.width < 640) {
      await expect(entry(page, "nature:daisy")).toBeHidden();
      await openPage(page).getByRole("button", { name: /^Back to/ }).click();
      await expect(openPage(page)).toBeHidden();
    }
    await expect(entry(page, "nature:daisy")).toBeVisible();
    await book(page).getByRole("button", { name: "Close journal" }).click();
    await expect(book(page)).toBeHidden();
  });
}

/** How many points of the meadow, seen from close by, are dark at one moment and shine at another. Lamps are always lit, and grass never shines. */
async function wandering(page: Page) {
  const shots: string[] = [];
  for (let i = 0; i < 6; i++) {
    shots.push((await page.screenshot({ clip: { x: 230, y: 400, width: 340, height: 90 } })).toString("base64"));
    await page.waitForTimeout(400);
  }
  return page.evaluate(async (shots) => {
    const lights = await Promise.all(
      shots.map(async (data) => {
        const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
        const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
        context.drawImage(image, 0, 0);
        const { data: pixels } = context.getImageData(0, 0, image.width, image.height);
        return Array.from({ length: pixels.length / 4 }, (_, i) => Math.min(pixels[i * 4]!, pixels[i * 4 + 1]!));
      }),
    );
    return lights[0]!.filter((_, i) => Math.max(...lights.map((shot) => shot[i]!)) > 220 && Math.min(...lights.map((shot) => shot[i]!)) < 150).length;
  }, shots);
}

test("fireflies come to the player's decorations at night, once they are earned", async ({ page }) => {
  // One fewer than Garden Keeper asks for, or the game would award it right away.
  const decorations = [-1.6, -1.2, -0.8, -0.4].map((x, i) => ({ id: `decoration-${i + 1}`, item: "flower-pot", x, z: 1.75, turn: 0 }));
  const night = { tick: 960, weather: "sunny", decorations } as const;
  const counts: number[] = [];
  await openGame(page);
  for (const milestones of [[], [{ id: "garden-keeper", tick: 60 }]]) {
    await editSave(page, { ...night, journal: { milestones, read: 0, title: null, cover: "moss" } });
    await openGame(page);
    // The island that was prepared, and not a new one: it is night, and the journal is as it was left.
    await expect(page.getByText(/^Day 1, 23:/)).toBeVisible();
    for (let i = 0; i < 12; i++) await page.keyboard.press("=");
    await page.waitForTimeout(1800);
    counts.push(await wandering(page));
  }
  expect(counts[1]).toBeGreaterThan(counts[0]! + 100);
});
