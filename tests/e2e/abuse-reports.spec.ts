import { expect, test, type Browser } from "@playwright/test";
import { withDb } from "./db";
import { uniqueCode } from "./helpers";

const PERSON = { id: "e2e-reported", name: "Your Name", email: "your-name-reported@example.com" };
const HANDLE = "reportedpage";

/** Someone who is not signed in. */
async function visitor(browser: Browser) {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  return { page: await context.newPage(), close: () => context.close() };
}

test.describe("reporting a link or a page", () => {
  let code = "";

  test.beforeEach(async () => {
    code = uniqueCode("reported");
    await withDb(async (sql) => {
      await sql`delete from abuse_reports`;
      await sql`delete from admin_actions`;
      await sql`delete from links where user_id = ${PERSON.id}`;
      await sql`delete from "user" where id = ${PERSON.id}`;
      await sql`insert into "user" (id, name, email, email_verified) values (${PERSON.id}, ${PERSON.name}, ${PERSON.email}, true)`;
      await sql`insert into bio_profiles (user_id, handle, display_name, is_published, show_badge) values (${PERSON.id}, ${HANDLE}, 'Your Name', true, false)`;
      await sql`insert into links (id, code, destination_url, user_id, preview_interstitial) values (gen_random_uuid(), ${code}, 'https://example.com/reported', ${PERSON.id}, true)`;
    });
  });

  test("a visitor reports a bio page from its footer, and an admin bans the owner", async ({
    page,
    browser,
  }) => {
    const v = await visitor(browser);
    await v.page.goto(`/@${HANDLE}`);
    await v.page.getByRole("link", { name: "Report this page" }).click();
    await expect(v.page).toHaveURL(`/report?about=%40${HANDLE}`);
    await expect(v.page.getByLabel("Link or page")).toHaveValue(new RegExp(`/@${HANDLE}$`));
    await v.page.getByText("Pretends to be someone else", { exact: true }).click();
    await v.page.getByLabel(/What did you see/).fill("This is not them");
    await v.page.getByRole("button", { name: "Send report" }).click();
    await expect(v.page.getByRole("status").filter({ hasText: "Thank you" })).toBeVisible();

    await page.goto("/admin");
    await page
      .getByRole("link", { name: /^Reports/ })
      .first()
      .click();
    await expect(page).toHaveURL(/\/admin\/reports$/);
    await expect(page.getByRole("link", { name: "Reports 1 waiting" }).first()).toBeVisible();
    const item = page
      .getByTestId("report-cases")
      .getByRole("listitem")
      .filter({ hasText: `/@${HANDLE}` })
      .first();
    await expect(item).toContainText("This is not them");
    await expect(item).toContainText("Pretends to be someone else");
    await item.getByRole("button", { name: "Ban owner" }).click();
    const dialog = page.getByRole("alertdialog");
    await dialog.getByLabel(/Reason/).fill("Impersonation");
    await dialog.getByRole("button", { name: "Ban user" }).click();
    await expect(page.getByTestId("no-reports")).toBeVisible();

    expect((await v.page.request.get(`/@${HANDLE}`)).status()).toBe(404);
    await v.close();
  });

  test("a visitor reports a link from its preview page, and an admin deletes it", async ({
    page,
    browser,
  }) => {
    const v = await visitor(browser);
    await v.page.goto(`/${code}`);
    await v.page.getByTestId("interstitial-report").click();
    await expect(v.page.getByLabel("Link or page")).toHaveValue(new RegExp(`/${code}$`));
    await v.page.getByText("Scam or phishing", { exact: true }).click();
    await v.page.getByRole("button", { name: "Send report" }).click();
    await expect(v.page.getByRole("status").filter({ hasText: "Thank you" })).toBeVisible();
    // Nothing goes offline by itself.
    expect((await v.page.request.get(`/${code}`)).status()).toBe(200);

    await page.goto("/admin/reports");
    await expect(page.getByText("https://example.com/reported")).toBeVisible();
    await page.getByRole("button", { name: "Delete link" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete link" }).click();
    await expect(page.getByTestId("no-reports")).toBeVisible();
    expect((await v.page.request.get(`/${code}`)).status()).toBe(404);

    await page.goto("/admin/log");
    await expect(page.getByTestId("admin-log")).toContainText(code);
    await v.close();
  });

  test("an address that leads nowhere is not taken, and one that is fine can be dismissed", async ({
    page,
  }) => {
    await page.goto("/report");
    await page.getByLabel("Link or page").fill("https://example.com/somewhere");
    await page.getByText("Spam", { exact: true }).click();
    await page.getByRole("button", { name: "Send report" }).click();
    await expect(page.getByText(/We can't find a link or a page/)).toBeVisible();
    await page.getByLabel("Link or page").fill(code);
    await page.getByRole("button", { name: "Send report" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Thank you" })).toBeVisible();

    await page.goto("/admin/reports");
    await page.getByRole("button", { name: "Nothing wrong" }).click();
    await expect(page.getByTestId("no-reports")).toBeVisible();
    await page.goto("/admin/log");
    await expect(page.getByTestId("admin-log")).toContainText(`dismissed the reports about /${code}`);
    const [row] = await withDb((sql) => sql`select outcome, closed_by from abuse_reports`);
    expect(row).toMatchObject({ outcome: "dismissed", closed_by: expect.any(String) });
  });

  test("only administrators see the queue", async ({ browser }) => {
    const v = await visitor(browser);
    await v.page.goto("/admin/reports");
    await expect(v.page).not.toHaveURL(/\/admin/);
    await v.close();
  });
});
