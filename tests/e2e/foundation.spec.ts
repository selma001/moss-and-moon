import { expect, type Page, test } from "@playwright/test";

const world = (page: Page) => page.locator("[data-world=drawn]");
const islandName = (page: Page) => page.getByRole("heading", { level: 1 });

async function openGame(page: Page) {
  await page.goto("/game");
  await expect(world(page)).toBeVisible();
}

/** Rewrites stored saves from outside the game, as damage or time away would. */
async function editSaves(page: Page, edit: "damage-current" | "damage-all" | "one-hour-ago" | "newer-version") {
  await page.evaluate(async (kind) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("moss-and-moon");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("saves", "readwrite");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      const saves = tx.objectStore("saves");
      if (kind === "damage-current" || kind === "damage-all") saves.put({ broken: true }, "current");
      if (kind === "damage-all") saves.put({ broken: true }, "previous");
      const read = saves.get("current");
      read.onsuccess = () => {
        const save = read.result;
        if (kind === "newer-version") saves.put({ ...save, version: 99 }, "current");
        if (kind === "one-hour-ago") {
          save.world.lastSimulatedAt -= 3_600_000;
          saves.put(save, "current");
        }
      };
    });
    db.close();
  }, edit);
}

let problems: string[] = [];
test.beforeEach(({ page }) => {
  problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => {
    // Antivirus tools and extensions inject scripts that log their own errors.
    const isOurs = /^(https?:\/\/localhost|$)/.test(message.location().url);
    if (message.type() === "error" && isOurs) problems.push(message.text());
  });
});
test.afterEach(() => expect(problems).toEqual([]));

test("enters the game from the title screen and draws a world", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Visit your island" }).click();
  await expect(world(page)).toBeVisible();
  await expect(page.getByText(/^Day 1, 7:\d0$/)).toBeVisible();

  // The canvas shows a real scene: many distinct colours, not one flat fill.
  await page.waitForTimeout(900);
  const shot = (await page.screenshot()).toString("base64");
  const colors = await page.evaluate(async (data) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
    context.drawImage(image, 0, 0);
    const { data: pixels } = context.getImageData(image.width / 4, image.height / 3, image.width / 2, image.height / 2);
    const seen = new Set<number>();
    for (let i = 0; i < pixels.length; i += 4) seen.add((pixels[i]! >> 3) * 1024 + (pixels[i + 1]! >> 3) * 32 + (pixels[i + 2]! >> 3));
    return seen.size;
  }, shot);
  expect(colors).toBeGreaterThan(80);
});

test("does not load the 3D code on the title screen", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  expect(await page.evaluate(() => "__THREE__" in window)).toBe(false);
  await page.goto("/game");
  await expect(world(page)).toBeVisible();
  expect(await page.evaluate(() => "__THREE__" in window)).toBe(true);
});

test("keeps the island across reloads and simulates time away", async ({ page }) => {
  await openGame(page);
  const name = await islandName(page).innerText();
  await page.goto("/");
  await editSaves(page, "one-hour-ago");
  await openGame(page);
  await expect(islandName(page)).toHaveText(name);
  await expect(page.getByText(`Welcome back. 2 days went by on ${name}.`)).toBeVisible();
  await expect(page.getByText(/^Day 3, 19:\d0$/)).toBeVisible();
});

test("restores the previous save when the latest is damaged", async ({ page }) => {
  await openGame(page);
  const name = await islandName(page).innerText();
  await page.reload();
  await expect(world(page)).toBeVisible();
  await page.goto("/");
  await editSaves(page, "damage-current");
  await openGame(page);
  await expect(islandName(page)).toHaveText(name);
  await expect(page.getByText(/restored from the one before it/)).toBeVisible();
});

test("starts a new island when every save is damaged", async ({ page }) => {
  await openGame(page);
  await page.goto("/");
  await editSaves(page, "damage-all");
  await openGame(page);
  await expect(page.getByText(/couldn’t be read. It has been set aside/)).toBeVisible();
});

test("refuses to overwrite a save from a newer version", async ({ page }) => {
  await openGame(page);
  await page.goto("/");
  await editSaves(page, "newer-version");
  await page.goto("/game");
  await expect(page.getByRole("heading", { name: "Your island is from a newer version" })).toBeVisible();
});

test("remembers settings and asks before deleting an island", async ({ page }) => {
  await openGame(page);
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByText("Low", { exact: true }).click();
  await page.getByText("Still", { exact: true }).click();
  await page.reload();
  await expect(world(page)).toBeVisible();
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(page.getByRole("radio", { name: "Low" })).toBeChecked();
  await expect(page.getByRole("radio", { name: "Still" })).toBeChecked();

  await page.getByRole("button", { name: "Start a new island" }).click();
  await page.getByRole("button", { name: "Keep it" }).click();
  await page.getByRole("button", { name: "Start a new island" }).click();
  await page.getByRole("button", { name: /^Delete / }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByText(/Something small has started to grow here/)).toBeVisible();
});

/** The view as a coarse grid of brightness, so drifting petals barely count but a moved camera does. */
async function look(page: Page): Promise<number[]> {
  const shot = (await page.locator("canvas").screenshot()).toString("base64");
  return page.evaluate(async (data) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const context = new OffscreenCanvas(32, 18).getContext("2d")!;
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, 32, 18);
    const { data: pixels } = context.getImageData(0, 0, 32, 18);
    return Array.from({ length: 32 * 18 }, (_, i) => (pixels[i * 4]! + pixels[i * 4 + 1]! + pixels[i * 4 + 2]!) / 3);
  }, shot);
}
/** World time follows the wall clock, and the light with it. Frames and timers keep running. */
const holdSunStill = (page: Page) => page.clock.setFixedTime(new Date());

const difference = (a: number[], b: number[]) => a.reduce((sum, value, i) => sum + Math.abs(value - b[i]!), 0) / a.length;

test("turns, zooms and pans the camera, and finds the way back", async ({ page }) => {
  await holdSunStill(page);
  await openGame(page);
  await page.waitForTimeout(900);
  const start = await look(page);
  const settle = () => page.waitForTimeout(1500);
  const drag = async (button: "left" | "right", dx: number) => {
    await page.mouse.move(640, 400);
    await page.mouse.down({ button });
    await page.mouse.move(640 + dx, 400, { steps: 5 });
    await page.mouse.up({ button });
    await settle();
  };
  const reset = async () => {
    await page.getByRole("button", { name: "Reset view" }).click();
    await settle();
    await settle();
    expect(difference(start, await look(page))).toBeLessThan(3);
  };

  await drag("left", 350);
  expect(difference(start, await look(page))).toBeGreaterThan(6);
  await reset();

  await drag("right", 350);
  expect(difference(start, await look(page))).toBeGreaterThan(6);
  await reset();

  await page.mouse.move(640, 400);
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, -400);
  await settle();
  expect(difference(start, await look(page))).toBeGreaterThan(6);
  await reset();
});

test("keeps the player's view when the window is resized", async ({ page }) => {
  await holdSunStill(page);
  await openGame(page);
  await page.waitForTimeout(900);
  const start = await look(page);
  for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(1500);
  const turned = await look(page);
  await page.setViewportSize({ width: 1280, height: 640 });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.waitForTimeout(1500);
  const after = await look(page);
  expect(difference(turned, start)).toBeGreaterThan(6);
  expect(difference(turned, after)).toBeLessThan(3);
});

test("loads the lantern model, and no asset from another server", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  const model = page.waitForResponse(/\/models\/lantern\.glb$/);
  await openGame(page);
  expect((await model).status()).toBe(200);
  // Models, decoders and textures all come from this site.
  const assets = requests.filter((url) => /\.(glb|gltf|bin|wasm|png|jpe?g|hdr|exr)(\?|$)/.test(url));
  expect(assets.filter((url) => !url.startsWith("http://localhost"))).toEqual([]);
});

for (const [kind, answer] of [
  ["missing", { status: 404, body: "" }],
  ["broken", { status: 200, body: "this is not a model" }],
] as const) {
  test(`draws the island with a built-in lantern when the model file is ${kind}`, async ({ page }) => {
    await page.route("**/models/lantern.glb", (route) => route.fulfill(answer));
    const warning = page.waitForEvent("console", (message) => message.text().startsWith("Using the built-in model instead of /models/lantern.glb"));
    await openGame(page);
    await warning;
    await expect(world(page)).toBeVisible();
    await expect(islandName(page)).toBeVisible();
    // The browser and React both report the bad file; nothing else may go wrong.
    problems = problems.filter((problem) => !/404|lantern\.glb|JSON|GLTF/i.test(problem));
  });
}
