import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { uniqueCode, openOption } from "./helpers";

const picture = () =>
  sharp({ create: { width: 400, height: 200, channels: 3, background: "#0f7a55" } })
    .png()
    .toBuffer();

test.describe("the owner's own preview page", () => {
  test("is written while creating a link, shown live, and reaches visitors with a working picture", async ({
    page,
    browser,
  }) => {
    const code = uniqueCode("own");
    await page.goto("/dashboard/links/new");
    await page.getByLabel("Long URL").fill("https://shop.example.com/sale");
    await page.getByLabel(/custom code|short code/i).fill(code);
    const card = page.getByTestId("create-preview-page");
    await openOption(page, "Preview page");
    await card.getByRole("switch").click();
    await card.getByLabel("Heading (optional)").fill("Our spring sale");
    await card.getByLabel("Message (optional)").fill("Everything <b>half price</b>.");
    await card.getByLabel("Button text (optional)").fill("See the sale");
    await card
      .locator('input[type="file"]')
      .setInputFiles({ name: "sale.png", mimeType: "image/png", buffer: await picture() });
    await expect(card.getByRole("button", { name: "Replace" })).toBeVisible();

    const live = card.frameLocator('iframe[title="Preview of the page visitors see"]');
    await expect(live.getByRole("heading", { name: "Our spring sale", includeHidden: true })).toBeVisible();
    await expect(live.getByTestId("interstitial-goes")).toHaveText("goes to shop.example.com");

    await page.getByRole("button", { name: "Create link" }).click();
    await expect(page).toHaveURL(/\/dashboard\/links\/[0-9a-f-]{36}$/);

    const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const visitor = await context.newPage();
    await visitor.goto(`/${code}`);
    await expect(visitor.getByRole("heading", { level: 1 })).toHaveText("You are about to leave");
    const own = visitor.getByTestId("interstitial-own");
    await expect(own).toContainText("From the person who shared this link");
    await expect(own).toContainText("Everything <b>half price</b>."); // text, never markup
    await expect(visitor.getByTestId("interstitial-continue")).toHaveText("See the sale");
    await expect(visitor.getByTestId("interstitial-goes")).toHaveText("goes to shop.example.com");
    await expect
      .poll(() => own.locator("img").evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBe(400);
    await context.close();
  });

  test("comes after the password, with the warning, and is edited on the link's page", async ({
    page,
    browser,
  }) => {
    const code = uniqueCode("lock");
    await page.goto("/dashboard/links/new");
    await page.getByLabel("Long URL").fill("https://example.com/private");
    await page.getByLabel(/custom code|short code/i).fill(code);
    await openOption(page, "Limits and protection");
    await page.getByLabel("Password (optional)").fill("open sesame");
    await page.getByRole("button", { name: "Create link" }).click();
    await expect(page).toHaveURL(/\/dashboard\/links\/[0-9a-f-]{36}$/);

    await page.goto(`${page.url()}/edit`);
    const card = page.getByTestId("preview-page-card");
    await card.getByRole("switch").click();
    await card.getByLabel("Warning").click();
    await page.getByRole("option", { name: "For people aged 18 or over" }).click();
    await expect(card.getByLabel("Button text (optional)")).toBeDisabled();
    await card.getByRole("button", { name: "Save preview page" }).click();
    await expect(page.getByText("Preview page saved")).toBeVisible();

    const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const visitor = await context.newPage();
    await visitor.goto(`/${code}`);
    await expect(visitor).toHaveURL(new RegExp(`/p/${code}`));
    await expect(visitor.getByText("example.com")).toHaveCount(0); // nothing is revealed before the password
    await visitor.getByLabel("Password").fill("open sesame");
    await visitor.getByRole("button", { name: "Continue" }).click();
    await expect(visitor.getByRole("heading", { name: "You are about to leave" })).toBeFocused();
    await expect(visitor.getByText("only for people aged 18 or over")).toBeVisible();
    const go = visitor.getByTestId("interstitial-continue");
    await expect(go).toHaveText("I am 18 or older, continue");
    await expect(go).toHaveAttribute("href", "https://example.com/private");
    await context.close();
  });
});
