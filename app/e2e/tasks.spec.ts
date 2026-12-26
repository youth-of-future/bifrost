// Synthetic task measurements (AP-09.1 brief §18). Each task is scripted along the shortest path a build offers, and
// every user action (click, key press, fill, select) is counted. Wall time is recorded on this machine. These are
// scripted measurements of the interface, NOT human usability results.
//
// Run against the current build:  TASK_LABEL=after npx playwright test tasks --project=desktop
// Against the AP-09 baseline:     node e2e/serve.mjs 4318 bifrost ../archive/rollback/dist-before-ap091
//                                 TASK_BASE=http://127.0.0.1:4318/bifrost/ TASK_LABEL=before npx playwright test tasks --project=desktop
import { test, expect, type Page } from "@playwright/test";
import { writeFileSync, mkdirSync } from "node:fs";
import { prepare, go, importSynthetic } from "./helpers";

const LABEL = process.env.TASK_LABEL ?? "current";
if (process.env.TASK_BASE) test.use({ baseURL: process.env.TASK_BASE });

class Counter {
  n = 0;
  constructor(private page: Page) {}
  async click(target: ReturnType<Page["locator"]>) {
    this.n++;
    await target.click();
  }
  async fill(target: ReturnType<Page["locator"]>, text: string) {
    this.n++;
    await target.fill(text);
  }
  async press(key: string) {
    this.n++;
    await this.page.keyboard.press(key);
  }
  async select(target: ReturnType<Page["locator"]>, value: string | { label: string }) {
    this.n++;
    await target.selectOption(value);
  }
}

const results: { task: string; path: string; actions: number; ms: number }[] = [];
const nav = (page: Page) => page.getByRole("navigation", { name: "Primary" });
const hasPalette = async (page: Page) => (await page.getByRole("button", { name: /^Search/ }).count()) > 0;

/** Opens CoDaS (PRG-075) from wherever the visitor is, by the shortest path the build offers. */
async function openCodas(page: Page, c: Counter): Promise<string> {
  if (await hasPalette(page)) {
    await c.press("Control+k");
    await c.fill(page.getByRole("combobox"), "codas");
    await c.press("Enter");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("CoDaS");
    return "search palette";
  }
  await c.click(nav(page).getByRole("link", { name: "Programmes" }));
  await c.fill(page.getByRole("searchbox").first(), "CoDaS");
  await c.click(page.getByRole("link", { name: /CoDaS/ }).first());
  await expect(page.getByRole("heading", { level: 1 })).toContainText("CoDaS");
  return "programme list search";
}

async function measure(page: Page, task: string, run: (c: Counter) => Promise<string>) {
  const c = new Counter(page);
  const t0 = Date.now();
  const path = await run(c);
  results.push({ task, path, actions: c.n, ms: Date.now() - t0 });
}

test("eight synthetic tasks", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "measured on desktop");
  test.setTimeout(240_000);
  await prepare(page);
  await importSynthetic(page);

  await go(page, "#/");
  await measure(page, "Find a programme", (c) => openCodas(page, c));

  await go(page, "#/");
  await measure(page, "Compare three programmes", async (c) => {
    await c.click(nav(page).getByRole("link", { name: "Compare" }));
    const removeButtons = page.getByRole("button", { name: /^Remove .* from comparison$/ });
    await page.waitForTimeout(300);
    // Compare opens pre-filled from the shortlist when no ids are given; add only what is still missing.
    let added = 0;
    while ((await removeButtons.count()) < 3 && added < 3) {
      const select = page.getByLabel("Add from shortlist");
      const value = await select.locator("option:not([value=''])").first().getAttribute("value");
      await c.select(select, value!);
      await c.click(page.getByRole("button", { name: "Add", exact: true }));
      added++;
    }
    await expect(removeButtons).toHaveCount(3);
    return added ? "Compare, add from shortlist" : "Compare (pre-filled from the shortlist)";
  });

  // AP-09.1D: the profile is one scrolling page; "On this page" links replace the old tabs
  for (const [task, section] of [
    ["Check a programme's deadlines", "Dates and deadlines"],
    ["Check funding conditions", "Funding"],
    ["Read research evidence", "Research and careers"],
  ] as const) {
    await go(page, "#/");
    await measure(page, task, async (c) => {
      const how = await openCodas(page, c);
      await c.click(page.getByRole("navigation", { name: "On this page" }).getByRole("link", { name: section, exact: true }));
      await expect(page.getByRole("heading", { level: 2, name: section, exact: true })).toBeInViewport();
      return `${how}, then "${section}" in On this page`;
    });
  }

  await go(page, "#/");
  await measure(page, "Record a document", async (c) => {
    await c.click(nav(page).getByRole("link", { name: "Documents" }));
    await c.click(page.getByRole("button", { name: "Add document" }).first());
    await c.fill(page.getByLabel("Title", { exact: false }).first(), "Synthetic transcript copy");
    await c.click(page.getByRole("button", { name: "Save document" }));
    await expect(page.getByText("Synthetic transcript copy").first()).toBeVisible();
    return "Documents, Add document";
  });

  await go(page, "#/");
  await measure(page, "Review application readiness", async (c) => {
    await c.click(nav(page).getByRole("link", { name: "Applications" }));
    await c.click(page.getByRole("link", { name: /CoDaS/ }).first());
    await c.click(page.getByRole("tab", { name: "Readiness" }));
    await expect(page.getByRole("heading", { name: "Readiness for this application" })).toBeVisible();
    return "Applications, open the application, Readiness tab";
  });

  await go(page, "#/");
  await measure(page, "Export a backup", async (c) => {
    await c.click(page.getByRole("navigation", { name: "Settings" }).getByRole("link", { name: "Backup and restore" }));
    const download = page.waitForEvent("download");
    await c.click(page.getByRole("button", { name: "Save backup file" }));
    await download;
    return "Backup and restore, Save backup file";
  });

  mkdirSync("../archive/phases/ap091/measurements", { recursive: true });
  writeFileSync(`../archive/phases/ap091/measurements/tasks-${LABEL}.json`, JSON.stringify(results, null, 1));
});
