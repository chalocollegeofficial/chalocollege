import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("**://www.googletagmanager.com/**", route => route.fulfill({ contentType: "application/javascript", body: "" }));
});

test("comparison landing is indexable, while shareable filtered comparisons stay noindex", async ({ page, request }) => {
  const redirect = await request.get('/compare?selected=vit-vellore&degree=btech', {maxRedirects:0});
  expect(redirect.status()).toBe(308);
  expect(redirect.headers().location).toBe('/compare-colleges?selected=vit-vellore&degree=btech');
  await page.goto("/compare-colleges");
  await expect(page).toHaveURL(/\/compare-colleges$/);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "index, follow");
  await expect(page.getByRole("heading", { name: "How to compare colleges before admission" })).toBeVisible();
  await page.goto("/compare-colleges?selected=vit-vellore&degree=btech");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://aaocollege.com/compare-colleges");
  await expect(page.getByRole("table")).toContainText("Vellore");
  const body = await (await request.get("/compare-colleges")).text();
  expect(body).toContain("How to compare colleges before admission");
  expect(body).not.toContain('"@type":"FAQPage"');
  const sitemap = await (await request.get('/sitemap-pages-1.xml')).text();
  expect(sitemap).toContain('https://aaocollege.com/compare-colleges</loc>');
  expect(sitemap).not.toContain('https://aaocollege.com/compare</loc>');
});

test("location metadata and paginated canonicals distinguish the collection", async ({ page }) => {
  await page.goto("/colleges/state/delhi");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /Colleges in Delhi/);
  await page.goto("/colleges?page=2");
  await expect(page).toHaveTitle(/Page 2/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://aaocollege.com/colleges?page=2");
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", "https://aaocollege.com/colleges?page=2");
});

test("student guides are readable without JavaScript and calculator examples stay usable at 320px", async ({ browser, page, request }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const reader = await context.newPage();
  await reader.goto("/best-colleges-in-india");
  await expect(reader.getByRole("heading", { level: 1 })).toHaveText("How to find the best college for you in India");
  await expect(reader.locator("article").getByRole("link", { name: "Compare colleges", exact: true })).toBeVisible();
  const sitemap = await (await request.get("/sitemap-pages-1.xml")).text();
  expect(sitemap).toContain("https://aaocollege.com/best-colleges-in-india</loc>");
  await context.close();
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto("/education-loan-emi-calculator");
  await expect(page.getByRole("table")).toContainText("Rs 10,624");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  const result = page.locator(".calculator-result");
  await expect(result.locator("strong")).toContainText("10,624");
  await page.getByRole("spinbutton", { name: "Annual interest (%)" }).fill("0");
  await expect(result.locator("strong")).toContainText("8,333");
  const schemas = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(schemas.some(value => value.includes('"@type":"WebApplication"'))).toBe(true);
});
