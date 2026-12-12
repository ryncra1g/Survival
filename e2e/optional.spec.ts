import { devices, expect, test } from "@playwright/test";

/** PR U: optional rows (a backup lantern; the seismic valve) never change a card's count, the progress or the card button. 390 and 320 px; no plan is built. */
for (const width of [390, 320]) {
  test(`${width}px: optional rows in the plan's shopping list do not change the count or the progress, and toggling them works`, async ({ browser }) => {
    const ctx = await browser.newContext({ ...devices["iPhone 13"], viewport: { width, height: 800 }, baseURL: "http://localhost:3100" });
    const page = await ctx.newPage();
    await page.goto("/sample");
    await page.waitForLoadState("networkidle");
    if (!(await page.locator("#shopping").evaluate((e) => (e as HTMLDetailsElement).open))) await page.locator("#shopping > summary").click();
    const card = page.getByTestId("kit-card").filter({ hasText: "Lights" }).first();
    await card.getByRole("button", { name: /Show the parts of Lights/ }).click();
    await expect(card.getByTestId("kit-summary")).toContainText("2 items · 0 you have");
    const optional = card.getByTestId("gear-row-optional");
    await expect(optional).toHaveCount(1);
    await expect(optional).toContainText("Optional: Backup LED lantern");
    await expect(card.getByTestId("gear-row")).toHaveCount(2); // the required parts only
    const required = await page.locator("#shopping").getByTestId("gear-row").count();
    // toggling the optional row: its own state changes, nothing else does
    await optional.getByRole("checkbox", { name: /^I have: Backup LED lantern/ }).check();
    await expect(optional.getByRole("checkbox")).toBeChecked();
    await expect(card.getByTestId("kit-summary")).toContainText("2 items · 0 you have");
    await expect(page.getByTestId("overall-progress")).toHaveCount(0);
    await optional.getByRole("checkbox").uncheck();
    // a required part does count, out of the same total
    await card.getByTestId("gear-row").first().getByRole("checkbox").check();
    await expect(page.getByTestId("overall-progress")).toContainText(`You have 1 of ${required} gear items`);
    await expect(card.getByTestId("kit-summary")).toContainText("2 items · 1 you have");
    // the optional row has its own Buy to /go/
    const buy = optional.getByRole("link", { name: /^Buy Backup LED lantern/ });
    await expect(buy).toHaveAttribute("href", /^\/go\/lantern-backup/);
    const w = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, view: window.innerWidth }));
    expect(w.scroll).toBeLessThanOrEqual(w.view);
    await ctx.close();
  });

  test(`${width}px: in the shop, optional extras are a section at the end, and a card's "Add the ones I need" never adds them`, async ({ browser }) => {
    const ctx = await browser.newContext({ ...devices["iPhone 13"], viewport: { width, height: 800 }, baseURL: "http://localhost:3100" });
    const page = await ctx.newPage();
    await page.goto("/shop/power-outage");
    const sections = page.locator("main section[aria-labelledby^='g']");
    await expect(sections.last().getByRole("heading", { name: "Optional extras" })).toBeVisible();
    await expect(sections.last().locator("li[data-item='lantern-backup']")).toContainText("Optional: Backup LED lantern");
    const card = page.getByTestId("kit-card").filter({ hasText: "Lights" }).first();
    await card.getByRole("button", { name: /Show the parts of Lights/ }).click();
    await expect(card.getByTestId("kit-summary")).toContainText("2 items");
    await card.getByRole("button", { name: "Add the ones I need" }).click();
    await expect(page.getByRole("link", { name: "My list (2)" })).toBeVisible(); // the two required parts, not the optional one
    await sections.last().getByRole("button", { name: /^Add to my list: Backup LED lantern/ }).click(); // the optional row has its own button
    await expect(page.getByRole("link", { name: "My list (3)" })).toBeVisible();
    await ctx.close();
  });
}

test("the earthquake shop page lists the seismic valve under Optional extras, with the installer and insurer lines", async ({ page }) => {
  await page.goto("/shop/earthquake");
  const last = page.locator("main section[aria-labelledby^='g']").last();
  await expect(last.getByRole("heading", { name: "Optional extras" })).toBeVisible();
  const valve = last.locator("li[data-item='seismic-gas-valve']");
  await expect(valve).toContainText("Installed by a licensed pro.");
  await expect(valve).toContainText("Ask your insurer whether it affects your policy.");
  await expect(valve).not.toContainText(/discount/i);
});
