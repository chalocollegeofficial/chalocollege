import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";

for (const width of [320, 768, 1024, 1440]) {
  test(`guidance popup stays usable and keyboard accessible at ${width}px`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/blog");
    const trigger =
      width < 900
        ? page.getByRole("button", { name: "Get guidance", exact: true }).last()
        : page
            .locator(".site-header")
            .getByRole("button", { name: "Get guidance" });
    await trigger.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAccessibleName(
      "A clearer path to your next chapter.",
    );
    await expect(
      dialog.getByRole("button", { name: "Close guidance form" }),
    ).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(dialog.getByLabel("Full name")).toBeFocused();
    await expect(dialog.getByLabel("Full name")).toBeVisible();
    await expect(
      dialog.getByRole("button", { name: "Request a callback" }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const bounds = await dialog.boundingBox();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.width).toBeLessThanOrEqual(width);
    expect(bounds!.height).toBeLessThanOrEqual(900);
    mkdirSync(".local/screenshots", { recursive: true });
    await page.screenshot({
      path: `.local/screenshots/lead-popup-${width}.png`,
    });
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
    expect(errors).toEqual([]);
  });
}

test("popup enquiry needs consent, recovers from an error and reaches the CRM once", async ({
  page,
}) => {
  await page.goto("/blog");
  await page
    .locator(".site-header")
    .getByRole("button", { name: "Get guidance" })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Full name").fill("Popup E2E Student");
  await dialog.getByLabel("Phone number").fill("9000000091");
  await dialog.getByLabel("Course or college").fill("BTech college comparison");
  const submissions: Array<{ submission_id: string }> = [];
  await page.route("**/api/public/leads/", async (route) => {
    submissions.push(route.request().postDataJSON());
    if (submissions.length === 1) {
      await route.fulfill({
        status: 503,
        json: { detail: "Please retry your enquiry." },
      });
    } else {
      await route.continue();
    }
  });
  await dialog.getByRole("button", { name: "Request a callback" }).click();
  expect(submissions).toHaveLength(0);
  await dialog.getByLabel("I agree to be contacted").check();
  await dialog.getByRole("button", { name: "Request a callback" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Please retry");
  await dialog.getByRole("button", { name: "Request a callback" }).click();
  await expect(
    dialog.getByRole("heading", { name: "Your next step is in motion." }),
  ).toBeVisible();
  expect(submissions).toHaveLength(2);
  expect(submissions[0].submission_id).toBe(submissions[1].submission_id);
  const csrf = await (await page.request.get("/api/auth/csrf/")).json();
  const login = await page.request.post("/api/auth/login/", {
    data: { username: "e2e-admin", password: "E2E-isolated-db-Only-2026!" },
    headers: { "X-CSRFToken": csrf.csrfToken, Origin: "http://127.0.0.1:3011" },
  });
  expect(login.ok()).toBe(true);
  const leads = await (
    await page.request.get("/api/crm/leads/?q=Popup%20E2E%20Student")
  ).json();
  expect(leads.count).toBe(1);
  expect(leads.results[0]).toMatchObject({
    source: "website",
    source_page: "/blog",
    consent: true,
    interest: "BTech college comparison",
  });
});

test("reading prompt does not cover content with a modal and stays dismissed across pages", async ({
  page,
}) => {
  await page.clock.install();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/blog");
  await page.waitForLoadState("networkidle");
  const prompt = page.getByRole("complementary", {
    name: "College counselling",
  });
  await expect(prompt).toHaveCount(0);
  await page.clock.fastForward(21000);
  await page.mouse.wheel(0, 8000);
  await page.clock.runFor(1000);
  await expect(prompt).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await prompt
    .getByRole("button", { name: "Dismiss counselling prompt" })
    .click();
  await page.goto("/colleges");
  await page.waitForLoadState("networkidle");
  await page.clock.fastForward(21000);
  await page.mouse.wheel(0, 8000);
  await page.clock.runFor(1000);
  await expect(prompt).toHaveCount(0);
});
