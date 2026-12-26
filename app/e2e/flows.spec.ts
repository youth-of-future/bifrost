// Storage and backup compatibility on the real build: a schema-1 backup restores, the planner exports schema 2, an
// export re-imports, and a tampered backup is refused. Synthetic data only.
import { test, expect } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";
import { prepare, go, importSynthetic, expectClean } from "./helpers";

test("schema-1 backup restores, exports as schema 2 and round-trips", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "storage flow runs once");
  const guard = await prepare(page);
  await importSynthetic(page);
  await go(page, "#/shortlist");
  await expect(page.getByText(/CoDaS|Copenhagen/).first()).toBeVisible();

  await go(page, "#/settings/backup");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save backup file" }).click();
  const file = info.outputPath("export.json");
  await (await download).saveAs(file);
  const json = JSON.parse(readFileSync(file, "utf8"));
  expect(json.schemaVersion).toBe(2);
  expect(json.sha256).toMatch(/^[0-9a-f]{64}$/);

  // tamper one value without updating the checksum: the restore screen must refuse it
  const text = readFileSync(file, "utf8");
  const tampered = info.outputPath("tampered.json");
  writeFileSync(tampered, text.replace("Alex Example", "Alex Changed"));
  await go(page, "#/settings/backup");
  await page.locator('input[type="file"]').setInputFiles(tampered);
  await expect(page.getByText(/integrity check failed/i).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Merge records" })).toHaveCount(0);

  // the untouched export validates again
  await page.locator('input[type="file"]').setInputFiles(file);
  await expect(page.getByText("Integrity check passed")).toBeVisible();
  expectClean(guard);
});
