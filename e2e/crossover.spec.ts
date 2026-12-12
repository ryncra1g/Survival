import { devices, expect, test, type Browser } from "@playwright/test";

/** PR R at iPhone width: "Also helps with", and My list's gentle warnings and "Covers" (also with browser storage blocked). */
async function phone(browser: Browser, blocked = false) {
  const ctx = await browser.newContext({ ...devices["iPhone 13"], baseURL: "http://localhost:3100" });
  if (blocked) await ctx.addInitScript(() => { Object.defineProperty(window, "localStorage", { get() { throw new Error("blocked"); } }); });
  return { ctx, page: await ctx.newPage() };
}

test("an item says which other lists it helps with, and the link goes there", async ({ browser }) => {
  const { ctx, page } = await phone(browser);
  await page.goto("/shop/power-outage");
  const line = page.getByTestId("also-helps").first();
  await expect(line).toContainText("Also helps with:");
  const href = await line.getByRole("link").first().getAttribute("href");
  expect(href).toMatch(/^\/shop\/[a-z-]+$/);
  expect(href).not.toBe("/shop/power-outage");
  await line.getByRole("link").first().click();
  await expect(page).toHaveURL(new RegExp(`${href}$`));
  await ctx.close();
});

for (const blocked of [false, true]) {
  test(`My list warns about two picks in one slot and about an item that already includes another, never removes by itself, and shows what it covers${blocked ? " (storage blocked)" : ""}`, async ({ browser }) => {
    const { ctx, page } = await phone(browser, blocked);
    await page.goto("/shop/power-outage");
    // Standard level: a mid-size generator and the fuel cans
    await page.getByRole("button", { name: /^Add to my list: Dual-fuel inverter generator/ }).click();
    await page.getByRole("button", { name: /Show the parts of Generator fuel/ }).click();
    await page.getByRole("button", { name: /^Add to my list: 5-gallon gas cans/ }).click();
    // Premium level (an in-app link, so the page's memory carries over when storage is blocked): the standby generator
    await page.getByRole("link", { name: "Premium" }).click();
    await page.getByRole("button", { name: /^Add to my list: Whole-home standby generator/ }).click();
    await page.getByRole("link", { name: /^My list/ }).first().click();
    await expect(page.getByTestId("list-covers")).toContainText("Covers:");
    await expect(page.getByTestId("list-covers")).toContainText("power outage");
    const warnings = page.getByTestId("list-warning");
    await expect(warnings.filter({ hasText: "You have two generator picks. Most households need one." })).toHaveCount(1);
    await expect(warnings.filter({ hasText: "already includes 5-gallon gas cans" })).toHaveCount(1);
    // nothing was removed by itself
    await expect(page.getByTestId("my-list").locator("li[data-item]")).toHaveCount(3);
    // Remove is the only way: take out the mid-size generator, the "two picks" line goes away, the other stays
    await warnings.filter({ hasText: "two generator picks" }).getByRole("button", { name: /Remove Dual-fuel/ }).click();
    await expect(warnings.filter({ hasText: "two generator picks" })).toHaveCount(0);
    await expect(warnings.filter({ hasText: "already includes" })).toHaveCount(1);
    await warnings.getByRole("button", { name: /Remove 5-gallon gas cans/ }).click();
    await expect(warnings).toHaveCount(0);
    await expect(page.getByTestId("my-list").locator("li[data-item]")).toHaveCount(1);
    const w = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, view: window.innerWidth }));
    expect(w.scroll).toBeLessThanOrEqual(w.view);
    await ctx.close();
  });
}
