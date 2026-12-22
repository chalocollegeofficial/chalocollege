import { expect, test } from "@playwright/test";

test("the scroll story changes photographs and reverses without trapping navigation", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  await expect(
    page.locator('a[href="/dashboard"], a[href="/login"]'),
  ).toHaveCount(0);
  const secondPhoto = page.locator(".journey-frame").nth(1);
  const secondChapter = page.locator(".journey-step").nth(1);
  await secondChapter.scrollIntoViewIfNeeded();
  await expect(secondPhoto).toHaveCSS("opacity", "1");
  await expect(
    secondChapter.getByRole("heading", { name: "Make a plan." }),
  ).toBeVisible();
  await page
    .getByRole("heading", { name: /Big decision\.\s*Let's make it clearer\./ })
    .scrollIntoViewIfNeeded();
  await expect(secondPhoto).toHaveCSS("opacity", "0");
  await page
    .getByRole("link", { name: "Browse the college directory" })
    .click();
  await expect(page).toHaveURL(/\/colleges$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page
    .getByRole("link", { name: "Aao College home", exact: true })
    .first()
    .click();
  await expect(
    page.getByRole("link", { name: "Find your college", exact: true }),
  ).toBeVisible();
});

test("reduced-motion visitors can read the entire story without parallax", async ({
  browser,
}) => {
  const context = await browser.newContext({
    reducedMotion: "reduce",
    viewport: { width: 1440, height: 1000 },
  });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.locator(".cinema-image")).toHaveCSS("transform", "none");
  await page
    .getByRole("heading", { name: "Make a plan." })
    .scrollIntoViewIfNeeded();
  await expect(
    page.getByRole("heading", { name: "Make a plan." }),
  ).toBeVisible();
  await expect(page.locator(".cinema-image")).toHaveCSS("transform", "none");
  await page.locator(".faq-list summary").first().click();
  await expect(page.locator(".faq-list details").first()).toHaveAttribute(
    "open",
    "",
  );
  await context.close();
});

test("mobile navigation works with the keyboard and closes after navigation", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const menu = page.getByLabel("Open navigation");
  await menu.focus();
  await page.keyboard.press("Enter");
  const colleges = page
    .getByRole("navigation", { name: "Mobile navigation" })
    .getByRole("link", { name: "Colleges", exact: true });
  await expect(colleges).toBeVisible();
  await colleges.click();
  await expect(page).toHaveURL(/\/colleges$/);
  await expect(page.locator(".mobile-navigation")).not.toHaveAttribute(
    "open",
    "",
  );
});

test("the homepage is readable and its FAQ works without JavaScript", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Find your college.Shape your future.",
  );
  await expect(
    page.getByRole("link", { name: "Find your college", exact: true }),
  ).toBeVisible();
  await page.locator(".faq-list summary").first().click();
  await expect(page.locator(".faq-list details").first()).toHaveAttribute(
    "open",
    "",
  );
  await context.close();
});
