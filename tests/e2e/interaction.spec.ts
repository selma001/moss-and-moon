import { expect, type Page, test } from "@playwright/test";

/** Where things stand in the opening view at 1280 × 720. The composition is the same on every island. */
const COTTAGE = [535, 250] as const;
const BLOSSOM = [880, 150] as const;
const POND = [715, 440] as const;
const SKY = [100, 330] as const;

type Spot = readonly [x: number, y: number];
const canvas = (page: Page) => page.locator("canvas");
const panel = (page: Page, name: string) => page.getByRole("region", { name });
const anyPanel = (page: Page) => page.locator("section");
const expectCursor = (page: Page, cursor: string) => expect.poll(() => canvas(page).evaluate((element) => element.style.cursor)).toBe(cursor);

test.beforeEach(async ({ page }) => {
  await page.goto("/game");
  await expect(page.locator("[data-world=drawn]")).toBeVisible();
  // The veil has to lift before the island can be touched.
  await page.waitForTimeout(900);
});

async function drag(page: Page, [x, y]: Spot, dx: number, button: "left" | "right" = "left") {
  await page.mouse.move(x, y);
  await page.mouse.down({ button });
  await page.mouse.move(x + dx, y, { steps: 5 });
  await page.mouse.up({ button });
}

/** Average brightness of a small square of the picture. */
async function brightness(page: Page, [x, y]: Spot) {
  const shot = (await page.screenshot({ clip: { x: x - 20, y: y - 20, width: 40, height: 40 } })).toString("base64");
  return page.evaluate(async (data) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
    context.drawImage(image, 0, 0);
    const { data: pixels } = context.getImageData(0, 0, image.width, image.height);
    return pixels.reduce((sum, value, i) => (i % 4 === 3 ? sum : sum + value), 0) / (pixels.length * 0.75);
  }, shot);
}

test("lights up what is under the pointer, and lets go of it again", async ({ page }) => {
  await page.clock.setFixedTime(new Date());
  await page.mouse.move(...SKY);
  await expectCursor(page, "");
  // On a busy machine the picture takes a moment to settle.
  let before = 0;
  await expect(async () => {
    const last = before;
    before = await brightness(page, COTTAGE);
    expect(Math.abs(before - last)).toBeLessThan(0.5);
  }).toPass({ intervals: [600] });
  await page.mouse.move(...COTTAGE);
  await expectCursor(page, "pointer");
  await expect.poll(() => brightness(page, COTTAGE)).toBeGreaterThan(before + 5);
  await expect(anyPanel(page)).toHaveCount(0);
  await page.mouse.move(...SKY);
  await expectCursor(page, "");
  await expect.poll(() => brightness(page, COTTAGE)).toBeLessThan(before + 2);
});

test("selects, switches and deselects", async ({ page }) => {
  await expect(anyPanel(page)).toHaveCount(0);
  await page.mouse.click(...COTTAGE);
  await expect(panel(page, "Moss cottage")).toBeVisible();
  await expect(panel(page, "Moss cottage")).toContainText("Home");
  await expect(panel(page, "Moss cottage")).toContainText("red shingle roof");

  await page.mouse.click(...POND);
  await expect(panel(page, "Lily pond")).toBeVisible();
  await expect(anyPanel(page)).toHaveCount(1);

  await page.mouse.click(...SKY);
  await expect(anyPanel(page)).toHaveCount(0);

  await page.mouse.click(...POND);
  await page.getByRole("button", { name: "Close" }).click();
  await expect(anyPanel(page)).toHaveCount(0);
});

test("deselects with Escape, but closes an open dialog first", async ({ page }) => {
  await page.mouse.click(...COTTAGE);
  await expect(panel(page, "Moss cottage")).toBeVisible();
  await page.getByRole("button", { name: "Settings" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(panel(page, "Moss cottage")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(anyPanel(page)).toHaveCount(0);
});

test("dragging the camera neither selects nor deselects", async ({ page }) => {
  await drag(page, COTTAGE, 200);
  await drag(page, POND, 150, "right");
  await page.waitForTimeout(400);
  await expect(anyPanel(page)).toHaveCount(0);

  await page.getByRole("button", { name: "Reset view" }).click();
  await page.waitForTimeout(2500);
  await page.mouse.click(...BLOSSOM);
  await expect(panel(page, "Old blossom tree")).toBeVisible();
  await drag(page, SKY, 200);
  await page.waitForTimeout(400);
  await expect(panel(page, "Old blossom tree")).toBeVisible();
});

test("inspects an object and discovers its secret once", async ({ page }) => {
  await page.mouse.click(...BLOSSOM);
  const tree = panel(page, "Old blossom tree");
  await tree.getByRole("button", { name: "Inspect" }).click();
  await expect(tree.getByRole("status")).toContainText("seed-lights");
  await tree.getByRole("button", { name: "Discover" }).click();
  await expect(tree.getByRole("status")).toContainText("You discovered something");
  await expect(tree.getByRole("button", { name: "Discover" })).toHaveCount(0);

  await page.mouse.click(...COTTAGE);
  await expect(panel(page, "Moss cottage").getByRole("button", { name: "Discover" })).toHaveCount(0);
  await page.mouse.click(...BLOSSOM);
  await expect(tree.getByRole("status")).toContainText("tiny lavender door");
});

test("clears the selection when a new island begins", async ({ page }) => {
  await page.mouse.click(...COTTAGE);
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Start a new island" }).click();
  await page.getByRole("button", { name: /^Delete / }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(anyPanel(page)).toHaveCount(0);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("selects with a tap and keeps the panel on screen", async ({ page }) => {
    await page.touchscreen.tap(195, 460);
    const box = await anyPanel(page).boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    expect(box!.y + box!.height).toBeLessThanOrEqual(844);
    await page.touchscreen.tap(195, 200);
    await expect(anyPanel(page)).toHaveCount(0);
  });
});
