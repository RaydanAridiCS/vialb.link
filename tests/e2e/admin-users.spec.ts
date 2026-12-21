import { expect, test } from "@playwright/test";
import { withDb } from "./db";
import { uniqueCode } from "./helpers";

const PERSON = { id: "e2e-admin-target", name: "Your Name", email: "your-name-admin@example.com" };

test.describe("the admin area", () => {
  test.beforeEach(() =>
    withDb(async (sql) => {
      await sql`delete from admin_actions`;
      await sql`delete from links where user_id = ${PERSON.id}`;
      await sql`delete from "user" where id = ${PERSON.id}`;
      await sql`insert into "user" (id, name, email, email_verified) values (${PERSON.id}, ${PERSON.name}, ${PERSON.email}, false)`;
    }),
  );

  test("an admin opens an account, bans it with a reason, and the admin log says so", async ({ page }) => {
    const code = uniqueCode("theirs");
    await withDb(
      (sql) =>
        sql`insert into links (id, code, destination_url, user_id, click_count) values (gen_random_uuid(), ${code}, 'https://example.com/theirs', ${PERSON.id}, 3)`,
    );

    await page.goto(`/admin/users?q=${encodeURIComponent(PERSON.email)}`);
    const row = page.getByRole("row", { name: new RegExp(PERSON.email) });
    await expect(row.getByText("not verified")).toBeVisible();
    await row.getByRole("link", { name: PERSON.name }).click();
    await expect(page).toHaveURL(new RegExp(`/admin/users/${PERSON.id}$`));

    await expect(page.getByRole("heading", { name: PERSON.name, level: 1 })).toBeVisible();
    const account = page.getByTestId("user-account");
    await expect(account.getByText("not verified", { exact: true })).toBeVisible();
    await expect(account.getByText("active", { exact: true })).toBeVisible();
    await expect(page.getByText(code).first()).toBeVisible();
    await expect(page.getByText("No administrator has changed this account.")).toBeVisible();

    await page.getByRole("button", { name: "Ban user" }).click();
    const dialog = page.getByRole("alertdialog");
    await dialog.getByLabel(/Reason/).fill("Phishing links");
    await dialog.getByRole("button", { name: "Ban user" }).click();
    await expect(account.getByText("banned", { exact: true })).toBeVisible();
    await expect(account.getByText("Phishing links")).toBeVisible();
    const history = page.getByTestId("admin-log");
    await expect(history).toContainText("Ada Admin banned Your Name");
    await expect(history).toContainText("Reason: Phishing links");

    await page.getByRole("button", { name: "Unban" }).click();
    await expect(account.getByText("active", { exact: true })).toBeVisible();

    await page.getByRole("link", { name: "Admin log", exact: true }).first().click();
    await expect(page).toHaveURL(/\/admin\/log$/);
    const entries = page.getByTestId("admin-log").getByRole("listitem");
    await expect(entries).toHaveCount(2);
    await expect(entries.first()).toContainText("Ada Admin unbanned Your Name");
    await expect(entries.nth(1)).toContainText("Reason: Phishing links");
  });

  test("the admin plugin's own endpoints are closed, so nobody can sign in as someone else", async ({
    page,
  }) => {
    for (const path of ["impersonate-user", "list-user-sessions", "ban-user", "set-role"]) {
      const response = await page.request.post(`/api/auth/admin/${path}`, {
        data: { userId: PERSON.id, role: "admin" },
      });
      expect(response.status(), path).toBe(404);
    }
    expect((await page.request.get("/api/auth/admin/list-users")).status()).toBe(404);
    // The rest of Better Auth still answers.
    expect((await page.request.get("/api/auth/get-session")).status()).toBe(200);

    const [row] = await withDb((sql) => sql`select banned, role from "user" where id = ${PERSON.id}`);
    expect(row).toMatchObject({ banned: false, role: "user" });
  });

  test("the privacy page says what the operator can see", async ({ page }) => {
    await page.goto("/privacy");
    await expect(
      page.getByText(
        "The operator can see accounts, links and their statistics, to run the service and stop abuse.",
      ),
    ).toBeVisible();
  });
});
