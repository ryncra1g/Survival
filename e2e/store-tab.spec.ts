import { devices, expect, test } from "@playwright/test";

/** The Store is one tap from the plan (a link beside the five tabs), and "Essentials only" works on the Supplies tab and the Store. No plan is built. */
for (const width of [390, 320]) {
  test(`${width}px: the plan has a Store tab that opens the store, and nothing scrolls sideways`, async ({ browser }) => {
    const ctx = await browser.newContext({ ...devices["iPhone 13"], viewport: { width, height: 800 }, baseURL: "http://localhost:3100" });
    const page = await ctx.newPage();
    await page.goto("/sample");
    const nav = page.getByTestId("plan-nav");
    await expect(nav.getByRole("tab")).toHaveCount(5);
    const store = nav.getByTestId("store-tab");
    await expect(store).toBeVisible();
    await expect(store).toContainText("Store");
    const box = (await store.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
    const w = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, view: window.innerWidth }));
    expect(w.scroll).toBeLessThanOrEqual(w.view);
    await store.click();
    await expect(page).toHaveURL(/\/shop$/);
    await expect(page.locator("main h1")).toHaveText("Shop by need");
    await ctx.close();
  });
}

test("Essentials only hides the other rows on the Supplies tab's shopping list and does not change the counts", async ({ browser }) => {
  const ctx = await browser.newContext({ ...devices["iPhone 13"], baseURL: "http://localhost:3100" });
  const page = await ctx.newPage();
  await page.goto("/sample");
  await page.waitForLoadState("networkidle");
  if (!(await page.locator("#shopping").evaluate((e) => (e as HTMLDetailsElement).open))) await page.locator("#shopping > summary").click();
  const rows = page.locator("#shopping [data-testid=gear-row]");
  const before = await rows.count();
  const visibleBefore = await rows.locator(":scope:visible").count();
  const summary = await page.locator("#shopping > summary").innerText();
  await page.locator("#shopping").getByTestId("essentials-toggle").getByRole("checkbox").check();
  await expect.poll(() => rows.locator(":scope:visible").count()).toBeLessThan(visibleBefore);
  expect(await rows.count()).toBe(before); // still all there, just not shown
  expect(await page.locator("#shopping > summary").innerText()).toBe(summary); // counts and totals unchanged
  for (const li of await rows.locator(":scope:visible").all()) expect(await li.getAttribute("data-ess")).toBeNull();
  await page.locator("#shopping").getByTestId("essentials-toggle").getByRole("checkbox").uncheck();
  await expect.poll(() => rows.locator(":scope:visible").count()).toBe(visibleBefore);
  await ctx.close();
});

test("Essentials only works on the store pages, and is kept across store pages", async ({ browser }) => {
  const ctx = await browser.newContext({ ...devices["iPhone 13"], baseURL: "http://localhost:3100" });
  const page = await ctx.newPage();
  await page.goto("/shop/go-bag");
  const items = page.locator("main li[data-item]");
  const all = await items.locator(":scope:visible").count();
  await page.getByTestId("essentials-toggle").getByRole("checkbox").check();
  await expect.poll(() => items.locator(":scope:visible").count()).toBeLessThan(all);
  expect(await items.locator(":scope:visible").count()).toBeGreaterThan(0);
  await page.getByRole("link", { name: /^All shop lists/ }).click();
  await page.goto("/shop/power-outage");
  await expect(page.getByTestId("essentials-toggle").getByRole("checkbox")).toBeChecked(); // kept for this tab
  await ctx.close();
});

test("the Supplies tab's Recommended gear has the same Essentials only switch", async ({ browser }) => {
  const ctx = await browser.newContext({ ...devices["iPhone 13"], baseURL: "http://localhost:3100" });
  const page = await ctx.newPage();
  await page.goto("/sample#supplies");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Expand all" }).first().click();
  const gear = page.locator("#gear");
  const t = gear.getByTestId("essentials-toggle");
  await expect(t).toBeVisible();
  const rows = gear.locator("li[data-ess]");
  const total = await rows.count();
  const shown = await rows.locator(":scope:visible").count();
  await t.getByRole("checkbox").check();
  await expect.poll(() => rows.locator(":scope:visible").count()).toBeLessThan(shown);
  expect(await rows.count()).toBe(total);
  await ctx.close();
});
