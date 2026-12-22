import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";

for (const width of [320, 768, 1024, 1440, 1920]) {
  test(`discovery homepage uses compact branding, Poppins and working CTAs at ${width}px`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    expect(
      await page
        .locator("body")
        .evaluate((element) => getComputedStyle(element).fontFamily),
    ).toMatch(/poppins/i);
    const brand = await page.locator(".site-header .brand").boundingBox();
    expect(brand!.width).toBeLessThan(240);
    if (width === 1920)
      expect(
        (await page.locator(".site-header .container").boundingBox())!.width,
      ).toBeGreaterThan(1800);
    expect(
      (await page.locator(".site-header").boundingBox())!.height,
    ).toBeLessThanOrEqual(80);
    await expect(
      page.getByRole("complementary", { name: "Entrance exam updates" }),
    ).toBeVisible();
    const whatsapp = page.getByRole("link", {
      name: "Chat with Aao College on WhatsApp",
    });
    await expect(whatsapp).toHaveAttribute(
      "href",
      /^https:\/\/wa.me\/917065657041\?/,
    );
    await expect(whatsapp).toHaveAttribute("target", "_blank");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
    mkdirSync(".local/screenshots", { recursive: true });
    await page.screenshot({
      path: `.local/screenshots/discovery-home-${width}.png`,
    });
    await page
      .getByRole("heading", { name: "Find your field.", exact: true })
      .scrollIntoViewIfNeeded();
    await page.screenshot({
      path: `.local/screenshots/discovery-streams-${width}.png`,
    });
    await expect(
      page.getByRole("heading", {
        name: "Support for your next chapter.",
        exact: true,
      }),
    ).toHaveCount(1);
    await expect(
      page.getByRole("link", {
        name: "PM-USP Central Sector Scholarship",
        exact: true,
      }),
    ).toHaveCount(1);
    if (width >= 900) {
      await page
        .getByRole("navigation", { name: "Main navigation", exact: true })
        .getByText("Exams", { exact: true })
        .click();
      await expect(
        page.getByRole("link", { name: "All entrance exams", exact: true }),
      ).toBeVisible();
    }
    expect(errors).toEqual([]);
  });
}

test("exam guides include source dates and separate information cards without JavaScript", async ({
  browser,
  request,
}) => {
  const catalog = await (await request.get("/api/public/discovery/")).json();
  const exam = catalog.exams.find(
    (item: { family: string; year: number | null }) =>
      item.family === "jee-advanced" && item.year,
  );
  expect(exam).toBeTruthy();
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(exam.path);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    exam.heading,
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "https://aaocollege.com" + exam.path,
  );
  await expect(
    page.getByRole("link", { name: "Official exam website", exact: true }),
  ).toHaveAttribute("href", "https://jeeadv.ac.in/");
  await page.locator('label[for="exam-view-dates"]').click();
  await expect(page.locator('[data-exam-panel="dates"]')).toBeVisible();
  await expect(
    page.getByText("Examination date", { exact: true }),
  ).toBeVisible();
  await page.locator('label[for="exam-view-faqs"]').click();
  await expect(
    page.locator('[data-exam-panel="faqs"] .faq-list details'),
  ).toHaveCount(4);
  const sitemap = await (await request.get("/sitemap-exams-1.xml")).text();
  expect(sitemap).toContain(exam.path);
  await page.goto("/entrance-exams/neet-ug");
  await page.locator('label[for="exam-view-dates"]').click();
  await expect(
    page.getByText("No examination or application dates have been verified", {
      exact: false,
    }),
  ).toBeVisible();
  await context.close();
});

test("stream and scholarship cards lead to readable detail pages", async ({
  page,
  request,
}) => {
  const catalog = await (await request.get("/api/public/discovery/")).json();
  expect(catalog.streams.length).toBeGreaterThan(0);
  for (const path of [
    "/entrance-exams",
    "/entrance-exam-updates",
    "/course-streams",
    "/scholarships",
    catalog.streams[0].path,
    catalog.scholarships[0].path,
  ]) {
    expect((await page.goto(path))!.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
  }
  await expect(
    page.getByRole("link", {
      name: "Official scholarship portal",
      exact: true,
    }),
  ).toHaveAttribute("href", "https://scholarships.gov.in/");
});
