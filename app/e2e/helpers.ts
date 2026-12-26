// Shared helpers for the AP-09.1 end-to-end tests. Synthetic data only: the fixture is a fictional applicant
// ("Alex Example") referring to public catalogue ids. Each test runs in a fresh browser context, so nothing touches
// a real browser profile or real planner data.
import { expect, type Page, type TestInfo } from "@playwright/test";
import { fileURLToPath } from "node:url";

export const SYNTHETIC_BACKUP = fileURLToPath(new URL("./fixtures/synthetic-backup-schema1.json", import.meta.url));
export const THEMES = ["light", "dark"] as const;
export type Theme = (typeof THEMES)[number];
/** The app keeps this storage key for theme preference (unchanged since AP-07, so saved choices survive the rebrand). */
export const THEME_KEY = "ioe-theme-preference";
/** A fixed "today" so deadline countdowns, weekly views and screenshots are deterministic. */
export const FIXED_NOW = new Date("2026-12-26T09:00:00+01:00");

export type Guard = { consoleErrors: string[]; pageErrors: string[]; external: string[]; failed: string[] };

/** Fixes the clock, sets the theme before the first paint and records console errors, page errors, failed
 * responses and any request leaving the local origin (which is blocked). */
export async function prepare(page: Page, opts: { theme?: Theme; reducedMotion?: boolean; fixedClock?: boolean } = {}): Promise<Guard> {
  const guard: Guard = { consoleErrors: [], pageErrors: [], external: [], failed: [] };
  // the fake clock also replaces the Performance API, so performance measurements opt out of it
  if (opts.fixedClock !== false) await page.clock.setFixedTime(FIXED_NOW);
  if (opts.theme) await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [THEME_KEY, opts.theme]);
  if (opts.reducedMotion !== false) await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route(/^(?!https?:\/\/127\.0\.0\.1[:/]).*/, (route) => {
    const u = route.request().url();
    if (u.startsWith("data:") || u.startsWith("blob:")) return route.continue();
    guard.external.push(u);
    return route.abort();
  });
  page.on("console", (m) => m.type() === "error" && guard.consoleErrors.push(m.text()));
  page.on("pageerror", (e) => guard.pageErrors.push(String(e)));
  page.on("response", (r) => r.status() >= 400 && guard.failed.push(`${r.status()} ${r.url()}`));
  return guard;
}

export async function go(page: Page, hash: string) {
  await page.goto(`./${hash.startsWith("#") ? hash : `#${hash}`}`);
  await page.locator("h1").first().waitFor();
  await page.waitForLoadState("networkidle");
}

/** Imports the synthetic schema-1 backup through the real restore screen (merge into the empty planner). */
export async function importSynthetic(page: Page) {
  await go(page, "#/settings/backup");
  await page.locator('input[type="file"]').setInputFiles(SYNTHETIC_BACKUP);
  await expect(page.getByText("Integrity check passed")).toBeVisible();
  await page.getByRole("button", { name: "Merge records" }).click();
  await expect(page.getByText(/Merged:/)).toBeVisible();
}

export function expectClean(guard: Guard, opts: { allowFailed?: RegExp } = {}) {
  expect(guard.pageErrors, "page errors").toEqual([]);
  expect(guard.consoleErrors, "console errors").toEqual([]);
  expect(guard.external, "requests outside the local origin").toEqual([]);
  expect(guard.failed.filter((f) => !opts.allowFailed?.test(f)), "failed responses").toEqual([]);
}

/** Horizontal overflow of the page itself (scroll containers such as tables and tab strips are allowed). */
export async function pageOverflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

export const isMobile = (info: TestInfo) => info.project.name === "mobile";
