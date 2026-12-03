import { expect, test } from "@playwright/test";
import { uniqueCode } from "./helpers";

test("a name picked on the front page survives sign-up, and the overview shows what to do next", async ({
  browser,
}) => {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  const handle = uniqueCode("me").replaceAll("-", "_");
  await page.goto("/");
  await page.getByLabel("Pick your address").fill(`@${handle}`);
  await page.getByRole("button", { name: "Create my page" }).click();
  await page.waitForURL("**/sign-up?next=**");

  await page.getByLabel("Name").fill("Nour Example");
  await page.getByLabel("Email").fill(`${handle}@example.com`);
  await page.getByLabel("Password", { exact: true }).fill("correct-horse-battery");
  await page.getByLabel("Confirm password").fill("correct-horse-battery");
  // Only a few sign-ups per ten seconds are allowed, and other tests sign people up too.
  await expect(async () => {
    await page.getByRole("button", { name: "Create account" }).click({ timeout: 1000 });
    await page.waitForURL(`**/dashboard/bio?handle=${handle}`, { timeout: 8000 });
  }).toPass({ timeout: 50_000, intervals: [11_000] });

  await expect(page.getByLabel("Handle")).toHaveValue(handle);
  await expect(page.getByTestId("handle-status")).toHaveText("Available");
  await page.getByTestId("bio-create").click();
  await expect(page.getByText(/Page created/)).toBeVisible();

  await page.goto("/dashboard");
  const steps = page.getByTestId("first-steps");
  await expect(steps).toContainText(`@${handle} is still a draft`);
  await page.getByLabel("Paste a long URL").fill("https://example.com/first");
  await page.getByRole("button", { name: "Shorten" }).click();
  // The new link stays on screen although the page behind it is refreshed.
  await expect(page.getByTestId("quick-short-url")).toBeVisible();
  await expect(steps.getByRole("heading", { name: "Shorten a link (done)" })).toBeVisible();
  await expect(page.getByTestId("quick-short-url")).toBeVisible();
  await context.close();
});
