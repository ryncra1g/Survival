import { expect, test } from "@playwright/test";

/** CK-1: with cookies blocked, "Build my free plan" ends on a clear message and a way forward, not "We can't find that page". */
test("cookies blocked: a clear message with an email option, not a dead end", async ({ browser }) => {
  const context = await browser.newContext({ baseURL: "http://localhost:3100" });
  // A browser that blocks cookies never stores what the server sets: strip every Set-Cookie header.
  await context.route("**/*", async (route) => {
    const r = await route.fetch({ maxRedirects: 0 });
    await context.clearCookies(); // (route.fetch keeps what the server sets in the browser's jar)
    const headers = { ...r.headers() };
    delete headers["set-cookie"];
    await route.fulfill({ response: r, headers }).catch(() => {}); // (the page may already be gone when the response is handed back)
  });
  const page = await context.newPage();
  await page.goto("/");
  await page.getByRole("button", { name: "Build my free plan" }).click();
  await expect(page).toHaveURL(/\/q\//);
  const box = page.getByTestId("cookies-blocked");
  await expect(box).toBeVisible();
  await expect(box).toContainText("Your browser is blocking cookies, so we can't save your plan here. Allow cookies for this site, or enter your email to keep it.");
  await expect(box.getByRole("textbox")).toBeVisible(); // the email box
  await expect(page.getByText("We can't find that page")).toHaveCount(0);
  await context.close();
});

test("cookies allowed: the questions open as usual", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Build my free plan" }).click();
  await expect(page).toHaveURL(/\/q\//);
  await expect(page.getByTestId("cookies-blocked")).toHaveCount(0);
  await expect(page.getByRole("heading").first()).toBeVisible();
});
