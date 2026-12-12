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
  const hrefs = (await page.locator("main a[href^='/shop/']").evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute("href")!))])).filter((h) => h !== "/shop/my-list");
  expect(hrefs.length).toBe(8);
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

test("My list: add and remove at phone width, view it, and print", async ({ page }) => {
  await page.goto("/shop/power-outage");
  const first = page.locator("main li[data-item]:visible").first();
  const id = await first.getAttribute("data-item");
  await first.getByRole("button", { name: /^Add to my list: / }).click();
  await expect(first.getByRole("button", { name: /^On my list \(remove\): / })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("link", { name: "My list (1)" })).toBeVisible();
  await page.getByRole("link", { name: "My list (1)" }).click();
  await expect(page).toHaveURL(/\/shop\/my-list$/);
  await expect(page.locator("main h1")).toHaveText("My list");
  await expect(page.getByText("isn’t carried into your plan")).toBeVisible();
  const w = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, view: window.innerWidth }));
  expect(w.scroll).toBeLessThanOrEqual(w.view);
  await expect(page.getByTestId("my-list").locator("li")).toHaveCount(1);
  await expect(page.getByTestId("my-list").getByRole("link", { name: /^Buy / })).toHaveAttribute("href", `/go/${id}`);
  await expect(page.getByTestId("affiliate-disclosure")).toBeVisible();
  await expect(page.getByRole("link", { name: "Build my plan" })).toHaveAttribute("href", "/start");
  await page.evaluate(() => { (window as unknown as { __printed: number }).__printed = 0; window.print = () => { (window as unknown as { __printed: number }).__printed++; }; });
  await page.getByRole("button", { name: "Print" }).click();
  expect(await page.evaluate(() => (window as unknown as { __printed: number }).__printed)).toBe(1);
  await page.getByTestId("my-list").getByRole("button", { name: /^Remove / }).click();
  await expect(page.getByText("Nothing on your list yet")).toBeVisible();
  await expect(page.getByRole("button", { name: "Print" })).toHaveCount(0);
  // still there after a reload only if it was kept: it was removed, so it stays empty
  await page.reload();
  await expect(page.getByText("Nothing on your list yet")).toBeVisible();
});

test("My list keeps what was ticked after a reload (saved in this browser only)", async ({ page }) => {
  await page.goto("/shop/go-bag");
  await page.locator("main li[data-item]:visible").first().getByRole("button", { name: /^Add to my list: / }).click();
  await page.goto("/shop/my-list");
  await expect(page.getByTestId("my-list").locator("li")).toHaveCount(1);
  expect((await page.context().cookies()).filter((c) => /list|shop/i.test(c.name))).toEqual([]); // no cookie for it
});

test("My list works with browser storage blocked (kept in the page until it is closed)", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { Object.defineProperty(window, "localStorage", { get() { throw new Error("blocked"); } }); });
  const page = await ctx.newPage();
  await page.goto("/shop/food-storage");
  await page.locator("main li[data-item]:visible").first().getByRole("button", { name: /^Add to my list: / }).click();
  await expect(page.getByRole("link", { name: "My list (1)" })).toBeVisible();
  await page.getByRole("link", { name: "My list (1)" }).click(); // an in-app link, so the page's memory carries over
  await expect(page.getByTestId("my-list").locator("li")).toHaveCount(1);
  await ctx.close();
});
