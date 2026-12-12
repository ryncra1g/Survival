import { expect, test } from "@playwright/test";

/** /shop at iPhone width: the index and every list load, have one h1, nothing scrolls sideways, and every Buy link is the tracked /go/ redirect. */
test("the shop index and every list fit the phone with no sideways scroll", async ({ page }) => {
  const fits = async (path: string) => {
    const res = await page.goto(path);
    expect(res?.status(), path).toBe(200);
    await expect(page.locator("main h1"), path).toHaveCount(1);
    const w = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, view: window.innerWidth }));
    expect(w.scroll, `${path} scrolls sideways`).toBeLessThanOrEqual(w.view);
    await expect(page.getByRole("link", { name: "Build my plan" }), path).toHaveAttribute("href", "/start");
    await expect(page.getByTestId("affiliate-disclosure").first(), path).toBeVisible();
  };
  await fits("/shop");
  const hrefs = await page.locator("main a[href^='/shop/']").evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute("href")!))]);
  expect(hrefs.length).toBeGreaterThanOrEqual(4);
  for (const h of hrefs) {
    await fits(h);
    const buy = page.getByRole("link", { name: /^Buy / });
    expect(await buy.count(), h).toBeGreaterThan(0);
    for (const href of await buy.evaluateAll((as) => as.map((a) => a.getAttribute("href")!))) expect(href, h).toMatch(/^\/go\/[a-z0-9-]+$/);
    await expect(page.locator("main img"), h).toHaveCount(0);
  }
});

test("the level switch changes the list and the default is Standard", async ({ page }) => {
  await page.goto("/shop/power-outage");
  await expect(page.locator("nav[aria-label='Level'] [aria-current='true']")).toHaveText("Standard");
  const standard = await page.locator("main h3").allTextContents();
  await page.getByRole("link", { name: "Premium" }).click();
  await expect(page).toHaveURL(/level=premium/);
  await expect(page.locator("nav[aria-label='Level'] [aria-current='true']")).toHaveText("Premium");
  expect(await page.locator("main h3").allTextContents()).not.toEqual(standard);
});

test("a shop list that does not exist is a 404 page, not an error", async ({ page }) => {
  const res = await page.goto("/shop/not-a-list");
  expect(res?.status()).toBe(404);
});
