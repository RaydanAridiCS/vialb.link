import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import jsQR from "jsqr";
import sharp from "sharp";

// The free tools are for people without an account.
test.use({ storageState: { cookies: [], origins: [] } });

async function read(file: string): Promise<string | undefined> {
  const { data, info } = await sharp(readFileSync(file))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data;
}

test("QR code generator: a code with a logo, made and downloaded without sending anything", async ({
  page,
}) => {
  const sent: string[] = [];
  page.on("request", (request) => sent.push(request.url() + (request.postData() ?? "")));
  await page.goto("/qr-code-generator");
  await expect(page.getByRole("button", { name: /Large PNG/ })).toBeDisabled();

  await page.getByText("Wi-Fi", { exact: true }).click();
  await page.getByLabel("Network name", { exact: true }).fill("Cafe Guest");
  await page.getByLabel("Network password").fill("espresso;2026");
  await page.getByText("Dots", { exact: true }).click();
  const logo = await sharp({ create: { width: 600, height: 300, channels: 3, background: "#7a1f3d" } })
    .png()
    .toBuffer();
  await page
    .getByLabel("Logo in the middle")
    .setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: logo });
  await expect(page.getByLabel("Error correction")).toBeDisabled();

  for (const [name, width] of [
    ["PNG", 1024],
    ["Large PNG for print", 2048],
  ] as const) {
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name, exact: true }).click();
    const file = await (await download).path();
    expect((await sharp(file).metadata()).width, name).toBe(width);
    expect(await read(file), name).toBe("WIFI:T:WPA;S:Cafe Guest;P:espresso\\;2026;;");
  }
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "SVG", exact: true }).click();
  const svg = readFileSync(await (await download).path(), "utf8");
  expect(svg).toContain('<image href="data:image/png;base64,');

  expect(sent.filter((request) => /espresso|Cafe/.test(decodeURIComponent(request)))).toEqual([]);
});

test("UTM builder: the finished link waits in the new account's shortener", async ({ page }) => {
  await page.goto("/utm-builder");
  await page.getByLabel("Where the link goes").fill("shop.example/spring");
  await page.getByRole("button", { name: "Instagram bio" }).click();
  await page.getByLabel("Campaign").fill("Spring Sale");
  await page.getByRole("button", { name: "Use lower case and hyphens" }).click();
  const link =
    "https://shop.example/spring?utm_source=instagram&utm_medium=social_bio&utm_campaign=spring-sale";
  await expect(page.getByTestId("utm-result")).toHaveText(link);

  await page.getByRole("link", { name: "Make it short" }).click();
  await expect(page).toHaveURL(/\/sign-up$/);
  expect(await page.evaluate(() => Object.values(localStorage))).toContain(link);
});

test("the tool pages are one click from the home page and lead to each other", async ({ page }) => {
  await page.goto("/");
  const footer = page.getByRole("navigation", { name: "Free tools" });
  await footer.getByRole("link", { name: "Link in bio" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("One link for everything you do");
  await page.getByLabel("Pick your address").fill("new_name");
  await page.getByRole("button", { name: "Create my page" }).click();
  await expect(page).toHaveURL(/\/sign-up\?next=.*new_name/);

  await page.goto("/self-hosted-url-shortener");
  await page
    .locator("main")
    .getByRole("link", { name: /^URL shortener/ })
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Make a long link short");
  await page.getByLabel("Paste a long URL").fill("example.com/menu");
  await expect(page.locator("main").getByText("example.com", { exact: true }).first()).toBeVisible();
});
