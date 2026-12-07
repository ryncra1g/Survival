import { expect, test } from "@playwright/test";
import fs from "node:fs";

/** UX-46: the overview shows the 3-day total beside the whole-list total, and it is the same figure the 3 days list prints. */
const SAMPLE = JSON.parse(fs.readFileSync("samples/sample-answers.json", "utf8"));
const O = { origin: "http://localhost:3100" };

test("3-day total beside the 2-week total matches the 3 days list", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Build my free plan" }).click();
  await expect(page).toHaveURL(/\/q\//);
  const id = page.url().split("/q/")[1];
  const r = await page.request.post(`/api/questionnaire/${id}/generate`, { data: { answers: SAMPLE, consent: { terms: true, health: true } }, headers: O });
  expect(r.status()).toBe(200);
  await page.goto(`/plan/${(await r.json()).planId}#do-now`);
  const total = page.getByTestId("running-total");
  const three = page.getByTestId("three-day-total");
  await expect(three).toBeVisible();
  const amounts = (t: string | null) => (t ?? "").match(/\$[\d,]+(?:–\$[\d,]+)?/g) ?? [];
  const shown = amounts(await three.textContent());
  expect(shown.length).toBeGreaterThan(0);
  await page.getByRole("button", { name: /^3 days/ }).first().click();
  expect(amounts(await total.textContent())).toEqual(shown);
  await expect(page.getByTestId("three-day-total")).toHaveCount(0); // already on the 3-day list
});
