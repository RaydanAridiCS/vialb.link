import { expect, test } from "@playwright/test";

test("a signed-out visitor is sent to sign in with the way back, and other sites are refused", async ({
  browser,
}) => {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  await page.goto("/dashboard/links?q=summer");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fdashboard%2Flinks%3Fq%3Dsummer$/);
  await expect(page.getByRole("link", { name: /create (one|an account)|sign up/i }).last()).toHaveAttribute(
    "href",
    "/sign-up?next=%2Fdashboard%2Flinks%3Fq%3Dsummer",
  );
  await page.goto("/sign-in?next=https%3A%2F%2Fevil.example");
  await expect(page.getByRole("link", { name: /create (one|an account)|sign up/i }).last()).toHaveAttribute(
    "href",
    "/sign-up",
  );
  await context.close();
});

test("someone already signed in goes straight to the page they asked for", async ({ page }) => {
  await page.goto("/sign-in?next=%2Fdashboard%2Fapi-keys");
  await expect(page).toHaveURL(/\/dashboard\/api-keys$/);
  await page.goto("/sign-in?next=%2F%2Fevil.example");
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("a reset page without a token says what to do instead of showing a dead form", async ({ page }) => {
  await page.goto("/reset-password");
  // This server sends no email, so a new link is not offered either.
  await expect(page.getByText("Ask the administrator of this instance")).toBeVisible();
  await expect(page.getByRole("link", { name: "Send me a new link" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Back to sign in" })).toBeVisible();
  await expect(page.getByLabel("New password")).toHaveCount(0);
});

test("leaving a half-filled link form asks first", async ({ page }) => {
  await page.goto("/dashboard/links/new");
  const nav = page.getByRole("link", { name: "Links", exact: true });
  await nav.click(); // nothing typed yet, nothing to lose
  await expect(page).toHaveURL(/\/dashboard\/links$/);

  await page.goto("/dashboard/links/new");
  await page.getByLabel("Long URL").fill("https://example.com/half");
  await nav.click();
  const dialog = page.getByRole("alertdialog");
  await dialog.getByRole("button", { name: "Keep editing" }).click();
  await expect(page.getByLabel("Long URL")).toHaveValue("https://example.com/half");
  await nav.click();
  await dialog.getByRole("button", { name: "Leave" }).click();
  await expect(page).toHaveURL(/\/dashboard\/links$/);
});
