import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.E2E_PORT ?? 3210);
// Windows ships with Edge, so no browser download is needed there.
const channel = process.env.PLAYWRIGHT_CHANNEL ?? (process.platform === "win32" ? "msedge" : undefined);

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  // Each worker renders WebGL; more than two starves the others.
  workers: 2,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  timeout: 45_000,
  expect: { timeout: 15_000 },
  use: { baseURL: `http://localhost:${port}`, trace: "retain-on-failure" },
  projects: [{ name: "desktop", use: { ...devices["Desktop Chrome"], channel } }],
  webServer: {
    // Runs against the production build: run `npm run build` first.
    command: `npx next start -p ${port}`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
    // Tests never talk to an AI service, whatever is set up on this computer.
    env: { CREATURE_TALK_AI: "off", ANTHROPIC_API_KEY: "" },
  },
});
