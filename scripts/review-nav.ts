import fs from "node:fs";
import { chromium, devices, type Page } from "@playwright/test";
import { SAMPLE_HOUSEHOLD } from "@/lib/plan/sample";

/**
 * Review screenshots of the plan's section navigation: the phone's bottom tab bar (375px) and the desktop's sticky top row.
 * Needs a running demo-mode server (same as the smoke loop):
 *   READYPLAN_DATA_DIR=.data/loop APP_URL=http://localhost:3300 npx next start -p 3300
 *   npx tsx scripts/review-nav.ts docs/review/design-5
 */
const BASE = process.env.SMOKE_URL || "http://localhost:3300";
const OUT = process.argv[2] || "docs/review/design-5";

async function makePlan(page: Page): Promise<string> {
  const O = { origin: BASE };
  const start = await page.request.post(`${BASE}/api/start`, { headers: O, maxRedirects: 0 });
  const qid = (start.headers()["location"] ?? "").split("/q/")[1];
  const r = await page.request.post(`${BASE}/api/questionnaire/${qid}/generate`, { headers: O, data: { answers: SAMPLE_HOUSEHOLD, consent: { terms: true, health: true } } });
  return ((await r.json()) as { planId: string }).planId;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const phone = { ...devices["iPhone 13"], viewport: { width: 375, height: 812 } };
  for (const scheme of ["light", "dark"] as const) {
    const ctx = await browser.newContext({ ...phone, colorScheme: scheme, baseURL: BASE });
    const page = await ctx.newPage();
    const id = await makePlan(page);
    const shot = (name: string) => page.screenshot({ path: `${OUT}/${name}-${scheme}.png` });
    // the top of the plan: the bar is already in view at the bottom of the first screen
    await page.goto(`/plan/${id}`);
    await page.waitForTimeout(800);
    await shot("phone-1-top");
    // a long section (Supplies, everything opened): the bar at the top, middle and bottom of it
    await page.goto(`/plan/${id}#supplies`);
    await page.getByRole("button", { name: "Expand all" }).click();
    await page.waitForTimeout(500);
    await shot("phone-2-supplies-top");
    const total = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.evaluate((y) => window.scrollTo(0, y), Math.floor(total / 2));
    await page.waitForTimeout(300);
    await shot("phone-3-supplies-middle");
    await page.evaluate((y) => window.scrollTo(0, y), total);
    await page.waitForTimeout(300);
    await shot("phone-4-supplies-bottom");
    // the other sections, selected tab marked, stage filter right under the top of each
    for (const [i, [id2, label]] of [["power-heat", "Power"], ["leaving", "Leaving"], ["people-plans", "People"]].entries()) {
      await page.goto(`/plan/${id}#${id2}`);
      await page.waitForTimeout(500);
      await shot(`phone-${5 + i}-${id2}`);
      void label;
    }
    await ctx.close();
  }
  // desktop: one sticky row
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, baseURL: BASE });
  const page = await ctx.newPage();
  const id = await makePlan(page);
  await page.goto(`/plan/${id}`);
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/desktop-1-top.png` });
  await page.goto(`/plan/${id}#supplies`);
  await page.getByRole("button", { name: "Expand all" }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/desktop-2-supplies.png` });
  const total = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.evaluate((y) => window.scrollTo(0, y), Math.floor(total / 2));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/desktop-3-sticky-middle.png` });
  // the stage filter changes the cards: Supplies with 3 days selected (the plan is saved and refreshed)
  await page.goto(`/plan/${id}#supplies`);
  await page.locator("#ch-supplies").getByTestId("stage-filter").getByRole("button", { name: "3 days" }).click();
  await page.waitForTimeout(2500);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${OUT}/desktop-4-supplies-3days.png` });
  await page.goto(`/plan/${id}#do-now`);
  await page.waitForTimeout(800);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${OUT}/desktop-5-do-now-3days.png` });
  await browser.close();
  console.log("wrote", OUT);
})();
