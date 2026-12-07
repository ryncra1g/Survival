import { expect, test, type Page } from "@playwright/test";
import { SAMPLE_HOUSEHOLD as SAMPLE } from "../lib/plan/sample";

/**
 * docs/DESIGN.md, checked on rendered screens (phone viewport):
 * - C5: at most one primary (amber .btn) button visible on a screen, at any scroll position.
 * - C3: red (the --danger color) appears only inside safety warnings (marked data-safety).
 * tests/design.test.ts checks the source; /ux-pass re-scores every screen by eye.
 */
const O = { Origin: "http://localhost:3100" };

async function amberButtons(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>(".btn")]
      // Visible only: the skip link is a .btn too, but sr-only (1px) until it gets keyboard focus.
      .filter((el) => el.classList.contains("btn") && el.checkVisibility({ visibilityProperty: true }) && el.getBoundingClientRect().width > 2)
      .map((el) => el.innerText.trim()),
  );
}

async function redOutsideSafety(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const probe = document.createElement("span");
    probe.style.color = "var(--danger)";
    document.body.appendChild(probe);
    const red = getComputedStyle(probe).color;
    probe.remove();
    const out: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>("body *")) {
      if (el.offsetParent === null) continue;
      const cs = getComputedStyle(el);
      const uses = [cs.color, cs.borderLeftColor, cs.borderTopColor, cs.backgroundColor].includes(red);
      if (uses && !el.closest("[data-safety]")) out.push(`${el.tagName.toLowerCase()}: ${el.innerText.trim().slice(0, 60)}`);
    }
    return out;
  });
}

async function check(page: Page, name: string) {
  const amber = await amberButtons(page);
  expect(amber.length, `${name}: amber buttons ${JSON.stringify(amber)}`).toBeLessThanOrEqual(1);
  expect(await redOutsideSafety(page), `${name}: red outside a safety warning`).toEqual([]);
}

async function newPlan(page: Page): Promise<string> {
  await page.goto("/");
  await page.getByRole("button", { name: "Build my free plan" }).click();
  await expect(page).toHaveURL(/\/q\//);
  const id = page.url().split("/q/")[1];
  const r = await page.request.post(`/api/questionnaire/${id}/generate`, { data: { answers: SAMPLE, consent: { terms: true, health: true } }, headers: O });
  return (await r.json()).planId;
}

test("design: one amber button, red only for safety, on every public screen", async ({ page }) => {
  for (const path of ["/", "/start", "/help", "/about", "/sources", "/terms", "/privacy", "/sample", "/plan/00000000-0000-4000-8000-000000000000"]) {
    await page.goto(path);
    await check(page, path);
  }
});

test("design: the questionnaire, the plan and its error and empty states", async ({ page }) => {
  // First question, then the ZIP error.
  await page.goto("/");
  await page.getByRole("button", { name: "Build my free plan" }).click();
  await page.locator("main h1").first().waitFor();
  await check(page, "first question");
  await page.locator("#zip").fill("123");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.locator("#zip-error")).toHaveText("That's 3 digits. A ZIP code has 5, like 43215.");
  await expect(page.locator("#zip")).toHaveAttribute("aria-invalid", "true");
  await check(page, "ZIP error");
  // DA-6: Back on the first screen goes to the front page.
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page).toHaveURL(/\/$/);

  // The plan, scrolled through: one amber button at every point, red only in safety callouts.
  const planId = await newPlan(page);
  await page.goto(`/plan/${planId}`);
  await expect(page.getByTestId("reassurance")).toBeVisible();
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < height; y += 700) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    const amber = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>(".btn")].filter((el) => {
        const r = el.getBoundingClientRect();
        // checkVisibility: closed <details> content keeps its layout in Chromium but isn't drawn.
        return el.checkVisibility({ visibilityProperty: true }) && r.width > 2 && r.bottom > 0 && r.top < innerHeight;
      }).map((el) => el.innerText.trim()),
    );
    expect(amber.length, `plan at y=${y}: ${JSON.stringify(amber)}`).toBeLessThanOrEqual(1);
  }
  // Open every section so every callout and "Don't do this" list is on screen for the color check.
  await page.evaluate(() => document.querySelectorAll("main details").forEach((d) => ((d as HTMLDetailsElement).open = true)));
  expect(await redOutsideSafety(page), "plan: red outside a safety warning").toEqual([]);
  expect(await page.locator("[data-safety]").count()).toBeGreaterThan(0);
});

test("visual calm pass: the first plan screen at 375×812 is the reassurance and 3 steps, nothing else", async ({ page }) => {
  const planId = await newPlan(page);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(`/plan/${planId}`);
  await expect(page.getByTestId("reassurance")).toBeVisible();
  const cards = page.getByTestId("step-card");
  await expect(cards).toHaveCount(3);
  await expect(page.getByTestId("stage-progress")).toHaveText("0 of 3 done");
  // No sideways scroll at 375px (closed section cards keep their layout in Chromium; they clip it).
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  const fold = 812;
  // The 3 cards and the quiet "See the rest" link are fully on the first screen…
  for (let i = 0; i < 3; i++) expect((await cards.nth(i).boundingBox())!.y + (await cards.nth(i).boundingBox())!.height, `card ${i + 1}`).toBeLessThanOrEqual(fold);
  const more = (await page.getByTestId("more-this-stage-toggle").boundingBox())!;
  expect(more.y + more.height).toBeLessThanOrEqual(fold);
  await expect(page.getByTestId("more-this-stage-toggle")).toHaveText(/^See the rest of this week \(\d+ more\)$/);
  // …and nothing else starts above the fold: numbers, shopping list, Share menu, save bar.
  for (const id of ["plan-overview", "share-menu", "save-bar"]) {
    const box = await page.getByTestId(id).first().boundingBox();
    expect(box?.y ?? fold, id).toBeGreaterThanOrEqual(fold);
  }
  // Item 2: no gear count until something is ticked; item 3: no price note on the first screen.
  await expect(page.getByTestId("overall-progress")).toHaveCount(0);
  expect(await page.getByTestId("dashboard").getByTestId("buy-note").evaluateAll((els) => els.filter((e) => e.checkVisibility()).length)).toBe(0);
});

test("Compare options uses the full width of its card at 375px, so option names stay short", async ({ page }) => {
  const planId = await newPlan(page);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(`/plan/${planId}#gear`);
  const box = page.locator("details#gear").getByTestId("compare-options").filter({ hasText: "7-gallon" }).first();
  await box.getByText("Compare options").click();
  const card = (await page.locator("details#gear").boundingBox())!;
  const cmp = (await box.boundingBox())!;
  // The box spans the card's content (card minus its 16px padding each side), not a column beside Buy.
  expect(cmp.width).toBeGreaterThanOrEqual(card.width - 2 * 16 - 2);
  const lines = await box.locator("li p.font-semibold").evaluateAll((ps) => ps.map((p) => Math.round(p.getBoundingClientRect().height / parseFloat(getComputedStyle(p).lineHeight))));
  expect(lines.length).toBeGreaterThan(0);
  for (const n of lines) expect(n).toBeLessThanOrEqual(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

test("UX-47: the sample plan keeps one Build button in thumb reach above the section bar, on every tab", async ({ page }) => {
  await page.goto("/sample");
  await page.locator("main h1").first().waitFor();
  for (const tab of ["do-now", "supplies", "power-heat", "leaving", "people-plans"]) {
    await page.goto(`/sample#${tab}`);
    const cta = page.getByTestId("sample-cta").getByRole("button", { name: "Build my free plan" });
    await expect(cta).toBeVisible();
    const b = (await cta.boundingBox())!;
    const nav = (await page.getByTestId("plan-nav").boundingBox())!;
    const vh = page.viewportSize()!.height;
    expect(b.y + b.height, `${tab}: above the section bar`).toBeLessThanOrEqual(nav.y);
    expect(vh - (b.y + b.height), `${tab}: within thumb reach of the bottom`).toBeLessThan(140);
    expect(b.height).toBeGreaterThanOrEqual(44);
    expect((await amberButtons(page)).length, `${tab}: one amber button`).toBe(1);
  }
});
