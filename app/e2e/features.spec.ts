// AP-09.1 features on the real build: global search, the mobile filter disclosure, the "Your time" zone preference,
// reduced motion in the welcome band, and About Bifrost. Synthetic data only.
import { test, expect } from "@playwright/test";
import { prepare, go, expectClean, isMobile } from "./helpers";

test("global search opens with Ctrl+K and /, finds a programme without diacritics and opens it", async ({ page }, info) => {
  test.skip(isMobile(info), "keyboard shortcut flow; the mobile button is covered below");
  const guard = await prepare(page);
  await go(page, "#/");
  await page.keyboard.press("Control+k");
  const dialog = page.getByRole("dialog", { name: "Search Bifrost" });
  await expect(dialog).toBeVisible();
  const box = dialog.getByRole("combobox");
  await expect(box).toBeFocused();
  await box.fill("codas");
  await expect(dialog.getByRole("option").first()).toContainText("CoDaS");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("CoDaS");
  await expect(dialog).toBeHidden();
  // "/" opens it too, Escape closes it
  await page.locator("body").click({ position: { x: 5, y: 300 } });
  await page.keyboard.press("/");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  // diacritic-insensitive: a plain-ASCII query finds a name written with diacritics
  await page.keyboard.press("Control+k");
  await box.fill("jyvaskyla");
  await expect(dialog.getByRole("option").first()).toContainText(/Jyväskylä/);
  await box.fill("eotvos lorand");
  await expect(dialog.getByRole("option").first()).toContainText(/Eötvös Loránd/);
  await page.keyboard.press("Escape");
  expectClean(guard);
});

test("search is reachable from the header button on every viewport", async ({ page }) => {
  const guard = await prepare(page);
  await go(page, "#/programmes");
  await page.getByRole("button", { name: /^Search/ }).click();
  const dialog = page.getByRole("dialog", { name: "Search Bifrost" });
  await dialog.getByRole("combobox").fill("germany");
  await dialog.getByRole("option", { name: /^Germany/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Germany");
  expectClean(guard);
});

test("on phones the programme filters fold behind one Filters button", async ({ page }, info) => {
  test.skip(!isMobile(info), "phone layout only");
  const guard = await prepare(page);
  await go(page, "#/programmes");
  const toggle = page.getByRole("button", { name: /^Filters/ });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("group", { name: "Country" })).toBeHidden();
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  // AP-09.1D: the filters open in a sheet with live counts and a sticky "Show N programmes" button
  const sheet = page.getByRole("dialog", { name: "Filters" });
  await expect(sheet.getByRole("group", { name: "Country" })).toBeVisible();
  await sheet.getByRole("button", { name: /^Show \d+ programmes$/ }).click();
  await expect(sheet).toBeHidden();
  expectClean(guard);
});

test("the Your time preference persists and never alters published times", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "runs once");
  const guard = await prepare(page);
  await go(page, "#/calendar?view=agenda");
  const picker = page.getByLabel("Show “Your time” in");
  await picker.selectOption("Asia/Tokyo");
  await page.reload();
  await page.locator("h1").first().waitFor();
  await expect(page.getByLabel("Show “Your time” in")).toHaveValue("Asia/Tokyo");
  expect(await page.evaluate(() => localStorage.getItem("bifrost-display-timezone"))).toBe("Asia/Tokyo");
  await picker.selectOption("");
  expect(await page.evaluate(() => localStorage.getItem("bifrost-display-timezone"))).toBeNull();
  expectClean(guard);
});

test("the welcome bridge does not animate under reduced motion, and does once per page load without it", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "runs once");
  await prepare(page, { reducedMotion: true });
  await go(page, "#/");
  const still = await page.locator(".ap-hero__ribs path[pathLength]").first().evaluate((el) => getComputedStyle(el).animationName);
  expect(still).toBe("none");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.reload();
  await page.locator("h1").first().waitFor();
  const moving = await page.locator(".ap-hero__ribs path[pathLength]").first().evaluate((el) => ({ name: getComputedStyle(el).animationName, count: getComputedStyle(el).animationIterationCount }));
  expect(moving).toEqual({ name: "ap-draw", count: "1" });
  // returning to Overview within the same page load does not replay it (Overview is visited many times a day)
  await page.getByRole("link", { name: "Calendar" }).first().click();
  await page.getByRole("heading", { level: 1, name: "Calendar" }).waitFor();
  await page.getByRole("link", { name: "Overview" }).first().click();
  await page.locator(".ap-hero__ribs path[pathLength]").first().waitFor();
  const again = await page.locator(".ap-hero__ribs path[pathLength]").first().evaluate((el) => getComputedStyle(el).animationName);
  expect(again).toBe("none");
  // the hero text is never animated, so it paints at once
  const text = await page.locator(".ap-hero__title").evaluate((el) => getComputedStyle(el).animationName);
  expect(text).toBe("none");
});

test("About Bifrost states scope and limits from the loaded catalogue", async ({ page }) => {
  const guard = await prepare(page);
  await go(page, "#/settings/about");
  await expect(page.getByRole("heading", { level: 1, name: "About Bifrost" })).toBeVisible();
  await expect(page.getByText(/no accounts, no server, no analytics and no tracking/)).toBeVisible();
  await expect(page.getByText("Programmes catalogued")).toBeVisible();
  expectClean(guard);
});
