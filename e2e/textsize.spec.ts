import { expect, test } from "@playwright/test";
import fs from "node:fs";

/**
 * UX-44: no questionnaire screen scrolls sideways at 320 px wide with text at 150%.
 * Text size is set the way a phone's "larger text" does it: the root font size.
 */
const SAMPLE = JSON.parse(fs.readFileSync("samples/sample-answers.json", "utf8"));

test("320 px, 150% text: no questionnaire screen scrolls sideways", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 640 }, baseURL: "http://localhost:3100" });
  const page = await ctx.newPage();
  await page.goto("/");
  await page.getByRole("button", { name: "Build my free plan" }).click();
  await expect(page).toHaveURL(/\/q\//);
  const id = page.url().split("/q/")[1];
  await page.evaluate(([k, v]) => localStorage.setItem(k, v), [`rp_q_${id}`, JSON.stringify({ ...SAMPLE, _step: 0 })]);
  await page.reload();
  await page.addStyleTag({ content: "html { font-size: 150% !important; }" });
  const seen: string[] = [];
  for (let i = 0; i < 20; i++) {
    const label = (await page.getByText(/^Step \d+ of \d+$/).first().textContent()) ?? `screen ${i}`;
    const wide = await page.evaluate(() => {
      const w = document.documentElement.clientWidth;
      const over = [...document.querySelectorAll<HTMLElement>("body *")].filter((e) => e.getBoundingClientRect().right > w + 1 && e.offsetParent !== null && !e.closest(".sr-only")).map((e) => `${e.tagName.toLowerCase()}: ${e.innerText.slice(0, 30)}`);
      return { scroll: document.documentElement.scrollWidth > w, over: over.slice(0, 5) };
    });
    expect(wide, `${label} overflows sideways`).toEqual({ scroll: false, over: [] });
    seen.push(label);
    const next = page.getByRole("button", { name: /^Next$/ });
    if (!(await next.count())) break;
    await next.click();
    // A screen the sample answers don't fill in: pick one option so the walk can go on.
    if (await page.getByText(label, { exact: true }).isVisible({ timeout: 1000 }).catch(() => false)) {
      await page.getByRole("button", { name: "Not sure yet" }).first().click();
      await page.getByRole("button", { name: "~25 mi" }).first().click({ timeout: 500 }).catch(() => {});
      await next.click();
    }
    await expect(page.getByText(label, { exact: true })).toHaveCount(0);
  }
  expect(seen.length).toBeGreaterThanOrEqual(8);
  await ctx.close();
});
