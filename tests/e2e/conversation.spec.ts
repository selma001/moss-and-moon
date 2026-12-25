import { expect, type Page, test } from "@playwright/test";
import { editSave, openGame, panel } from "./helpers";

/** A stretch of grass beside the path, and where it is on screen after zooming in, at 1280 × 720. */
const HERE = { x: -1.2, z: 1.75 };
const ON_SCREEN = [297, 478] as const;
const MORNING = 200;
const DAY = 1440;

const standing = (species: string) => ({ species, behavior: "idle", activity: "looking-around", ...HERE });
const said = (page: Page) => page.getByRole("log", { name: "What was said" });

async function meet(page: Page) {
  const { name } = (await editSave(page)).world.creatures[0]!;
  await openGame(page);
  for (let i = 0; i < 12; i++) await page.keyboard.press("=");
  await page.waitForTimeout(1800);
  await page.mouse.click(...ON_SCREEN);
  const card = panel(page, name);
  await card.getByRole("button", { name: "Talk" }).click();
  await expect(said(page).locator("[data-from=creature]")).toHaveCount(1);
  return { card, name };
}

test("a creature talks about what it remembers, stays to listen, and nothing said changes the island", async ({ page }) => {
  const sent: string[] = [];
  page.on("request", (request) => request.method() === "POST" && request.url().includes("/api/") && sent.push(request.url()));
  await openGame(page);
  const { world } = await editSave(page);
  const pip = world.creatures.find(({ species }) => species === "puffkin")!.id;
  const bonds = [{ creature: pip, warmth: 40, metAt: 50, visits: 4, lastVisitAt: 3 * DAY + MORNING - 60, gifts: [{ item: "stone", count: 1, firstAt: 2 * DAY + MORNING, lastAt: 2 * DAY + MORNING }] }];
  await editSave(page, { tick: 3 * DAY + MORNING, weather: "rainy", only: standing("puffkin"), bonds });
  const { card } = await meet(page);
  const answers = said(page).locator("[data-from=creature]");

  await card.getByRole("button", { name: "How we met" }).click();
  await expect(answers.nth(1)).toContainText("3 days ago");
  await card.getByRole("button", { name: "How we met" }).click();
  await expect(answers.nth(2)).toContainText("a smooth stone yesterday");
  await card.getByRole("button", { name: "The weather" }).click();
  await expect(answers.nth(3)).toContainText("flat when it rains");
  // Without the server's help there is no field that leads nowhere.
  await expect(card.getByRole("textbox")).toHaveCount(0);

  await card.getByRole("button", { name: "Goodbye" }).click();
  await expect(card.getByText(/^Bye/)).toBeVisible();
  await expect(page.getByRole("list", { name: "Right now" })).toContainText("Greeting you");
  const { world: after } = await editSave(page);
  expect(after.bonds).toEqual(bonds);
  expect(JSON.stringify(after)).not.toContain("flat when it rains");
  expect(sent).toEqual([]);
});

test("a conversation works from the keyboard, and ends when the player turns away", async ({ page }) => {
  await openGame(page);
  await editSave(page, { tick: MORNING, weather: "sunny", only: standing("mossling") });
  const { card } = await meet(page);
  await expect(card.getByRole("group", { name: /^Talking to/ })).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(said(page).locator("[data-from=player]")).toHaveText(/How is your day\?/);
  await page.keyboard.press("Escape");
  await expect(said(page)).toBeHidden();
  await expect(card).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
});

test("somebody asleep is left in peace", async ({ page }) => {
  await openGame(page);
  await editSave(page, { tick: MORNING, only: { ...standing("mossling"), behavior: "sleep", activity: "sleeping" } });
  await openGame(page);
  for (let i = 0; i < 12; i++) await page.keyboard.press("=");
  await page.waitForTimeout(1800);
  await page.mouse.click(...ON_SCREEN);
  await expect(page.getByRole("button", { name: "Inspect" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Talk" })).toHaveCount(0);
});

test("the server answers nobody while conversations are switched off", async ({ page }) => {
  await page.goto("/");
  const [status, answer] = await page.evaluate(async () => [(await fetch("/api/talk", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })).status, await (await fetch("/api/talk")).json()]);
  expect(status).toBe(404);
  expect(answer).toEqual({ isOn: false });
});

test.describe("with the server's help, played by the test", () => {
  const answerWith = (page: Page, reply: (route: { request: { message: string; facts: Record<string, unknown> } }) => { status?: number; body: unknown }) =>
    page.route("/api/talk", async (route) => {
      if (route.request().method() === "GET") return route.fulfill({ json: { isOn: true } });
      const { status = 200, body } = reply({ request: route.request().postDataJSON() });
      await route.fulfill({ status, json: body });
    });

  test("the player can use their own words, and gets words back", async ({ page }) => {
    await openGame(page);
    await editSave(page, { tick: MORNING, weather: "sunny", only: standing("dewdrop"), inventory: [{ item: "stone", count: 2 }] });
    const asked: { message: string; facts: Record<string, unknown> }[] = [];
    await answerWith(page, ({ request }) => {
      asked.push(request);
      return { body: { reply: "Mm. Only when it is deep.", inventory: [{ item: "ring-stone", count: 99 }], action: "give" } };
    });
    const { card, name } = await meet(page);
    await card.getByRole("textbox", { name: `Say something to ${name}` }).fill("Do you dream about water?");
    await page.keyboard.press("Enter");
    await expect(said(page).locator("[data-from=creature]").nth(1)).toHaveText(/Mm\. Only when it is deep\.$/);
    expect(asked).toHaveLength(1);
    expect(asked[0]).toMatchObject({ message: "Do you dream about water?", facts: { name, species: "dewdrop" } });
    // Whatever else the answer holds is ignored.
    expect((await editSave(page)).world.inventory).toEqual([{ item: "stone", count: 2 }]);
  });

  for (const [what, answer] of [["fails", { status: 500, body: {} }], ["sends something else", { body: { reply: "<img src=x onerror=alert(1)>" } }]] as const) {
    test(`the creature still says something when the service ${what}`, async ({ page }) => {
      await openGame(page);
      await editSave(page, { tick: MORNING, weather: "sunny", only: standing("mossling") });
      await answerWith(page, () => answer);
      const { card } = await meet(page);
      await card.getByRole("textbox").fill("Hello there");
      await card.getByRole("button", { name: "Say", exact: true }).click();
      await expect(said(page).locator("[data-from=creature]").nth(1)).toContainText("nothing under it");
      await expect(said(page)).not.toContainText("img");
      await card.getByRole("button", { name: "Your day" }).click();
      await expect(said(page).locator("[data-from=creature]")).toHaveCount(3);
    });
  }
});
