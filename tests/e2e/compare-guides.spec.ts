import { expect, test } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] } });

test("from the menu to a comparison, with its sources and its own address in search results", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Compare", exact: true })
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Which link tool fits you?");
  await page
    .getByRole("region", { name: "Comparisons" })
    .getByRole("link", { name: /^Bitly/ })
    .click();

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Vialb or Bitly?");
  await expect(page.getByRole("heading", { name: "Pick Bitly if" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "What Bitly does better" })).toBeVisible();
  const table = page.getByRole("region", { name: "Vialb compared with Bitly" });
  await expect(table.getByRole("row", { name: /^New links/ })).toContainText("5 a month");
  await expect(page.getByText(/Read on \d+ \w+ 20\d\d on their own pages/)).toBeVisible();
  const html = await (await page.request.get("/compare/bitly")).text();
  const canonical = [...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map((match) => match[1]);
  expect(canonical).toEqual([expect.stringMatching(/\/compare\/bitly$/)]);

  await page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Compare" }).click();
  await expect(page).toHaveURL(/\/compare$/);
  expect((await page.goto("/compare/somebody"))?.status()).toBe(404);
});

test("a guide starts with the steps and leads on", async ({ page }) => {
  await page.goto("/guides");
  await page
    .getByRole("link", { name: /How to make a QR code for a menu/ })
    .first()
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Make a QR code for your menu");
  await expect(
    page.getByRole("region", { name: "Step by step" }).getByRole("listitem").first(),
  ).toContainText("Put the menu on a page people can read");
  await page
    .getByRole("region", { name: "More guides" })
    .getByRole("link", { name: /Instagram/ })
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Put a link in your Instagram bio");
});

test("no public page is wider than a tablet or a phone", async ({ page }) => {
  for (const width of [768, 360]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of [
      "/",
      "/compare",
      "/compare/linktree",
      "/guides",
      "/guides/qr-code-menu",
      "/link-in-bio",
    ]) {
      await page.goto(path);
      const extra = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(extra, `${path} at ${width}`).toBeLessThanOrEqual(0);
    }
  }
});
