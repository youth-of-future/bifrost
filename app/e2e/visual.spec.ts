// Visual regression: viewport screenshots of key screens on desktop, tablet and mobile, in both themes, with a fixed
// clock, reduced motion and synthetic data only. Baselines live in e2e/__screenshots__/ and are regenerated only
// for an intended change (`npm run e2e:update`); review the diff before accepting it.
import { test, expect } from "@playwright/test";
import { prepare, go, importSynthetic, THEMES } from "./helpers";

const SCREENS = [
  { name: "overview", hash: "#/" },
  { name: "programmes", hash: "#/programmes" },
  { name: "programmes-preview", hash: "#/programmes?preview=PRG-075" }, // AP-09.1D quick look (pane, side or bottom sheet)
  { name: "scholarships", hash: "#/scholarships" }, // AP-09.1D
  { name: "programme", hash: "#/programmes/PRG-075" },
  { name: "compare", hash: "#/compare?ids=PRG-075,PRG-084,PRG-182" },
  { name: "country", hash: "#/countries/Germany" },
  { name: "research", hash: "#/research" },
  { name: "calendar", hash: "#/calendar?view=month&month=2027-01" },
  { name: "about", hash: "#/settings/about" },
];
const PLANNER_SCREENS = [
  { name: "overview-planner", hash: "#/" },
  { name: "applications", hash: "#/applications" },
  { name: "finances", hash: "#/finances?tab=scenarios" },
];

for (const theme of THEMES) {
  test(`key screens, ${theme}`, async ({ page }) => {
    test.setTimeout(180_000);
    await prepare(page, { theme });
    for (const s of SCREENS) {
      await go(page, s.hash);
      await expect(page).toHaveScreenshot(`${s.name}-${theme}.png`, { fullPage: false });
    }
  });

  test(`planner screens, ${theme}`, async ({ page }) => {
    test.setTimeout(180_000);
    await prepare(page, { theme });
    await importSynthetic(page);
    for (const s of PLANNER_SCREENS) {
      await go(page, s.hash);
      await expect(page).toHaveScreenshot(`${s.name}-${theme}.png`, { fullPage: false });
    }
  });
}
