import { test, expect, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";

async function openSeo(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email address", { exact: true }).fill("e2e-seo@example.test");
  await page.getByLabel("Password", { exact: true }).fill("E2E-isolated-db-Only-2026!");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto("/dashboard/seo");
  await expect(page.getByRole("button", { name: /^Blogs & articles \(/ })).toHaveAttribute("aria-pressed", "true");
}

test("SEO defaults to blogs, separates About us, and keeps search and status scoped to the selected category", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await openSeo(page);
  const website = await (await page.request.get("/api/cms/pages/?category=website&q=about")).json();
  const about = website.results.find((item: { path: string; canonical_path?: string }) => item.path === "/about" || item.canonical_path === "/about-us");
  expect(about).toBeTruthy();
  const blogs = page.getByRole("table", { name: "Blogs & articles", exact: true });
  await expect(blogs.getByText(about.heading, { exact: true })).toHaveCount(0);
  await expect(blogs.getByRole("cell", { name: "Website page", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: /^Website pages \(/ }).click();
  await page.getByRole("searchbox", { name: "Search content" }).fill("about");
  const pages = page.getByRole("table", { name: "Website pages", exact: true });
  await expect(pages.getByText(about.heading, { exact: true })).toBeVisible();
  await expect(pages.getByRole("cell", { name: "Blog article", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: /^Blogs & articles \(/ }).click();
  await expect(page.getByRole("searchbox", { name: "Search content" })).toHaveValue("");
  await page.getByLabel("Publication status", { exact: true }).selectOption("draft");
  await expect(blogs.getByRole("cell", { name: "Published", exact: true })).toHaveCount(0);
  await page.getByRole("searchbox", { name: "Search content" }).fill("no-such-editorial-page-98765");
  await expect(page.getByText("No pages match this category and these filters.")).toBeVisible();
  for (const width of [320, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await expect(page.getByRole("button", { name: /^Website pages \(/ })).toBeVisible();
    if (width === 320 || width === 1440) {
      await page.evaluate(() => window.scrollTo(0, 0));
      if (width === 320) {
        await expect.poll(() => page.locator(".workspace-sidebar").evaluate((element) => element.getBoundingClientRect().right)).toBeLessThanOrEqual(1);
      }
      mkdirSync(".local/screenshots", { recursive: true });
      await page.screenshot({ path: `.local/screenshots/seo-categories-${width}.png`, fullPage: true });
    }
  }
  expect(errors).toEqual([]);
});

test("creating from Blogs selects the right content type and refreshes category and draft counts", async ({ page }) => {
  await openSeo(page);
  const before = await (await page.request.get("/api/cms/pages/categories/")).json();
  const previous = before.categories.find((item: { id: string }) => item.id === "blogs");
  await page.getByRole("button", { name: "Create page", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Content type", { exact: true })).toHaveValue("blog");
  const stamp = String(Date.now());
  const heading = `Dashboard category draft ${stamp}`;
  await dialog.getByLabel("Page heading", { exact: true }).fill(heading);
  await dialog.getByLabel("URL path", { exact: true }).fill(`/blog/dashboard-category-${stamp}`);
  await dialog.getByLabel("Search title", { exact: true }).fill("Application preparation and document planning");
  await dialog.getByLabel("Search description", { exact: true }).fill("Prepare your application documents, compare official requirements, and plan the next steps with the admissions office.");
  await dialog.getByRole("textbox", { name: "Page content", exact: true }).fill("Read the official admission instructions, organize your documents, and contact the institution if you need clarification before applying.");
  await dialog.getByRole("button", { name: "Save content", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("button", { name: `Blogs & articles (${previous.total + 1} pages)`, exact: true })).toBeVisible();
  await page.getByLabel("Publication status", { exact: true }).selectOption("draft");
  await page.getByRole("searchbox", { name: "Search content" }).fill(stamp);
  const table = page.getByRole("table", { name: "Blogs & articles", exact: true });
  await expect(table.getByText(heading, { exact: true })).toBeVisible();
  await expect(table.getByRole("cell", { name: "Draft", exact: true })).toBeVisible();
  const after = await (await page.request.get("/api/cms/pages/categories/")).json();
  const current = after.categories.find((item: { id: string }) => item.id === "blogs");
  expect(current.drafts).toBe(previous.drafts + 1);
});
