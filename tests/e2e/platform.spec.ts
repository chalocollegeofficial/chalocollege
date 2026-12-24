import { test, expect, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";

async function login(page: Page, role: string) {
  await page.goto("/login");
  await page.getByLabel("Email address", { exact: true }).fill(`e2e-${role}@example.test`);
  await page
    .getByLabel("Password", { exact: true })
    .fill("E2E-isolated-db-Only-2026!");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

test("public site works without JavaScript and preserves SEO metadata", async ({
  browser,
  request,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/about-us");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "About Aao College",
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "https://aaocollege.com/about-us",
  );
  expect(
    await page.locator(".faq-list details").count(),
  ).toBeGreaterThanOrEqual(2);
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  const sitemapText = await sitemap.text();
  expect(sitemapText).toContain("<sitemapindex ");
  const sitemapFiles = [...sitemapText.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => new URL(match[1]).pathname);
  const childSitemaps = await Promise.all(sitemapFiles.map(async path => {
    const response = await request.get(path);
    expect(response.status()).toBe(200);
    return response.text();
  }));
  const publishedUrls = childSitemaps.flatMap(text => [...text.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]));
  expect(new Set(publishedUrls).size).toBeGreaterThanOrEqual(647);
  expect(publishedUrls).toContain("https://aaocollege.com/entrance-exams");
  expect((await request.get("/this-page-does-not-exist")).status()).toBe(404);
  await context.close();
});

for (const width of [320, 768, 1024, 1440]) {
  test(`homepage is usable at ${width}px`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(
      page.getByRole("link", { name: "Find your college", exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
    await page.locator(".faq-list summary").first().click();
    await expect(page.locator(".faq-list details").first()).toHaveAttribute(
      "open",
      "",
    );
    expect(errors).toEqual([]);
    mkdirSync(".local/screenshots", { recursive: true });
    await page.screenshot({
      path: `.local/screenshots/home-${width}.png`,
      fullPage: true,
    });
  });
}

test("website enquiries enter the CRM and can be assigned", async ({
  page,
}) => {
  await page.goto("/contact-us");
  await page.getByLabel("Full name").fill("Browser Created Student");
  await page.getByLabel("Phone number").fill("9000000004");
  await page.getByLabel("Course or college").fill("MBA application planning");
  await page.getByLabel("I agree to be contacted").check();
  await page.getByRole("button", { name: "Request a callback" }).click();
  await expect(
    page.getByRole("heading", { name: "Your next step is in motion." }),
  ).toBeVisible();
  await login(page, "admin");
  await page.getByRole("link", { name: "CRM & follow-ups" }).click();
  await page
    .getByRole("button", { name: "Browser Created Student", exact: true })
    .click();
  await page.getByLabel("Assigned counselor").selectOption({ label: "Staff" });
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByRole("row").filter({ hasText: "Browser Created Student" }),
  ).toContainText("Staff");
  await page.screenshot({
    path: ".local/screenshots/crm-desktop.png",
    fullPage: true,
  });
});

test("staff sees assigned students and can add notes and follow-ups", async ({
  page,
}) => {
  await login(page, "staff");
  await page.getByRole("link", { name: "CRM & follow-ups" }).click();
  await expect(
    page.getByRole("button", { name: "Assigned E2E Student", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: "Unassigned Private E2E Student",
      exact: true,
    }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Assigned E2E Student", exact: true })
    .click();
  await page
    .getByLabel("Conversation note", { exact: true })
    .fill("Discussed eligibility and official fee verification.");
  await page.getByRole("button", { name: "Add note", exact: true }).click();
  await expect(
    page.getByText("Discussed eligibility and official fee verification."),
  ).toBeVisible();
  await page.getByLabel("Due date and time").fill("2026-12-25T12:00");
  await page.getByLabel("Next action").fill("Call after brochure review");
  await page.getByRole("button", { name: "Schedule follow-up" }).click();
  await expect(page.getByText("Follow-up scheduled.")).toBeVisible();
  await page.getByRole("button", { name: "Close dialog" }).click();
  await page.getByRole("tab", { name: /Follow-ups/ }).click();
  await expect(page.getByText("Call after brochure review")).toBeVisible();
  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().includes("/crm/follow-ups/") &&
        response.request().method() === "PATCH" &&
        response.status() === 200,
    ),
    page
      .getByRole("checkbox", {
        name: "Complete follow-up for Assigned E2E Student",
      })
      .check(),
  ]);
  await page.goto("/dashboard/developer");
  await expect(
    page.getByRole("heading", { name: "Developer access is not assigned." }),
  ).toBeVisible();
});

test("SEO editors can publish an article with FAQs and server-rendered metadata", async ({
  page,
}) => {
  await login(page, "seo");
  await page.goto("/dashboard/seo");
  await page.getByRole("button", { name: "Create article", exact: true }).click();
  await expect(page.getByLabel("Content type", { exact: true })).toHaveValue("blog");
  await page
    .getByLabel("Page heading", { exact: true })
    .fill("Application document guide");
  await page.getByLabel("URL path").fill("/e2e-application-guide");
  await page
    .getByLabel("Search title")
    .fill("Application Document Guide | Aao College");
  await page
    .getByLabel("Search description")
    .fill(
      "Prepare your application documents, verify the official admission requirements, and organize your questions before applying to a college.",
    );
  await page
    .getByRole("textbox", { name: "Page content", exact: true })
    .fill(
      "Check the institution’s official admission instructions. Prepare the required academic documents and ask the admissions office to clarify anything that is missing.",
    );
  await page.getByRole("button", { name: "Add a question" }).click();
  await page
    .getByLabel("Question 1")
    .fill("Where should I verify the required documents?");
  await page
    .getByLabel("Answer", { exact: true })
    .fill(
      "Use the institution’s official admission instructions and contact the admissions office for clarification.",
    );
  await page.getByLabel("Published", { exact: true }).check();
  await page.getByRole("button", { name: "Save content" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goto("/e2e-application-guide");
  await expect(page).toHaveTitle("Application Document Guide | Aao College");
  await expect(page.locator(".faq-list summary")).toContainText(
    "Where should I verify",
  );
});

test("developer sees integration readiness without access to student leads", async ({
  page,
}) => {
  await login(page, "developer");
  await page.goto("/dashboard/developer");
  await expect(
    page.getByRole("heading", { name: "Meta Lead Ads" }),
  ).toBeVisible();
  await expect(page.getByText("Setup required")).toHaveCount(2);
  await expect(
    page.getByRole("link", { name: "CRM & follow-ups" }),
  ).toHaveCount(0);
  const response = await page.request.get("/api/crm/leads/");
  expect(response.status()).toBe(403);
});

test("representative college, course, blog, and PG pages render detailed HTML and FAQs", async ({
  browser,
  request,
}) => {
  const pages = await (await request.get("/api/public/pages/")).json();
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  for (const kind of ["college", "course", "blog", "pg"]) {
    const item = pages.find((item: { kind: string }) => item.kind === kind);
    expect(item).toBeTruthy();
    const response = await page.goto(item.path);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      item.heading,
    );
    const content = kind === "college"
      ? page.locator("#college-overview")
      : kind === "blog"
        ? page.locator("main article").first()
        : page.locator(".article-body").first();
    expect((await content.innerText()).length).toBeGreaterThan(100);
    expect(
      await page.locator(".faq-list details").count(),
    ).toBeGreaterThanOrEqual(2);
  }
  const redirect = await request.get("/index.html", { maxRedirects: 0 });
  expect(redirect.status()).toBe(308);
  await context.close();
});
