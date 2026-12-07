import { expect, test } from "@playwright/test";
import fs from "node:fs";

/** UX-45: at 360 px and 150% text, a shopping-list row shows its name on at most two lines and never splits its price. */
const SAMPLE = JSON.parse(fs.readFileSync("samples/sample-answers.json", "utf8"));
const O = { origin: "http://localhost:3100" };

test("shopping list rows: two-line names, whole prices, at 150% text", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, baseURL: "http://localhost:3100" });
  const page = await ctx.newPage();
  await page.goto("/");
  await page.getByRole("button", { name: "Build my free plan" }).click();
  await expect(page).toHaveURL(/\/q\//);
  const id = page.url().split("/q/")[1];
  const r = await page.request.post(`/api/questionnaire/${id}/generate`, { data: { answers: SAMPLE, consent: { terms: true, health: true } }, headers: O });
  expect(r.status()).toBe(200);
  await page.goto(`/plan/${(await r.json()).planId}#shopping`);
  await page.locator("main h1").first().waitFor();
  await page.addStyleTag({ content: "html { font-size: 150% !important; }" });
  await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
  const rows = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('[data-testid="gear-row"]')].filter((r) => r.checkVisibility()).map((row) => {
      const name = row.querySelector<HTMLElement>('[data-testid="gear-name"]')!;
      const price = row.querySelector<HTMLElement>('[data-testid="gear-price"]')!;
      const lh = parseFloat(getComputedStyle(name).lineHeight);
      return { text: name.innerText.slice(0, 30), nameLines: Math.round(name.getBoundingClientRect().height / lh), priceLines: new Set([...price.getClientRects()].map((q) => Math.round(q.top))).size };
    }),
  );
  expect(rows.length).toBeGreaterThan(5);
  for (const row of rows) {
    expect(row.nameLines, `${row.text}: name lines`).toBeLessThanOrEqual(2);
    expect(row.priceLines, `${row.text}: price split `).toBe(1);
  }
  await ctx.close();
});
