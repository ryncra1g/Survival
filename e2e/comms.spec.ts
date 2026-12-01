import { devices, expect, test, type Page } from "@playwright/test";
import fs from "node:fs";

/**
 * "Communications plan (fill in)" at 375px: type, reload, still there; change the list (a rebuild of the view), still there; the map
 * links have the right URLs; nothing scrolls sideways and the fields are 44px tall.
 */
const SAMPLE = JSON.parse(fs.readFileSync("samples/sample-answers.json", "utf8"));
const O = { origin: "http://localhost:3100" };

test.describe.configure({ mode: "serial" });
let page: Page;
let planId: string;
test.beforeAll(async ({ browser }) => {
  const ctx = await browser.newContext({ ...devices["iPhone 13"], viewport: { width: 375, height: 812 }, baseURL: "http://localhost:3100" });
  page = await ctx.newPage();
  await page.goto("/");
  await page.getByRole("button", { name: "Build my free plan" }).click();
  await expect(page).toHaveURL(/\/q\//);
  const id = page.url().split("/q/")[1];
  const r = await page.request.post(`/api/questionnaire/${id}/generate`, { data: { answers: SAMPLE, consent: { terms: true, health: true } }, headers: O });
  expect(r.status()).toBe(200);
  planId = (await r.json()).planId;
});
test.afterAll(async () => page.context().close());

async function openComms(page: Page) {
  await page.goto(`/plan/${planId}#people-plans`);
  const field = page.locator('[data-comms="meet-near"]');
  if (!(await field.isVisible())) await page.locator('details#comms > summary').first().click();
  await expect(field).toBeVisible();
  return field;
}

test("type, see Saved, reload: still there; fields are 44px, labelled, and nothing scrolls sideways", async () => {
  const near = await openComms(page);
  await near.fill("Town Library & Cafe, 12 Main St");
  await page.locator('[data-comms="contact-name"]').fill("Ana Ruiz");
  await page.locator('[data-comms="contact-phone"]').fill("555-0142");
  await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText("Saved encrypted with your plan. Deleted after 30 days if you don't confirm an email.")).toBeVisible();
  for (const id of ["meet-near", "contact-name", "contact-phone"]) {
    const box = await page.locator(`[data-comms="${id}"]`).boundingBox();
    expect(box!.height, id).toBeGreaterThanOrEqual(44);
    await expect(page.locator(`[data-comms="${id}"]`)).toHaveAccessibleName(/./);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);

  await page.reload();
  const again = await openComms(page);
  await expect(again).toHaveValue("Town Library & Cafe, 12 Main St");
  await expect(page.locator('[data-comms="contact-name"]')).toHaveValue("Ana Ruiz");
  await expect(page.locator('[data-comms="contact-phone"]')).toHaveValue("555-0142");
});

test("changing the list (2 weeks, 3 days, Go further) rebuilds the view and the entries stay", async () => {
  await openComms(page);
  for (const name of ["3 days", /Go further/, "2 weeks"]) {
    await page.getByTestId("stage-filter").getByRole("button", { name }).first().click();
    await expect(page.getByTestId("stage-filter").getByRole("button", { name }).first()).toHaveAttribute("aria-pressed", "true");
    const near = await openComms(page);
    await expect(near).toHaveValue("Town Library & Cafe, 12 Main St");
  }
});

test("map links: Open in Google Maps for a filled meeting place, and the area links under the table", async () => {
  await openComms(page);
  const open = page.locator('a[data-maps="meet-near"]');
  await expect(open).toHaveAttribute("href", "https://www.google.com/maps/search/?api=1&query=Town%20Library%20%26%20Cafe%2C%2012%20Main%20St");
  await expect(open).toHaveAttribute("target", "_blank");
  await expect(open).toHaveAttribute("rel", "noopener noreferrer");
  await expect(page.locator('a[data-maps="meet-far"]')).toHaveCount(0); // an empty field has no link
  const zip = SAMPLE.zip as string;
  const area = page.getByRole("link", { name: /^Map of your area/ });
  await expect(area).toHaveAttribute("href", `https://www.google.com/maps/search/?api=1&query=${zip}`);
  const larger = page.getByRole("link", { name: /^Larger map of your area/ });
  await expect(larger).toHaveAttribute("href", /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=[^&]+$/);
  for (const l of [area, larger]) {
    await expect(l).toHaveAttribute("target", "_blank");
    await expect(l).toHaveAttribute("rel", "noopener noreferrer");
  }
  // no map link in print
  await expect(open).toHaveClass(/no-print/);
});

test("the PDF and the fridge sheet downloads open for the plan's owner", async () => {
  const res = await page.request.get(`/api/plans/${planId}/pdf?full=1`);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("application/pdf");
  const fridge = await page.request.get(`/api/plans/${planId}/checklist`);
  expect(fridge.status()).toBe(200);
});
