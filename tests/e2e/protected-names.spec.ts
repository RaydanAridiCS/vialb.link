import { expect, test, type Page } from "@playwright/test";
import { withDb } from "./db";

const PROTECTED = "This name is protected, so nobody can pose as its owner. Please choose another";
const REFUSED = "This name is not allowed here, please choose another";

async function allowNames(page: Page, names: string) {
  await page.goto("/admin");
  await page.getByTestId("names-section").getByLabel("Allow anyway").fill(names);
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Instance settings saved")).toBeVisible();
}

test.describe("names people can take", () => {
  test.afterEach(() =>
    withDb(async (sql) => {
      await sql`update instance_settings set blocked_names = null, allowed_names = null`;
    }),
  );

  test("a short link cannot use a bank's or an offensive name", async ({ page }) => {
    await page.goto("/dashboard/links/new");
    await page.getByLabel("Long URL").fill("https://example.com/names");
    const code = page.getByLabel("Custom code (optional)");
    await code.fill("paypal-login");
    await page.getByTestId("link-submit").click();
    await expect(page.getByText(PROTECTED).first()).toBeVisible();
    await code.fill("free-nudes");
    await page.getByTestId("link-submit").click();
    await expect(page.getByText(REFUSED).first()).toBeVisible();
    await expect(page).toHaveURL(/\/links\/new$/);
  });

  test("a brand's page address is refused until an admin releases it", async ({ page }) => {
    await withDb((sql) => sql`delete from links where kind = 'bio_button'`);
    await withDb((sql) => sql`delete from bio_profiles`);
    await page.goto("/dashboard/bio");
    await page.getByLabel("Handle").fill("nike");
    await page.getByLabel("Handle").blur();
    await expect(page.getByTestId("handle-status")).toHaveText(PROTECTED);

    await allowNames(page, "Nike");
    // Settings are kept in memory for a few seconds.
    await expect(async () => {
      await page.goto("/dashboard/bio");
      await page.getByLabel("Handle").fill("nike");
      await page.getByLabel("Handle").blur();
      await expect(page.getByTestId("handle-status")).toHaveText("Available", { timeout: 2000 });
    }).toPass({ timeout: 20_000 });
  });
});
