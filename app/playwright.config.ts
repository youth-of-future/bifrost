import { defineConfig, devices } from "@playwright/test";

/** AP-09.1 end-to-end, accessibility and visual-regression tests (development only; never in the production build).
 * They run against the production build served under a sub-path by e2e/serve.mjs, with synthetic planner data only.
 * Run `npm run build` first, or use `npm run e2e`, which builds and then tests. */
const PORT = 4317;
export const BASE_URL = `http://127.0.0.1:${PORT}/bifrost/`;

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./e2e/.results",
  snapshotPathTemplate: "{testDir}/__screenshots__/{projectName}/{arg}{ext}",
  fullyParallel: true,
  workers: 4,
  retries: 0,
  reporter: [["list"], ["json", { outputFile: "./e2e/.results/report.json" }]],
  expect: {
    toHaveScreenshot: { maxDiffPixelRatio: 0.002, animations: "disabled", caret: "hide", scale: "css" },
  },
  use: {
    baseURL: BASE_URL,
    locale: "en-GB",
    timezoneId: "Europe/Copenhagen",
    trace: "retain-on-failure",
    serviceWorkers: "block",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 } },
    { name: "tablet", use: { ...devices["Desktop Chrome"], viewport: { width: 820, height: 1180 }, deviceScaleFactor: 1, hasTouch: true } },
    { name: "mobile", use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 } },
  ],
  webServer: {
    command: `node e2e/serve.mjs ${PORT} bifrost`,
    url: BASE_URL,
    reuseExistingServer: true,
    timeout: 20_000,
  },
});
