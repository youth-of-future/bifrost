// Every representative route renders a heading on the production build, served from a sub-path, with no console or
// page errors, no failed responses, no request leaving the local origin and no horizontal page overflow.
import { test, expect } from "@playwright/test";
import { prepare, go, importSynthetic, expectClean, pageOverflow } from "./helpers";
import { ROUTES } from "./routes";

test("public routes render cleanly", async ({ page }) => {
  test.setTimeout(120_000);
  const guard = await prepare(page, { theme: "light" });
  const overflow: string[] = [];
  for (const r of ROUTES.filter((x) => !x.planner)) {
    await go(page, r.hash);
    await expect(page.locator("h1").first()).not.toBeEmpty();
    const o = await pageOverflow(page);
    if (o > 1) overflow.push(`${r.hash} +${o}px`);
  }
  expectClean(guard);
  expect(overflow, "horizontal page overflow").toEqual([]);
});

test("planner routes render cleanly with the synthetic workspace", async ({ page }) => {
  test.setTimeout(120_000);
  const guard = await prepare(page, { theme: "dark" });
  await importSynthetic(page);
  const overflow: string[] = [];
  for (const r of ROUTES.filter((x) => x.planner)) {
    await go(page, r.hash);
    await expect(page.locator("h1").first()).not.toBeEmpty();
    const o = await pageOverflow(page);
    if (o > 1) overflow.push(`${r.hash} +${o}px`);
  }
  expectClean(guard);
  expect(overflow, "horizontal page overflow").toEqual([]);
});

test("a new browser starts with an empty workspace", async ({ page }) => {
  const guard = await prepare(page);
  await go(page, "#/shortlist");
  await expect(page.getByText(/PRG-075|CoDaS/)).toHaveCount(0);
  const dbs = await page.evaluate(async () => (await indexedDB.databases()).length);
  expect(dbs).toBeLessThanOrEqual(1); // opening the planner may create its (empty) database
  expectClean(guard);
});
