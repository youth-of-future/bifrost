// Review screenshots (not assertions): CAPTURE=<label> writes full-page screenshots of every representative route in
// both themes to archive/screenshots/ap091/<label>/ (local, git-ignored) for before/after comparison. Synthetic data only. Skipped otherwise.
import { test } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { prepare, go, importSynthetic, THEMES } from "./helpers";
import { ROUTES } from "./routes";

const LABEL = process.env.CAPTURE;
const OUT = fileURLToPath(new URL(`../../archive/screenshots/ap091/${LABEL ?? "none"}/`, import.meta.url));

for (const theme of THEMES) {
  test(`capture ${theme}`, async ({ page }, info) => {
    test.skip(!LABEL, "set CAPTURE=<label> to write review screenshots");
    test.setTimeout(240_000);
    await prepare(page, { theme });
    let imported = false;
    for (const r of ROUTES) {
      if (r.planner && !imported) {
        await importSynthetic(page);
        imported = true;
      }
      if (!r.planner && imported) continue; // public routes are captured first, without planner data
      await go(page, r.hash);
      await page.waitForTimeout(150);
      await page.screenshot({ path: `${OUT}${info.project.name}-${theme}-${r.name}.png`, fullPage: true, animations: "disabled" });
    }
  });
}
