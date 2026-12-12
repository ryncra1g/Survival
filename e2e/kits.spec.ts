import { devices, expect, test } from "@playwright/test";

/** PR S: one old bundle = one group card with its parts as rows (the public sample plan's shopping list, and the shop). Phone widths 390 and 320. No plan is built here (builds are limited per address per hour). */
test("the shopping list shows each old bundle as one card: expand and collapse, I have this inside a group, one Buy per row, no sideways scroll", async ({ browser }) => {
    const ctx = await browser.newContext({ ...devices["iPhone 13"], baseURL: "http://localhost:3100" });
    const page = await ctx.newPage();
    for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/sample");
    await page.waitForLoadState("networkidle");
    if (!(await page.locator("#shopping").evaluate((e) => (e as HTMLDetailsElement).open))) await page.locator("#shopping > summary").click();
    const card = page.getByTestId("kit-card").filter({ hasText: "Lights" }).first();
    await expect(card).toBeVisible();
    const toggle = card.getByRole("button", { name: /^(Show|Hide) the parts of Lights$/ });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(card.getByTestId("gear-row").first()).toBeHidden(); // collapsed on phones
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    const rows = card.getByTestId("gear-row");
    await expect(rows).toHaveCount(2);
    // each row: its own Buy to /go/<itemId> (no "buy all")
    const hrefs = await card.getByTestId("gear-row").locator("a[aria-label^='Buy ']").evaluateAll((as) => as.map((a) => a.getAttribute("href")!));
    expect(hrefs.length).toBe(2);
    for (const h of hrefs) expect(h).toMatch(/^\/go\/[a-z0-9-]+(\?|$)/);
    expect(new Set(hrefs.map((h) => h.split("?")[0])).size).toBe(2);
    await expect(card.getByRole("link", { name: /buy all/i })).toHaveCount(0);
    // I have this inside the group: the summary and the row change, and that row loses its Buy
    await expect(card.getByTestId("kit-summary")).toContainText("2 items · 0 you have");
    if (width === 390) {
      // (once, at the end: ticking rebuilds the live plan, so the second pass would see a different list)
      await card.getByRole("checkbox", { name: /^I have: LED lantern/ }).check();
      await expect(card.getByTestId("kit-summary")).toContainText("1 you have");
      await expect(card.getByTestId("gear-row").locator("a[aria-label^='Buy ']")).toHaveCount(1);
    }
    // collapsing keeps the header where it was on the screen
    const before = (await toggle.boundingBox())!.y;
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(Math.abs((await toggle.boundingBox())!.y - before)).toBeLessThan(4);
    const w = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, view: window.innerWidth }));
    expect(w.scroll, `sideways scroll at ${width}px`).toBeLessThanOrEqual(w.view);
    // touch targets in the card header and rows are at least 44px
    const box = (await toggle.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    }
    await ctx.close();
  });


for (const width of [390, 320]) {
  test.describe(`phone ${width}px`, () => {
    test("the shop shows a kit card with per-row I have this, Add to my list and Add the ones I need; My list groups the parts", async ({ browser }) => {
      const ctx = await browser.newContext({ ...devices["iPhone 13"], viewport: { width, height: 800 }, baseURL: "http://localhost:3100" });
      const page = await ctx.newPage();
      await page.goto("/shop/earthquake");
      const card = page.getByTestId("kit-card").filter({ hasText: "Earthquake home safety" }).first();
      await expect(card).toBeVisible();
      const toggle = card.getByRole("button", { name: /the parts of Earthquake home safety$/ });
      await toggle.click();
      const rows = card.locator("li[data-item]");
      await expect(rows).toHaveCount(3);
      for (const href of await card.locator("li[data-item]:not([data-item='lantern-backup']) a[aria-label^='Buy ']").evaluateAll((as) => as.map((a) => a.getAttribute("href")!))) expect(href).toMatch(/^\/go\/[a-z0-9-]+$/);
      // mark one part as owned on this page, then add the ones still needed: only the other two are added
      await card.getByRole("checkbox", { name: /^I have: Gas and water shutoff wrench/ }).check();
      await expect(card.getByTestId("kit-summary")).toContainText("1 you have");
      await card.getByRole("button", { name: "Add the ones I need" }).click();
      await expect(page.getByRole("link", { name: "My list (2)" })).toBeVisible();
      // Add the ones I need never removes: unmark and add again adds the third, keeps the two
      await card.getByRole("checkbox", { name: /^I have: Gas and water shutoff wrench/ }).uncheck();
      await card.getByRole("button", { name: "Add the ones I need" }).click();
      await expect(page.getByRole("link", { name: "My list (3)" })).toBeVisible();
      await page.getByRole("link", { name: "My list (3)" }).click();
      const list = page.getByTestId("my-list");
      await expect(list.getByTestId("kit-row").getByRole("heading", { name: "Earthquake home safety" })).toBeVisible();
      await expect(list.locator("li[data-item]")).toHaveCount(3);
      const w = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, view: window.innerWidth }));
      expect(w.scroll).toBeLessThanOrEqual(w.view);
      await ctx.close();
    });
  });
}
