import { devices, expect, test, type Page } from "@playwright/test";
import fs from "node:fs";

/**
 * The plan's five sections as tabs. Phones (under 768px): a fixed bottom bar in one row. Larger screens: one sticky row at the top.
 * The selected section is in the URL. The stage filter sits directly under the navigation, at the top of each section.
 */
const SAMPLE = JSON.parse(fs.readFileSync("samples/sample-answers.json", "utf8"));
const O = { origin: "http://localhost:3100" };
const TABS = [
  { id: "do-now", label: "Do now", title: "Do now" },
  { id: "supplies", label: "Supplies", title: "Supplies" },
  { id: "power-heat", label: "Power", title: "Power & heat" },
  { id: "leaving", label: "Leaving", title: "Leaving home" },
  { id: "people-plans", label: "People", title: "People & plans" },
];

/** One plan and one page for the whole file (builds are limited per IP per hour, and the plan only opens in the browser that built it); each test sets its own screen size. */
test.describe.configure({ mode: "serial" });
let page: Page;
let planId: string;
test.beforeAll(async ({ browser }) => {
  const ctx = await browser.newContext({ ...devices["iPhone 13"], baseURL: "http://localhost:3100" });
  page = await ctx.newPage();
  planId = await quickPlan(page);
});
test.afterAll(async () => page.context().close());

async function quickPlan(page: Page): Promise<string> {
  await page.goto("/");
  await page.getByRole("button", { name: "Build my free plan" }).click();
  await expect(page).toHaveURL(/\/q\//);
  const id = page.url().split("/q/")[1];
  // Leave the questionnaire page first: its own draft autosave (empty here) must not land after the build and replace the answers.
  // (Left on that page, the first live change on the new plan was refused with "This plan can't be updated" about one run in three.)
  await page.goto("/help");
  await page.waitForLoadState("networkidle");
  const r = await page.request.post(`/api/questionnaire/${id}/generate`, { data: { answers: SAMPLE, consent: { terms: true, health: true } }, headers: O });
  expect(r.status()).toBe(200);
  return (await r.json()).planId;
}

const navInView = async (page: Page) => {
  const box = await page.getByTestId("plan-nav").boundingBox();
  const h = page.viewportSize()!.height;
  return !!box && box.y >= 0 && box.y + box.height <= h + 1;
};

test.describe("phone, 375px: bottom tab bar", () => {
  const SIZE = { width: 375, height: 812 };

  test("the bar is visible at the top, middle and bottom of a long section, in one row, with no wrapped label", async () => {
    await page.setViewportSize(SIZE);
    await page.goto(`/plan/${planId}#supplies`);
    await page.getByRole("button", { name: "Expand all" }).click(); // make the section long
    const tabs = page.getByRole("tablist", { name: "Plan sections" }).getByRole("tab");
    await expect(tabs).toHaveCount(5);

    const total = await page.evaluate(() => document.documentElement.scrollHeight);
    expect(total).toBeGreaterThan(2500);
    for (const y of [0, Math.floor(total / 2), total]) {
      await page.evaluate((to) => window.scrollTo(0, to), y);
      expect(await navInView(page), `nav visible at scroll ${y}`).toBe(true);
    }

    // one row: every tab at the same height on screen; each at least 44px; no label wraps onto a second line
    const boxes = await tabs.evaluateAll((els) => els.map((el) => ({ r: el.getBoundingClientRect(), label: (el.querySelector("span:not([aria-hidden]):not(.hidden)") as HTMLElement | null) ?? el })).map(({ r, label }) => ({ y: r.y, w: r.width, h: r.height, lh: label.getBoundingClientRect().height })));
    expect(new Set(boxes.map((b) => Math.round(b.y))).size).toBe(1);
    for (const b of boxes) {
      expect(b.w).toBeGreaterThanOrEqual(44);
      expect(b.h).toBeGreaterThanOrEqual(44);
    }
    for (const t of TABS) {
      const label = page.getByRole("tab", { name: t.label }).locator("span.md\\:hidden:not([aria-hidden])");
      expect((await label.boundingBox())!.height, `${t.label} is on one line`).toBeLessThan(20);
    }
    // the bar is a single row of the five labels (the short ones), each with an icon
    await expect(page.getByTestId("plan-nav").locator("svg")).toHaveCount(5);
    // the end of the page is not hidden behind the bar
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const navTop = (await page.getByTestId("plan-nav").boundingBox())!.y;
    const lastBottom = await page.evaluate(() => (document.querySelector("footer") ?? document.body).getBoundingClientRect().bottom);
    expect(lastBottom).toBeLessThanOrEqual(navTop + 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });

  test("tapping each tab shows that section; the choice is marked and in the URL; reload and Back keep it", async () => {
    await page.setViewportSize(SIZE);
    await page.goto(`/plan/${planId}`);
    const panel = (id: string) => page.locator(`#ch-${id}`);
    await expect(panel("do-now")).toBeVisible(); // the first section shows by default
    for (const t of TABS.slice(1)) {
      await page.getByRole("tab", { name: t.label }).click();
      await expect(page.getByRole("tab", { name: t.label })).toHaveAttribute("aria-selected", "true");
      await expect(panel(t.id)).toBeVisible();
      await expect(panel(t.id).getByRole("heading", { level: 2, name: t.title })).toBeVisible();
      for (const other of TABS.filter((o) => o.id !== t.id)) await expect(panel(other.id)).toBeHidden();
      await expect(page).toHaveURL(new RegExp(`#${t.id}$`));
      // not by color alone: the selected tab has its own mark (the bar above it) as well as aria-selected
      await expect(page.getByRole("tab", { name: t.label }).locator("span[aria-hidden]:not(.hidden)").first()).toBeVisible();
      // the section starts at the top of the screen (the tap brings it into view)
      expect((await panel(t.id).boundingBox())!.y).toBeLessThan(200);
      expect(await navInView(page)).toBe(true);
    }
    // reload keeps the selected section; a shared link opens it
    await page.reload();
    await expect(page.getByRole("tab", { name: "People" })).toHaveAttribute("aria-selected", "true");
    await expect(panel("people-plans")).toBeVisible();
    await page.goto(`/plan/${planId}#power-heat`);
    await expect(page.getByRole("tab", { name: "Power" })).toHaveAttribute("aria-selected", "true");
    // Back goes to the section before
    await page.getByRole("tab", { name: "Leaving" }).click();
    await expect(panel("leaving")).toBeVisible();
    await page.goBack();
    await expect(panel("power-heat")).toBeVisible();
    await expect(page.getByRole("tab", { name: "Power" })).toHaveAttribute("aria-selected", "true");
    // a link to a card shows its section, with the card open
    await page.goto(`/plan/${planId}#water`);
    await expect(page.getByRole("tab", { name: "Supplies" })).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("details#water")).toHaveAttribute("open", "");
    await expect.poll(async () => (await page.locator("details#water").boundingBox())!.y).toBeLessThan(400); // scrolled to the card
    // a mangled address does not break the page
    await page.goto(`/plan/${planId}#%zz`);
    await expect(page.getByRole("tab", { name: "Do now" })).toHaveAttribute("aria-selected", "true");
  });

  test("rebuilding the plan keeps the selected section in the address", async () => {
    await page.setViewportSize(SIZE);
    await page.goto(`/plan/${planId}#supplies`);
    await page.locator("details#water").evaluate((d) => ((d as HTMLDetailsElement).open = true));
    const rebuilt = page.waitForResponse((r) => r.url().endsWith("/recompute") && r.request().method() === "POST" && r.ok() && (r.request().postData() ?? "").includes('"waterFilter":"household"'));
    await page.locator("details#water").getByTestId("water-filter-control").getByRole("button", { name: /^Household filter/ }).click();
    await expect(page.locator("details#water").getByTestId("water-filter-control").getByRole("button", { name: /^Household filter/ })).toHaveAttribute("aria-pressed", "true");
    await rebuilt; // the plan is rebuilt: the first save on a new plan succeeds
    await page.waitForLoadState("networkidle"); // ...and the page refreshed
    await expect(page).toHaveURL(/#supplies$/);
    await page.reload();
    await expect(page.getByRole("tab", { name: "Supplies" })).toHaveAttribute("aria-selected", "true");
  });

  test("the stage filter is directly under the heading at the top of every section and they agree", async () => {
    await page.setViewportSize(SIZE);
    await page.goto(`/plan/${planId}`);
    for (const t of TABS) {
      await page.getByRole("tab", { name: t.label }).click();
      const panel = page.locator(`#ch-${t.id}`);
      const filter = panel.getByTestId("stage-filter");
      await expect(filter).toBeVisible();
      const p = (await panel.boundingBox())!;
      const f = (await filter.boundingBox())!;
      if (t.id === "do-now") {
        // Do now opens with the first screen (Start with these 3); its filter comes right after it, before the overview
        const cards = page.getByTestId("first-screen");
        const c = (await cards.boundingBox())!;
        expect(f.y, "Do now: the filter follows the first screen").toBeGreaterThanOrEqual(c.y + c.height - 1);
        const overview = (await page.getByTestId("plan-overview").first().boundingBox())!;
        expect(overview.y).toBeGreaterThan(f.y);
      } else expect(f.y - p.y, `${t.label}: the filter is at the top of the section`).toBeLessThan(120);
      await expect(filter.getByRole("group", { name: "Stage" }).getByRole("button")).not.toHaveCount(0);
    }
    // GRID-01: the one plain line about the grid sits with the stage filter
    await expect(page.locator("#ch-supplies").getByTestId("stage-filter")).toContainText("This plan assumes no grid power for the length you choose.");
    // choosing a stage in one section is the choice in every section
    await page.getByRole("tab", { name: "Supplies" }).click();
    await page.locator("#ch-supplies").getByTestId("stage-filter").getByRole("button", { name: "3 days" }).click();
    await page.getByRole("tab", { name: "People" }).click();
    await expect(page.locator("#ch-people-plans").getByTestId("stage-filter").getByRole("button", { name: "3 days" })).toHaveAttribute("aria-pressed", "true");
    // the cards follow the stage: the header line, and the water card's amount, are the 3-day ones (the plan is saved and refreshed)
    await expect(page.getByRole("heading", { level: 1 }).locator("xpath=following-sibling::*[1]")).toContainText("3 days", { timeout: 15_000 });
    await page.getByRole("tab", { name: "Supplies" }).click();
    await expect(page.locator("details#water").getByTestId("card-key")).toContainText("12 gal");
    await expect(page.locator("details#water")).not.toContainText("54 gal");
    await page.reload(); // the choice is saved with the plan
    await expect(page.getByRole("heading", { level: 1 }).locator("xpath=following-sibling::*[1]")).toContainText("3 days");
    await expect(page.locator("details#water").getByTestId("card-key")).toContainText("12 gal");
    await page.locator("#ch-supplies").getByTestId("stage-filter").getByRole("button", { name: "2 weeks" }).click();
    await expect(page.locator("details#water").getByTestId("card-key")).toContainText("54 gal", { timeout: 15_000 });
    await expect(page.getByRole("heading", { level: 1 }).locator("xpath=following-sibling::*[1]")).toContainText("2 weeks");
  });

  test("the site Menu has the plan's own actions from every tab", async () => {
    await page.setViewportSize(SIZE);
    for (const t of TABS) {
      await page.goto(`/plan/${planId}#${t.id}`);
      await page.getByTestId("site-menu").locator("summary").click();
      const actions = page.getByTestId("menu-plan-actions");
      for (const l of ["Save my plan", "Download PDF (short plan)", "Download the full plan", "Fridge checklist", "Print"]) await expect(actions.getByText(l, { exact: true }), `${t.label}: ${l}`).toBeVisible();
      for (const l of ["Download PDF (short plan)", "Download the full plan", "Fridge checklist"]) {
        const r = await page.request.get((await actions.getByRole("link", { name: l }).getAttribute("href"))!);
        expect(r.status(), `${t.label}: ${l}`).toBe(200);
        expect(r.headers()["content-type"]).toContain("application/pdf");
      }
      // the menu fits on screen with every item at least 44px tall
      const box = (await page.getByTestId("site-menu").getByRole("navigation", { name: "Site menu" }).boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(SIZE.width);
      for (const el of await actions.getByRole("link").all()) expect((await el.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await page.keyboard.press("Escape");
    }
    // Save my plan, from a tab other than Do now, shows the Save box (and opens it)
    await page.goto(`/plan/${planId}#power-heat`);
    await page.getByTestId("site-menu").locator("summary").click();
    await page.getByTestId("menu-plan-actions").getByRole("link", { name: "Save my plan" }).click();
    await expect(page.getByRole("tab", { name: "Do now" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByTestId("save-bar")).toBeVisible();
    await expect(page.getByTestId("save-bar")).toHaveAttribute("open", "");
    // not on other pages
    await page.goto("/help");
    await page.getByTestId("site-menu").locator("summary").click();
    await expect(page.getByTestId("menu-plan-actions")).toHaveCount(0);
  });

  test("Do now has no Expand all and carries the disclaimer card; the Share menu opens upward, clear of the bottom bar", async () => {
    await page.setViewportSize(SIZE);
    await page.goto(`/plan/${planId}`);
    await expect(page.getByRole("button", { name: "Expand all" })).toHaveCount(0); // UX-39
    await expect(page.locator("#ch-do-now #about")).toHaveCount(1); // UX-38: the disclaimer card is on Do now only
    for (const id of ["supplies", "power-heat", "leaving", "people-plans"]) await expect(page.locator(`#ch-${id} #about`)).toHaveCount(0);
    await page.getByRole("tab", { name: "Supplies" }).click();
    await expect(page.getByRole("button", { name: "Expand all" })).toBeVisible();
    // UX-42: the Share menu opens upward, never over the bottom bar
    await page.getByRole("tab", { name: "Do now" }).click();
    await page.getByTestId("share-menu").scrollIntoViewIfNeeded();
    await page.getByTestId("share-menu").locator("summary").first().click();
    const menu = (await page.getByTestId("share-menu").locator("[role=group]").boundingBox())!;
    const bar = (await page.getByTestId("plan-nav").boundingBox())!;
    expect(menu.y + menu.height).toBeLessThanOrEqual(bar.y + 1);
    await page.keyboard.press("Escape");
  });

  test("keyboard and screen readers: tab roles, labels and arrow keys", async () => {
    await page.setViewportSize(SIZE);
    await page.goto(`/plan/${planId}`);
    const list = page.getByRole("tablist", { name: "Plan sections" });
    await expect(list).toBeVisible();
    for (const t of TABS) {
      const tab = page.getByRole("tab", { name: t.label });
      await expect(tab).toHaveAttribute("aria-controls", `ch-${t.id}`);
      await expect(page.locator(`#ch-${t.id}`)).toHaveAttribute("role", "tabpanel");
      await expect(page.locator(`#ch-${t.id}`)).toHaveAttribute("aria-labelledby", `tab-${t.id}`);
    }
    // only the selected tab is in the tab order; the arrow keys move between tabs
    await page.getByRole("tab", { name: "Do now" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("tab", { name: "Supplies" })).toBeFocused();
    await expect(page.getByRole("tab", { name: "Supplies" })).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("End");
    await expect(page.getByRole("tab", { name: "People" })).toBeFocused();
    await page.keyboard.press("ArrowRight"); // wraps
    await expect(page.getByRole("tab", { name: "Do now" })).toBeFocused();
    await page.keyboard.press("Home");
    await expect(page.getByRole("tab", { name: "Do now" })).toHaveAttribute("aria-selected", "true");
  });
});

test.describe("desktop, 1024px: one sticky row at the top", () => {
  const SIZE = { width: 1024, height: 800 };

  test("one row that never wraps, sticky while scrolling, with the full names", async () => {
    await page.setViewportSize(SIZE);
    // first load, nothing scrolled: the tab row is right under the site header, in view, and the overview is the first content of Do now
    await page.goto(`/plan/${planId}`);
    await page.evaluate(() => window.scrollTo(0, 0));
    const nav0 = (await page.getByTestId("plan-nav").boundingBox())!;
    const headerBottom = await page.evaluate(() => document.querySelector("header")!.getBoundingClientRect().bottom);
    expect(nav0.y - headerBottom, "the row is right under the site header").toBeLessThanOrEqual(16);
    expect(nav0.y + nav0.height, "the row is on the first screen").toBeLessThanOrEqual(SIZE.height);
    for (const id of ["dashboard", "plan-overview"]) await expect(page.locator("#ch-do-now").getByTestId(id)).toBeVisible();
    const dash = (await page.getByTestId("dashboard").boundingBox())!;
    expect(dash.y, "Start with these 3 comes after the row").toBeGreaterThan(nav0.y + nav0.height - 1);
    await page.goto(`/plan/${planId}#supplies`);
    await page.getByRole("button", { name: "Expand all" }).click();
    const tabs = page.getByRole("tablist", { name: "Plan sections" }).getByRole("tab");
    await expect(tabs).toHaveCount(5);
    for (const t of TABS) await expect(page.getByRole("tab", { name: t.title })).toBeVisible();
    const ys = await tabs.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().y)));
    expect(new Set(ys).size).toBe(1);
    for (const t of TABS) expect((await page.getByRole("tab", { name: t.title }).locator("span.md\\:inline").boundingBox())!.height, `${t.title} on one line`).toBeLessThan(26);
    // sticky: after scrolling a long way, the row is still at the top of the screen
    const total = await page.evaluate(() => document.documentElement.scrollHeight);
    for (const y of [Math.floor(total / 3), Math.floor((2 * total) / 3), total]) {
      await page.evaluate((to) => window.scrollTo(0, to), y);
      const top = (await page.getByTestId("plan-nav").boundingBox())!.y;
      expect(top, `sticky at scroll ${y}`).toBeGreaterThanOrEqual(-1);
      expect(top).toBeLessThan(10);
    }
    await page.getByRole("tab", { name: "People & plans" }).click();
    await expect(page.locator("#ch-people-plans")).toBeVisible();
    await expect(page).toHaveURL(/#people-plans$/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });
});

test.describe("narrowest phones", () => {
  const SIZE = { width: 320, height: 640 };
  test("five labels still fit on one line at 320px", async () => {
    await page.setViewportSize(SIZE);
    await page.goto(`/plan/${planId}`);
    for (const t of TABS) expect((await page.getByRole("tab", { name: t.label }).locator("span.md\\:hidden:not([aria-hidden])").boundingBox())!.height).toBeLessThan(20);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });
});
