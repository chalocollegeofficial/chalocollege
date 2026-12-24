import { test, expect, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";

async function login(page: Page, role: string) {
  await page.goto("/login");
  await page.getByLabel("Email address", { exact: true }).fill(`e2e-${role}@example.test`);
  await page.getByLabel("Password", { exact: true }).fill("E2E-isolated-db-Only-2026!");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

test("SEO sees only blogs and backlinks and can create, trash and restore an article", async ({ page }) => {
  await login(page, "seo");
  await page.goto("/dashboard/seo");
  await expect(page.getByRole("heading", { name: "Blogs & articles", level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Digital Marketing", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Website pages \(/ })).toHaveCount(0);
  const website = await (await page.request.get("/api/cms/pages/?category=website")).json();
  expect(website.count).toBe(0);
  await page.getByRole("button", { name: "Create article", exact: true }).click();
  const dialog = page.getByRole("dialog");
  const type = dialog.getByLabel("Content type", { exact: true });
  await expect(type).toHaveValue("blog");
  await expect(type.locator("option")).toHaveCount(1);
  const stamp = String(Date.now());
  const heading = `Editorial draft ${stamp}`;
  await dialog.getByLabel("Page heading", { exact: true }).fill(heading);
  await dialog.getByLabel("URL path", { exact: true }).fill(`/blog/editorial-draft-${stamp}`);
  await dialog.getByLabel("Search title", { exact: true }).fill("Application preparation and document planning");
  await dialog.getByRole("textbox", { name: "Page content", exact: true }).fill("Read the official admission instructions and contact the institution before applying.");
  await dialog.getByRole("button", { name: "Save content", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole("searchbox", { name: "Search content" }).fill(stamp);
  const table = page.getByRole("table", { name: "Blogs & articles", exact: true });
  await expect(table.getByText(heading, { exact: true })).toBeVisible();
  await table.getByRole("button", { name: "Trash", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Move to trash", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Trash", exact: true }).click();
  await expect(table.getByText(heading, { exact: true })).toBeVisible();
  await table.getByRole("button", { name: "Restore draft", exact: true }).click();
  await expect(page.getByText("Restored as draft. Review before publishing.")).toBeVisible();
});

test("Digital Marketing owns listing categories and website pages at desktop and mobile sizes", async ({ page }) => {
  await login(page, "digital_marketing");
  await page.goto("/dashboard/marketing");
  await expect(page.getByRole("heading", { name: "Digital Marketing", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Colleges \(/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: /^Blogs & articles \(/ })).toHaveCount(0);
  await page.getByRole("button", { name: /^Website pages \(/ }).click();
  await page.getByRole("searchbox", { name: "Search content" }).fill("about");
  const table = page.getByRole("table", { name: "Website pages", exact: true });
  await expect(table.getByText("About Aao College", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /^Exams & updates \(/ }).click();
  await expect(page.getByRole("searchbox", { name: "Search content" })).toHaveValue("");
  await page.getByLabel("Publication status", { exact: true }).selectOption("draft");
  await page.getByRole("searchbox", { name: "Search content" }).fill("no-such-content-98765");
  await expect(page.getByText("No pages match this category and these filters.")).toBeVisible();
  for (const width of [320, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    if (width === 320 || width === 1440) {
      await page.evaluate(() => window.scrollTo(0, 0));
      if (width === 320) await expect.poll(() => page.locator(".workspace-sidebar").evaluate((element) => element.getBoundingClientRect().right)).toBeLessThanOrEqual(1);
      mkdirSync(".local/screenshots", { recursive: true });
      await page.screenshot({ path: `.local/screenshots/digital-marketing-${width}.png`, fullPage: true });
    }
  }
});

test("SEO tracks Medium and Pinterest placements in the dashboard", async ({ page }) => {
  await login(page, "seo");
  await page.goto("/dashboard/seo");
  await page.getByRole("button", { name: "Backlinks", exact: true }).click();
  await page.getByRole("button", { name: "Add backlink", exact: true }).click();
  const dialog = page.getByRole("dialog");
  const title = `Medium admission story ${Date.now()}`;
  await dialog.getByLabel("Task / article title", { exact: true }).fill(title);
  await dialog.getByLabel("Platform", { exact: true }).selectOption("medium");
  await dialog.getByLabel("Aao College target URL", { exact: true }).fill("https://aaocollege.com/admission-guides");
  await dialog.getByLabel("Placement URL", { exact: true }).fill("https://medium.com/@team/admission-story");
  await dialog.getByLabel("Status", { exact: true }).selectOption("live");
  await dialog.getByRole("button", { name: "Save backlink", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  const card = page.locator("article").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("dialog").getByLabel("Platform", { exact: true }).selectOption("pinterest");
  await page.getByRole("dialog").getByRole("button", { name: "Save backlink", exact: true }).click();
  await expect(card.getByText("Pinterest", { exact: true })).toBeVisible();
  await card.getByRole("button", { name: "Delete record", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete record", exact: true }).click();
  await expect(page.getByRole("heading", { name: title, exact: true })).toHaveCount(0);
});

test("developer can publish a labelled sponsored scholarship placement and remove it", async ({ page }) => {
  await login(page, "developer");
  await page.goto("/dashboard/promotions");
  await page.getByRole("button", { name: "Create promotion", exact: true }).click();
  const dialog = page.getByRole("dialog");
  const title = `Student scholarship briefing ${Date.now()}`;
  await dialog.getByLabel("Promotion type", { exact: true }).selectOption("scholarship");
  await dialog.getByLabel("Promotion title", { exact: true }).fill(title);
  await dialog.getByLabel("Description", { exact: true }).fill("Meet the organizers and read the current application requirements.");
  await dialog.getByLabel("Destination type", { exact: true }).selectOption("external");
  await dialog.getByLabel("External destination URL", { exact: true }).fill("https://example.com/scholarship");
  await dialog.getByLabel("Conducted / promoted by", { exact: true }).selectOption("own");
  await dialog.getByLabel("Enable sponsored placement", { exact: true }).check();
  await dialog.getByRole("button", { name: "Save promotion", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  const promotions = await (await page.request.get("/api/developer/promotions/")).json();
  const created = promotions.results.find((item: { title: string }) => item.title === title);
  expect(created).toBeTruthy();
  try {
    await page.goto("/");
    const placement = page.getByRole("complementary", { name: "Sponsored opportunities", exact: true });
    await expect(placement.getByRole("heading", { name: title, exact: true })).toBeVisible();
    await expect(placement.getByRole("link", { name: "View details" })).toHaveAttribute("rel", /sponsored/);
    await expect(placement.getByText("By Aao College", { exact: true })).toBeVisible();
  } finally {
    const csrf = (await (await page.request.get("/api/auth/csrf/")).json()).csrfToken;
    expect((await page.request.delete(`/api/developer/promotions/${created.id}/`, { headers: { "X-CSRFToken": csrf } })).status()).toBe(204);
  }
});
