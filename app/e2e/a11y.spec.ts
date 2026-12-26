// Automated accessibility checks (axe-core, WCAG 2.0/2.1/2.2 A and AA rules) on representative routes in both themes,
// plus a "focus not obscured" check (WCAG 2.2 SC 2.4.11) that axe does not perform. Automated results alone do not
// establish WCAG conformance; see the AP-09.1 checkpoint (local project records) for the manual review.
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { writeFileSync, mkdirSync } from "node:fs";
import { prepare, go, importSynthetic, THEMES } from "./helpers";
import { ROUTES } from "./routes";

const REPORT = process.env.AXE_REPORT; // a directory: record results instead of failing (used for the baseline)
const AXE_ROUTES = ROUTES.filter((r) => !["calendar-month", "programmes-table", "not-found"].includes(r.name));

for (const theme of THEMES) {
  test.describe(`axe ${theme}`, () => {
    for (const r of AXE_ROUTES) {
      test(`${r.name}`, async ({ page }, info) => {
        test.skip(info.project.name === "tablet", "axe runs on desktop and mobile");
        await prepare(page, { theme });
        if (r.planner) await importSynthetic(page);
        await go(page, r.hash);
        const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
        const found = results.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, sample: v.nodes.slice(0, 3).map((n) => n.target.join(" ")) }));
        if (REPORT) {
          mkdirSync(REPORT, { recursive: true });
          writeFileSync(`${REPORT}/${info.project.name}-${theme}-${r.name}.json`, JSON.stringify(found, null, 1));
          return;
        }
        expect(found, `axe violations on ${r.hash}`).toEqual([]);
      });
    }
  });
}

test("keyboard focus is never hidden behind the sticky header or the bottom navigation", async ({ page }, info) => {
  await prepare(page, { theme: "light" });
  for (const hash of ["#/programmes/PRG-075", "#/settings/data", "#/research"]) {
    await go(page, hash);
    // start from the bottom of the page so the bottom bar is the likely obstruction, then walk forwards
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const obscured: string[] = [];
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press("Tab");
      // the skip link overlaps the logo while it hides again; give style and scroll a moment to settle
      await page.waitForTimeout(60);
      const res = await page.evaluate(async () => {
        // let the browser scroll the focused element into view and finish any (reduced-motion) transition first
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const el = document.activeElement as HTMLElement | null;
        if (!el || el === document.body) return null;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return null;
        const pts = [[r.left + r.width / 2, r.top + 2], [r.left + r.width / 2, r.bottom - 2], [r.left + r.width / 2, r.top + r.height / 2]];
        const hidden = pts.filter(([x, y]) => {
          if (y < 0 || y > innerHeight) return true;
          const hit = document.elementFromPoint(x, y);
          return !!hit && hit !== el && !el.contains(hit) && !hit.contains(el);
        }).length;
        return hidden === pts.length ? `${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 40)}"` : null;
      });
      if (res) obscured.push(res);
    }
    if (REPORT) {
      mkdirSync(REPORT, { recursive: true });
      writeFileSync(`${REPORT}/${info.project.name}-focus-${hash.replace(/[^a-z0-9]+/gi, "_")}.json`, JSON.stringify(obscured, null, 1));
    } else expect(obscured, `focus fully obscured on ${hash}`).toEqual([]);
  }
});
