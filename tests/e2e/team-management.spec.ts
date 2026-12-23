import { test, expect, type Page } from "@playwright/test";

const initialPassword = "Initial-browser-account-secret-2026!";
const updatedPassword = "Updated-browser-account-secret-2026!";

async function login(page: Page, role: string) {
  await page.goto("/login");
  await page.getByLabel("Email address", { exact: true }).fill(`e2e-${role}@example.test`);
  await page.getByLabel("Password", { exact: true }).fill("E2E-isolated-db-Only-2026!");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto("/dashboard/admin");
  await expect(page.getByRole("heading", { name: "Team & permissions" })).toBeVisible();
}

test("admin uses email login, cannot control developers, and can reset and delete a staff account", async ({ page, browser }) => {
  await login(page, "admin");
  const developer = page.getByRole("row").filter({ has: page.getByRole("cell", { name: "e2e-developer@example.test", exact: true }) });
  await expect(developer.getByRole("button")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Save Developer permissions", exact: true })).toBeDisabled();
  const email = `managed-staff-${Date.now()}@example.test`;
  await page.getByRole("button", { name: "Add team member" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("option", { name: "Developer", exact: true })).toHaveCount(0);
  await dialog.getByLabel("First name").fill("Managed staff");
  await dialog.getByLabel("Login email", { exact: true }).fill(email);
  const roles = await (await page.request.get("/api/team/roles/")).json();
  const staff = roles.roles.find((role: { slug: string }) => role.slug === "staff");
  await dialog.getByLabel("Role", { exact: true }).selectOption(String(staff.id));
  await dialog.getByLabel("Initial password").fill(initialPassword);
  await dialog.getByRole("button", { name: "Save team account", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  const row = page.getByRole("row").filter({ has: page.getByRole("cell", { name: email, exact: true }) });
  await row.getByRole("button", { name: "Reset password", exact: true }).click();
  await dialog.getByLabel("New password", { exact: true }).fill(updatedPassword);
  await dialog.getByLabel("Confirm new password", { exact: true }).fill("Does-not-match-2026!");
  await dialog.getByRole("button", { name: "Update password", exact: true }).click();
  await expect(dialog.getByRole("alert")).toHaveText("The passwords do not match.");
  await dialog.getByLabel("Confirm new password", { exact: true }).fill(updatedPassword);
  await dialog.getByRole("button", { name: "Update password", exact: true }).click();
  await expect(dialog).toHaveCount(0);

  const session = await browser.newContext();
  const staffPage = await session.newPage();
  await staffPage.goto("/login");
  await staffPage.getByLabel("Email address", { exact: true }).fill(email.toUpperCase());
  await staffPage.getByLabel("Password", { exact: true }).fill(updatedPassword);
  await staffPage.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(staffPage).toHaveURL(/\/dashboard$/);
  await expect(staffPage.getByRole("link", { name: "Team & permissions" })).toHaveCount(0);

  await row.getByRole("button", { name: "Delete", exact: true }).click();
  await dialog.getByRole("textbox").fill("wrong@example.test");
  await dialog.getByRole("button", { name: "Permanently delete account" }).click();
  await expect(dialog.getByRole("alert")).toContainText("exactly");
  await dialog.getByRole("textbox").fill(email);
  await dialog.getByRole("button", { name: "Permanently delete account" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(row).toHaveCount(0);
  expect((await staffPage.request.get("/api/auth/me/")).status()).toBe(403);
  await session.close();
});

test("developer can manage admin accounts and team controls fit phone and desktop screens", async ({ page }) => {
  await login(page, "developer");
  const admin = page.getByRole("row").filter({ has: page.getByRole("cell", { name: "e2e-admin@example.test", exact: true }) });
  await expect(admin.getByRole("button", { name: "Reset password", exact: true })).toBeVisible();
  await expect(admin.getByRole("button", { name: "Delete", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Save Developer permissions", exact: true })).toBeEnabled();
  const self = page.getByRole("row").filter({ has: page.getByRole("cell", { name: "e2e-developer@example.test", exact: true }) });
  await expect(self.getByRole("button", { name: "Delete", exact: true })).toHaveCount(0);
  await admin.getByRole("button", { name: "Manage", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Login email", { exact: true })).toHaveValue("e2e-admin@example.test");
  await expect(dialog.getByRole("option", { name: "Developer", exact: true })).toHaveCount(1);
  for (const width of [320, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(dialog.getByRole("button", { name: "Save team account", exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  }
  await dialog.getByRole("button", { name: "Close dialog" }).click();
  await self.getByRole("button", { name: "Manage", exact: true }).click();
  await expect(dialog.getByLabel("Role", { exact: true })).toBeDisabled();
  await expect(dialog.getByLabel("Account active", { exact: true })).toBeDisabled();
});
