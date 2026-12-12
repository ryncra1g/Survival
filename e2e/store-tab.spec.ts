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

test("Essentials only in a mixed card: only the essential rows, plus a muted button that reveals the card's other rows; the summary stays the full count", async ({ browser }) => {
  const ctx = await browser.newContext({ ...devices["iPhone 13"], baseURL: "http://localhost:3100" });
  const page = await ctx.newPage();
  await page.goto("/sample");
  await page.waitForLoadState("networkidle");
  if (!(await page.locator("#shopping").evaluate((e) => (e as HTMLDetailsElement).open))) await page.locator("#shopping > summary").click();
  const card = page.getByTestId("kit-card").filter({ hasText: "Lights" }).first(); // headlamps and the lantern are essential; the backup lantern is optional
  await card.getByRole("button", { name: /Show the parts of Lights/ }).click();
  const summary = await card.getByTestId("kit-summary").innerText();
  const optional = card.getByTestId("gear-row-optional");
  await expect(optional).toBeVisible();
  await expect(card.getByTestId("kit-more")).toBeHidden(); // the button only exists while the filter is on
  await page.locator("#shopping").getByTestId("essentials-toggle").getByRole("checkbox").check();
  await expect(card.getByTestId("gear-row")).toHaveCount(2);
  await expect(card.getByTestId("gear-row").first()).toBeVisible();
  await expect(optional).toBeHidden();
  const more = card.getByTestId("kit-more");
  await expect(more).toHaveText("1 more item (not essential)");
  expect(await card.getByTestId("kit-summary").innerText()).toBe(summary); // still the full count
  await more.click();
  await expect(optional).toBeVisible();
  await expect(more).toHaveText("Hide the non-essential items");
  expect(await card.getByTestId("kit-summary").innerText()).toBe(summary);
  await more.click();
  await expect(optional).toBeHidden();
  await ctx.close();
});

const PLAN = "/plan/0a1b2c3d-1111-4222-8333-444455556666";
test("Back to my plan: shown on the store only when this tab has opened a plan, and the plan id is never in a shop or /go address", async ({ browser }) => {
  const ctx = await browser.newContext({ ...devices["iPhone 13"], baseURL: "http://localhost:3100" });
  const page = await ctx.newPage();
  for (const path of ["/shop", "/shop/go-bag", "/shop/my-list"]) {
    await page.goto(path);
    await expect(page.getByTestId("back-to-plan")).toHaveCount(0); // no plan opened in this tab: no link
  }
  await page.evaluate((p) => sessionStorage.setItem("last-plan", p), PLAN);
  const id = PLAN.split("/")[2];
  for (const path of ["/shop", "/shop/go-bag", "/shop/power-outage", "/shop/my-list"]) {
    await page.goto(path);
    const back = page.getByTestId("back-to-plan");
    await expect(back).toHaveText("Back to my plan");
    await expect(back).toHaveAttribute("href", PLAN);
    // no /shop or /go link, and no query string anywhere, carries the plan id
    const hrefs = await page.locator("a[href]").evaluateAll((as) => as.map((a) => a.getAttribute("href")!));
    for (const h of hrefs) {
      if (h.startsWith("/shop") || h.startsWith("/go/")) { expect(h, h).not.toContain(id); expect(h, h).not.toContain("?p="); }
    }
    expect(page.url()).not.toContain(id);
    expect(new URL(page.url()).search).not.toContain(id);
  }
  // a stored value that is not a plan address is ignored
  await page.evaluate(() => sessionStorage.setItem("last-plan", "https://evil.example/plan/0a1b2c3d-1111-4222-8333-444455556666"));
  await page.goto("/shop");
  await expect(page.getByTestId("back-to-plan")).toHaveCount(0);
  await ctx.close();
});
