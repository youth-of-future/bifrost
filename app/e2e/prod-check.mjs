// Production check for a deployed Bifrost build (REL-01). Runs in fresh, throwaway browser profiles only, so it never
// sees or changes anyone's real planner; the one planner test restores the fictional "Alex Example" fixture.
// Any request outside the site's own origin is recorded and fails the check. Not part of the build.
// Usage: node e2e/prod-check.mjs [baseUrl] [outJson] [shotDir]
import { chromium } from "@playwright/test";
import { writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.argv[2] ?? "https://youth-of-future.github.io/bifrost/";
const OUT = process.argv[3] ?? "prod-check.json";
const SHOTS = process.argv[4] ?? null;
const ORIGIN = new URL(BASE).origin;
const FIXTURE = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures", "synthetic-backup-schema1.json");
const results = [];
const external = new Set();
const errors = [];
const check = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail });

async function newPage(browser, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...opts });
  const page = await ctx.newPage();
  page.on("request", (r) => { const u = r.url(); if (!u.startsWith(ORIGIN) && !u.startsWith("data:") && !u.startsWith("blob:")) external.add(u); });
  page.on("pageerror", (e) => errors.push(`${page.url()}: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") errors.push(`${page.url()}: console ${m.text()}`); });
  return { ctx, page };
}
// Each check loads its route as a fresh document (a deep link), so no earlier page or dialog can linger.
const go = async (page, hash) => { await page.goto("about:blank"); await page.goto(`${BASE}#${hash}`, { waitUntil: "networkidle" }); };
const waitText = (page, rx, timeout = 20000) =>
  page.waitForFunction((src) => new RegExp(src, "i").test(document.querySelector("main")?.innerText ?? ""), rx.source, { timeout }).then(() => true, () => false);
const waitH1 = (page, rx, timeout = 20000) =>
  page.waitForFunction((src) => new RegExp(src, "i").test(document.querySelector("h1")?.textContent ?? ""), rx.source, { timeout }).then(() => true, () => false);
const h1 = async (page) => (await page.locator("h1").first().textContent({ timeout: 20000 }).catch(() => null))?.trim() ?? null;
const shot = async (page, name) => { if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, `${name}.png`) }); } };

const browser = await chromium.launch();
try {
  // 1. first load, theme, catalogue
  {
    const { ctx, page } = await newPage(browser, { colorScheme: "dark" });
    const cat = page.waitForResponse((r) => r.url().endsWith("data/explorer-data.json"), { timeout: 30000 });
    await page.goto(BASE, { waitUntil: "networkidle" });
    const resp = await cat.catch(() => null);
    check("Overview loads", (await h1(page)) === "Overview", await h1(page));
    check("catalogue loads (200)", resp?.status() === 200, String(resp?.status()));
    check("dark theme by default", (await page.evaluate(() => document.documentElement.dataset.theme)) === "dark");
    check("footer note present", await page.getByText(/research snapshot, not an official source/).isVisible());
    const meta = await page.evaluate(() => ({
      csp: !!document.querySelector('meta[http-equiv="Content-Security-Policy"]'),
      robots: document.querySelector('meta[name="robots"]')?.getAttribute("content"),
    }));
    check("CSP meta tag", meta.csp);
    check("noindex meta tag", meta.robots?.includes("noindex"), meta.robots);
    await shot(page, "overview-dark");
    // 2. routes, deep links and refresh
    const routes = [
      ["/programmes", /Programmes/], ["/programmes/PRG-075", /CoDaS|Communications Engineering/], ["/scholarships", /Scholarships/],
      ["/countries", /Countries/], ["/countries/Germany", /Germany/], ["/research", /Research/], ["/calendar", /Calendar/],
      ["/compare?ids=PRG-075,PRG-084,PRG-182", /Compare/], ["/shortlist", /Shortlist/], ["/applications", /applications/i],
      ["/documents", /Documents/], ["/referees", /Referees/], ["/tasks", /Tasks/], ["/finances", /Finances/],
      ["/settings/profile", /profile/i], ["/settings/backup", /Backup/], ["/settings/data", /privacy/i], ["/settings/about", /About Bifrost/],
    ];
    for (const [r, rx] of routes) {
      await go(page, r);
      const ok = await waitH1(page, rx);
      const failed = await page.getByText(/could not be loaded/i).count();
      check(`route ${r}`, ok && failed === 0, (await h1(page)) ?? "no h1");
    }
    for (const r of ["/programmes/PRG-075", "/countries/Germany"]) {
      await go(page, r);
      await page.reload({ waitUntil: "networkidle" });
      check(`refresh ${r}`, !!(await h1(page)), await h1(page));
    }
    // 3. research partition
    await go(page, "/programmes/PRG-075");
    const st = await page.evaluate(async () => (await fetch("data/research/programmes/PRG-075.json", { cache: "no-store" })).status);
    check("research partition loads (200)", st === 200, String(st));
    check("research section renders", await waitText(page, /Research and careers/));
    // 4. search and filters
    await go(page, "/programmes");
    await page.keyboard.press("Control+k");
    await page.keyboard.type("CoDaS");
    const hit = await page.getByRole("option", { name: /CoDaS|Communications Engineering/ }).first().isVisible({ timeout: 10000 }).catch(() => false);
    check("global search finds CoDaS", hit);
    await page.goto("about:blank"); // a fresh document: the search palette must not linger over later checks
    await go(page, "/programmes?q=football");
    check("programme search filter applies", (await waitText(page, /Search: .football/)) && (await waitText(page, /\d+ of 444 programmes/)));
    // 5. calendar and a deadline without the Cairo row
    await page.goto("about:blank");
    await go(page, "/calendar?event=DL-539bfb70847e");
    const dialog = page.locator("dialog[open]:not(.ap-palette)");
    const opened = await dialog.isVisible({ timeout: 10000 }).catch(() => false);
    const dtext = opened ? await dialog.innerText() : "";
    check("calendar deadline detail opens", opened && /12 Jan 2027, 15:00 GMT\+2/.test(dtext), dtext.slice(0, 80));
    check("no Cairo-time row", opened && !/Cairo time/.test(dtext));
    // 6. light theme
    await page.goto("about:blank");
    await go(page, "/");
    await page.getByLabel("Light theme").first().click();
    check("light theme switch", (await page.evaluate(() => document.documentElement.dataset.theme)) === "light");
    await shot(page, "overview-light");
    // 7. empty planner in a fresh profile
    await go(page, "/settings/data");
    check("fresh profile has 0 records", await waitText(page, /\b0 record/));
    await ctx.close();
  }
  // 8. phone layout
  {
    const { ctx, page } = await newPage(browser, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await page.goto(BASE, { waitUntil: "networkidle" });
    check("phone tab bar visible", await page.getByRole("navigation", { name: "Primary (mobile)" }).isVisible());
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check("phone: no horizontal overflow", overflow <= 1, String(overflow));
    await go(page, "/programmes/PRG-075");
    check("phone: programme page", !!(await h1(page)));
    await shot(page, "programme-phone");
    await ctx.close();
  }
  // 9. synthetic backup restore (throwaway profile)
  {
    const { ctx, page } = await newPage(browser);
    await go(page, "/settings/backup");
    await page.locator('input[type="file"]').setInputFiles(FIXTURE);
    await page.getByText("Integrity check passed").waitFor({ timeout: 20000 });
    await page.getByRole("button", { name: "Merge records" }).click();
    check("synthetic backup restores", await waitText(page, /Merged/));
    await go(page, "/applications");
    check("restored applications listed", await waitText(page, /CoDaS/));
    await page.reload({ waitUntil: "networkidle" });
    check("planner persists after reload", await waitText(page, /CoDaS/));
    await ctx.close();
  }
} finally {
  await browser.close();
}
check("no requests outside the site origin", external.size === 0, [...external].slice(0, 5).join(" "));
check("no page or console errors", errors.length === 0, errors.slice(0, 5).join(" | "));
const passed = results.filter((r) => r.ok).length;
writeFileSync(OUT, JSON.stringify({ base: BASE, checkedAt: new Date().toISOString(), passed, total: results.length, results }, null, 2) + "\n");
for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}${r.ok ? "" : `  (${r.detail})`}`);
console.log(`${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
