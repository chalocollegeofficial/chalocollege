import { expect, test } from "@playwright/test";

const college = "/colleges/bennett-university-62u36yhi0li4vdkjw0las0tgk";

test("college information cards switch panels without scrolling or changing the URL", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(college);
  const cards = page.getByRole("group", { name: "Choose college information" });
  await cards.scrollIntoViewIfNeeded();
  await expect(cards.getByRole("radio")).toHaveCount(6);
  for (const value of ["courses", "facilities", "photos", "admission", "faqs", "overview"]) {
    const before = await page.evaluate(() => scrollY);
    await page.locator(`label[for="college-view-${value}"]`).click();
    await expect(page.locator(`#college-panel-${value}`)).toBeVisible();
    await expect(page.locator("[data-panel]:visible")).toHaveCount(1);
    expect(Math.abs((await page.evaluate(() => scrollY)) - before)).toBeLessThan(3);
    expect(new URL(page.url()).hash).toBe("");
  }
  await cards.getByRole("radio", { name: /^Overview/ }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#college-view-courses")).toBeChecked();
  await expect(page.locator("#college-panel-courses")).toBeVisible();
});

test("college directory cards show each institution's image and handle missing images", async ({ page }) => {
  await page.goto("/colleges");
  const search = page.getByRole("searchbox", { name: "Search colleges" });
  await search.fill("Bennett");
  await page.getByRole("button", { name: "Find colleges", exact: true }).click();
  await expect(page.locator("[data-directory-card]:visible")).toHaveCount(1);
  const photo = page.locator("[data-directory-card]:visible img");
  await expect(photo).toHaveAttribute("alt", "Photo listed for Bennett University");
  await photo.scrollIntoViewIfNeeded();
  await expect.poll(() => photo.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0), { timeout: 90000 }).toBe(true);
  await search.fill("Capital College");
  await page.getByRole("button", { name: "Find colleges", exact: true }).click();
  await expect(page.locator("[data-directory-card]:visible img")).toHaveCount(0);
  await expect(page.locator("[data-directory-card]").getByText("Institution profile", { exact: true })).toBeVisible();
});

test("journal filters, pagination and article covers work", async ({ page }) => {
  await page.goto("/admission-guides");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Admission guides & stories");
  await expect(page.locator("[data-catalog-card]:visible")).toHaveCount(9);
  await page.getByRole("navigation", { name: "Article pages" }).getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Page 2 of 5", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /^Exams/ }).click();
  const first = page.locator("[data-catalog-card]:visible").first();
  await expect(first).toContainText("Exams");
  const title = await first.getByRole("heading").innerText();
  await first.getByRole("heading").getByRole("link").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(page.locator("main header img")).toHaveCount(1);
  await expect(page.locator("main article").first()).not.toContainText("Related admission and career guides");
});

test("information cards and the complete journal work without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 1000 } });
  const page = await context.newPage();
  await page.goto(college);
  await page.locator('label[for="college-view-photos"]').click();
  await expect(page.locator("#college-panel-photos")).toBeVisible();
  await expect(page.locator("#college-panel-overview")).not.toBeVisible();
  await page.goto("/admission-guides");
  await expect(page.locator("[data-catalog-card]:visible")).toHaveCount(45);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  await context.close();
});
