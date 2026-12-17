import { expect, test, type Page } from "@playwright/test";

/** Pieces that are drawn from the motion number and are not in their final place. A phone leaves some out altogether. */
const unfinished = (page: Page) =>
  page.evaluate(
    () =>
      [...document.querySelectorAll<HTMLElement>('[style*="var(--p,"]')].filter(
        (piece) => piece.checkVisibility() && Number(getComputedStyle(piece).getPropertyValue("--p")) < 0.999,
      ).length,
  );

async function readToTheEnd(page: Page) {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < height + 2000; y += 300) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
    await page.waitForTimeout(50);
  }
}

test.describe("motion on the front page", () => {
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    test(`nothing is left half drawn after reading the page at ${viewport.width} px`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.setViewportSize(viewport);
      await page.goto("/");
      await readToTheEnd(page);
      await expect.poll(() => unfinished(page), { timeout: 8000 }).toBe(0);
      expect(errors).toEqual([]);
    });
  }

  test("people who asked for less motion get everything in place at once", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect.poll(() => unfinished(page)).toBe(0);
    await expect(page.locator("[data-scene]")).toHaveCount(0);
  });

  test("everything is in place without JavaScript", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.getByText("shop.example.com/collections/spring?ref=ig")).toBeVisible();
    await expect(page.locator("[data-scene]")).toHaveCount(0);
    await context.close();
  });
});
