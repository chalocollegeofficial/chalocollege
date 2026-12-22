import { expect, test } from "@playwright/test";
import {
  examUpdateLabel,
  examUpdates,
  getActiveExamUpdates,
} from "../../apps/web/src/lib/exam-updates";

test("notices expire in India time and new badges use the publication date", () => {
  const checked = new Date("2026-12-20T12:00:00+05:30");
  expect(getActiveExamUpdates(checked)).toHaveLength(4);
  expect(examUpdateLabel(examUpdates[0], checked)).toBe("New");
  expect(examUpdateLabel(examUpdates[2], checked)).toBe("Upcoming");
  expect(
    examUpdateLabel(examUpdates[0], new Date("2026-12-28T00:00:00+05:30")),
  ).toBe("Notice");
  expect(
    getActiveExamUpdates(new Date("2026-12-31T00:00:00+05:30")).map(
      (n) => n.id,
    ),
  ).not.toContain("jee-main-2027-city-slip");
  expect(getActiveExamUpdates(new Date("2027-03-01T00:00:00+05:30"))).toEqual(
    [],
  );
});

test("the exam strip pauses and opens official notices without JavaScript", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  const feed = await (
    await page.request.get(new URL("/api/public/exam-updates/", page.url()).href)
  ).json();
  expect(feed.items.length).toBeGreaterThan(0);
  const strip = page.getByRole("complementary", {
    name: "Entrance exam updates",
  });
  await expect(strip).toBeVisible();
  await page.locator(".exam-ticker-viewport").hover();
  await expect(page.locator(".exam-ticker-track")).toHaveCSS(
    "animation-play-state",
    "paused",
  );
  const disclosure = page.locator(".exam-updates-details summary");
  await disclosure.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByText("Exams on your radar", { exact: true }),
  ).toBeVisible();
  await expect(page.locator(".exam-updates-panel li")).toHaveCount(
    feed.items.length,
  );
  for (const notice of feed.items) {
    const officialLink = page.locator(".exam-updates-panel a").filter({ hasText: notice.headline });
    await expect(officialLink).toHaveAttribute("href", notice.href);
    await expect(officialLink).toHaveAttribute("target", "_blank");
  }
  for (const link of await page.locator(".exam-updates-panel a").all()) {
    const href = await link.getAttribute("href");
    if (href?.startsWith("/")) {
      expect(href).toMatch(/^\/(entrance-exams\/[^?#]+|entrance-exam-updates)$/);
    } else {
      expect(href).toMatch(/^https:\/\//);
      await expect(link).toHaveAttribute("target", "_blank");
    }
  }
  await expect(
    page.locator('.exam-ticker-items[aria-hidden="true"] a').first(),
  ).toHaveAttribute("tabindex", "-1");
  await context.close();
});

test("an open visible page refreshes exam data automatically", async ({ page }) => {
  await page.clock.install();
  await page.goto("/", { waitUntil: "networkidle" });
  await page.clock.runFor(1000);
  let refreshes = 0;
  page.on("request", request => {
    if (request.headers()["rsc"] === "1" && new URL(request.url()).pathname === "/") refreshes++;
  });
  await page.clock.fastForward(300001);
  await expect.poll(() => refreshes).toBeGreaterThan(0);
});

test("the strip fits mobile screens and respects reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [320, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/");
    await expect(page.locator(".exam-ticker-track")).toHaveCSS(
      "animation-name",
      "none",
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
    await page.locator(".exam-updates-details summary").click();
    const panel = await page.locator(".exam-updates-panel").boundingBox();
    expect(panel!.x).toBeGreaterThanOrEqual(0);
    expect(panel!.x + panel!.width).toBeLessThanOrEqual(width + 1);
  }
});
