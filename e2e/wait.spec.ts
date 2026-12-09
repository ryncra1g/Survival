import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";

/**
 * The waiting mark (DESIGN.md E8): the house-and-check mark, no words on screen, one line for screen readers. It shows only if the
 * wait lasts about 400 ms and stays at least 800 ms once shown. A still mark under reduced motion. The build request is answered by
 * the test (no real build), so the timing is exact and no plan is made.
 */
const SAMPLE = JSON.parse(fs.readFileSync("samples/sample-answers.json", "utf8"));

async function atLastScreen(page: Page, delayMs: number) {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.route("**/api/questionnaire/*/generate", async (route) => {
    await new Promise((r) => setTimeout(r, delayMs));
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ planId: "0".repeat(32), emailed: false }) });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Build my free plan" }).first().click();
  await page.waitForURL(/\/q\//);
  await page.locator("main h1").first().waitFor();
  const draft = { ...SAMPLE, _step: 99 };
  await page.evaluate((d) => localStorage.setItem(`rp_q_${location.pathname.split("/q/")[1]}`, JSON.stringify(d)), draft);
  await page.reload();
  await page.locator("label[for=termsConsent]").click();
  const health = page.locator("label[for=healthConsent]");
  if (await health.count()) await health.click();
}

test("a long wait shows the mark after about 400 ms: no words, one status line, no old stage text", async ({ page }) => {
  await atLastScreen(page, 2500);
  const t0 = Date.now();
  await page.getByRole("button", { name: "Build my plan" }).click();
  const mark = page.getByTestId("wait-mark");
  await expect(mark).toHaveCount(0); // not at once (and "appeared" below must be at least 350 ms, so it was not there before then either)
  await expect(mark).toBeVisible({ timeout: 2000 });
  const appeared = Date.now() - t0;
  expect(appeared).toBeGreaterThanOrEqual(350);
  expect(appeared).toBeLessThan(1500);
  await expect(mark.getByText("Building your plan")).toBeAttached();
  await expect(page.getByRole("status")).toHaveCount(1);
  // UX-50: the waiting page has one h1 (axe page-has-heading-one), read by screen readers and not shown
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Building your plan");
  const box = page.getByTestId("build-progress");
  // nothing readable on screen: the one line is for screen readers
  const visibleWords = await box.evaluate((el) => {
    const out: string[] = [];
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) if (n.textContent?.trim() && !n.parentElement?.closest(".sr-only")) out.push(n.textContent.trim());
    return out;
  });
  expect(visibleWords).toEqual([]);
  for (const old of ["Reading your area's hazards", "Calculating water, food and fuel", "Organizing your first steps"]) await expect(page.getByText(old)).toHaveCount(0);
  // it animates (draws itself) unless motion is reduced
  expect(await page.locator(".wm-roof").evaluate((el) => getComputedStyle(el).animationName)).toBe("wm-roof");
});

test("under reduced motion it is a still mark", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await atLastScreen(page, 2500);
  await page.getByRole("button", { name: "Build my plan" }).click();
  await expect(page.getByTestId("wait-mark")).toBeVisible({ timeout: 3000 });
  expect(await page.locator(".wm-check").evaluate((el) => getComputedStyle(el).animationDuration)).toBe("0s");
  expect(await page.locator(".wm-check").evaluate((el) => getComputedStyle(el).strokeDashoffset)).toBe("0px");
});

test("a quick wait shows no mark at all", async ({ page }) => {
  await atLastScreen(page, 0);
  // Record the mark if it is ever put on the page (sessionStorage survives the move to the plan page), then wait for the build to finish.
  await page.evaluate(() => {
    sessionStorage.removeItem("markSeen");
    new MutationObserver(() => {
      if (document.querySelector("[data-testid=wait-mark]")) sessionStorage.setItem("markSeen", "1");
    }).observe(document.documentElement, { childList: true, subtree: true });
  });
  const built = page.waitForResponse((r) => r.url().includes("/api/questionnaire/") && r.url().endsWith("/generate"));
  await page.getByRole("button", { name: "Build my plan" }).click();
  await built;
  await page.waitForURL((u) => u.pathname.startsWith("/plan/"));
  expect(await page.evaluate(() => sessionStorage.getItem("markSeen"))).toBeNull();
  await expect(page.getByTestId("wait-mark")).toHaveCount(0);
});

test("it works in dark mode too (brand tokens, so the mark stays visible)", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await atLastScreen(page, 2500);
  await page.getByRole("button", { name: "Build my plan" }).click();
  await expect(page.getByTestId("wait-mark")).toBeVisible({ timeout: 3000 });
  const stroke = await page.locator(".wm-walls").evaluate((el) => getComputedStyle(el).stroke);
  expect(stroke).not.toBe("none");
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).not.toBe("rgb(255, 255, 255)");
});
