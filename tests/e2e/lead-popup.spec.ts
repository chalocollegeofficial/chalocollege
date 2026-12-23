import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";

for (const width of [320, 768, 1024, 1440]) {
  test(`guidance popup stays usable and keyboard accessible at ${width}px`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/admission-guides");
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
  await page.clock.install();
  await page.goto("/admission-guides");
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
  await dialog.getByRole("button", { name: "Close guidance form" }).click();
  await page.clock.fastForward(10 * 60_000);
  await expect(dialog).toHaveCount(0);
  expect(submissions).toHaveLength(2);
  expect(submissions[0].submission_id).toBe(submissions[1].submission_id);
  const csrf = await (await page.request.get("/api/auth/csrf/")).json();
  const login = await page.request.post("/api/auth/login/", {
    data: { email: "e2e-admin@example.test", password: "E2E-isolated-db-Only-2026!" },
    headers: { "X-CSRFToken": csrf.csrfToken, Origin: "http://127.0.0.1:3011" },
  });
  expect(login.ok()).toBe(true);
  const leads = await (
    await page.request.get("/api/crm/leads/?q=Popup%20E2E%20Student")
  ).json();
  expect(leads.count).toBe(1);
  expect(leads.results[0]).toMatchObject({
    source: "website",
    source_page: "/admission-guides",
    consent: true,
    interest: "BTech college comparison",
  });
});

for (const width of [320, 1440]) {
  test(`automatic popup repeats every five minutes across pages at ${width}px`, async ({ page }) => {
    const now = new Date("2026-12-21T10:00:00Z");
    await page.clock.install({ time: now });
    await page.clock.pauseAt(new Date(now.getTime() + 1000));
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/admission-guides");
    await page.waitForLoadState("networkidle");
    const dialog = page.getByRole("dialog");
    await page.clock.runFor(19_999);
    await expect(dialog).toHaveCount(0);
    // Timer ticks can be fractional while Date.now() deadlines are whole milliseconds.
    // Verify the first millisecond after the deadline, still checking no early popup.
    await page.clock.runFor(2);
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Close guidance form" }).click();
    await expect(dialog).toHaveCount(0);
    await expect.poll(() => page.evaluate(() =>
      Number(sessionStorage.getItem("aaocollege:lead-next-prompt-at")) - Date.now(),
    )).toBe(300_000);
    await page.clock.runFor(120_000);
    await page.goto("/colleges");
    await page.waitForLoadState("networkidle");
    await page.clock.runFor(179_999);
    await expect(dialog).toHaveCount(0);
    await page.clock.runFor(2);
    await expect(dialog).toBeVisible();
    await dialog.getByLabel("Full name").fill("Unfinished enquiry");
    await page.clock.fastForward(5 * 60_000);
    await expect(dialog).toHaveCount(1);
    await expect(dialog.getByLabel("Full name")).toHaveValue("Unfinished enquiry");
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect.poll(() => page.evaluate(() =>
      Number(sessionStorage.getItem("aaocollege:lead-next-prompt-at")) - Date.now(),
    )).toBe(300_000);
    await page.clock.runFor(299_999);
    await expect(dialog).toHaveCount(0);
    await page.clock.runFor(2);
    await expect(dialog).toBeVisible();
  });
}

test("automatic popup waits while another form is being filled", async ({ page }) => {
  await page.clock.install();
  await page.goto("/contact-us");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Full name").fill("Still typing");
  await page.clock.fastForward(21_000);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("heading", { level: 1 }).click();
  await page.clock.runFor(10_000);
  await expect(page.getByRole("dialog")).toBeVisible();
});
