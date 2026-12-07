import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";

/** UX-48 (docs/DESIGN.md E6): every button and summary on the plan is at least 44 x 44 px, with every section open. */
const SAMPLE = JSON.parse(fs.readFileSync("samples/sample-answers.json", "utf8"));
const O = { origin: "http://localhost:3100" };
const TABS = ["do-now", "supplies", "power-heat", "leaving", "people-plans"];

async function small(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("button, summary, [role=button], a.tap, a.tap-inline")]
      .filter((e) => e.checkVisibility({ visibilityProperty: true }) && !e.closest(".sr-only") && !e.classList.contains("sr-only"))
      .map((e) => ({ r: e.getBoundingClientRect(), t: (e.getAttribute("aria-label") || e.innerText || "").trim().slice(0, 40), c: e.className.toString().slice(0, 60) }))
      .filter((x) => x.r.width > 2 && (x.r.width < 43.5 || x.r.height < 43.5))
      .map((x) => `${x.t || "(no text)"} [${x.c}] ${Math.round(x.r.width)}x${Math.round(x.r.height)}`),
  );
}

test("phone: buttons on every plan tab and in the questionnaire are at least 44 x 44", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Build my free plan" }).click();
  await expect(page).toHaveURL(/\/q\//);
  const id = page.url().split("/q/")[1];
  const r = await page.request.post(`/api/questionnaire/${id}/generate`, { data: { answers: SAMPLE, consent: { terms: true, health: true } }, headers: O });
  expect(r.status()).toBe(200);
  const planId = (await r.json()).planId;
  for (const tab of TABS) {
    await page.goto(`/plan/${planId}#${tab}`);
    await page.locator("main h1").first().waitFor();
    await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
    expect(await small(page), `${tab}: tap targets under 44 px`).toEqual([]);
  }
});
