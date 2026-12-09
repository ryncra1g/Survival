import { expect, test } from "@playwright/test";

/** /guides at iPhone width: every guide loads, has one h1, and nothing scrolls sideways. The list of guides is read from the index page. */
test("the guides index and every guide fit the phone with no sideways scroll", async ({ page }) => {
  const fits = async (path: string) => {
    const res = await page.goto(path);
    expect(res?.status(), path).toBe(200);
    await expect(page.locator("main h1"), path).toHaveCount(1);
    const w = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, view: window.innerWidth }));
    expect(w.scroll, `${path} scrolls sideways`).toBeLessThanOrEqual(w.view);
    await expect(page.getByRole("link", { name: "Build my plan" }), path).toHaveAttribute("href", "/start");
    await expect(page.getByText("Last reviewed:"), path).toBeVisible();
  };
  await fits("/guides");
  const hrefs = await page.locator("main a[href^='/guides/']").evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute("href")!))]);
  expect(hrefs.length).toBeGreaterThanOrEqual(3);
  for (const h of hrefs) {
    await fits(h);
    await expect(page.getByRole("heading", { name: "Sources" }), h).toBeVisible();
    expect(await page.locator("main a[href^='http']").count(), h).toBeGreaterThanOrEqual(2);
  }
});

test("a guide that does not exist is a 404 page, not an error", async ({ page }) => {
  const res = await page.goto("/guides/not-a-guide");
  expect(res?.status()).toBe(404);
});
