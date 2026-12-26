// Performance measurements on the production build (desktop project only). Records load timings, layout shift,
// long tasks and transferred bytes per route to e2e/.results/perf-<label>.json, and enforces loose budgets so that an
// unjustified regression fails. Numbers come from a local machine and are comparative, not field data.
import { test, expect } from "@playwright/test";
import { writeFileSync, mkdirSync } from "node:fs";
import { prepare, go } from "./helpers";

const ROUTES = ["#/", "#/programmes", "#/programmes/PRG-075", "#/compare?ids=PRG-075,PRG-084,PRG-182", "#/countries/Germany", "#/research", "#/calendar?view=agenda"];
const LABEL = process.env.PERF_LABEL ?? "current";
if (process.env.PERF_BASE) test.use({ baseURL: process.env.PERF_BASE });

test("route performance", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "measured once, on desktop");
  test.setTimeout(180_000);
  await prepare(page, { theme: "light", fixedClock: false });
  await page.addInitScript(() => {
    const w = window as unknown as { __perf: { cls: number; longTasks: number; lcp: number } };
    w.__perf = { cls: 0, longTasks: 0, lcp: 0 };
    new PerformanceObserver((l) => l.getEntries().forEach((e) => { const s = e as unknown as { hadRecentInput: boolean; value: number }; if (!s.hadRecentInput) w.__perf.cls += s.value; })).observe({ type: "layout-shift", buffered: true });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (w.__perf.longTasks += e.duration))).observe({ type: "longtask", buffered: true });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (w.__perf.lcp = e.startTime))).observe({ type: "largest-contentful-paint", buffered: true });
  });
  const out: Record<string, unknown>[] = [];
  for (const hash of ROUTES) {
    const bytes = { js: 0, css: 0, json: 0, font: 0 };
    const onResp = async (r: import("@playwright/test").Response) => {
      const len = Number((await r.allHeaders())["content-length"] ?? 0) || (await r.body().catch(() => Buffer.alloc(0))).length;
      const u = r.url();
      if (u.endsWith(".js")) bytes.js += len;
      else if (u.endsWith(".css")) bytes.css += len;
      else if (u.endsWith(".json")) bytes.json += len;
      else if (/\.woff2?$/.test(u)) bytes.font += len;
    };
    page.on("response", onResp);
    const t0 = Date.now();
    await page.goto("about:blank");
    await go(page, hash);
    const wall = Date.now() - t0;
    await page.waitForTimeout(400);
    const m = await page.evaluate(() => {
      const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
      const w = window as unknown as { __perf: { cls: number; longTasks: number; lcp: number } };
      return { domContentLoaded: Math.round(nav?.domContentLoadedEventEnd ?? -1), lcp: Math.round(w.__perf.lcp), cls: Number(w.__perf.cls.toFixed(4)), longTaskMs: Math.round(w.__perf.longTasks), domNodes: document.getElementsByTagName("*").length };
    });
    page.off("response", onResp);
    out.push({ route: hash, wallMs: wall, ...m, kb: Object.fromEntries(Object.entries(bytes).map(([k, v]) => [k, Math.round(v / 1024)])) });
  }
  mkdirSync("../archive/phases/ap091/measurements", { recursive: true });
  writeFileSync(`../archive/phases/ap091/measurements/perf-${LABEL}.json`, JSON.stringify(out, null, 1));
  for (const r of out as { route: string; cls: number; lcp: number }[]) {
    expect(r.cls, `layout shift on ${r.route}`).toBeLessThan(0.1);
    expect(r.lcp, `largest contentful paint on ${r.route}`).toBeLessThan(2500);
  }
});
