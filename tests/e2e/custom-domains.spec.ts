import http from "node:http";
import { expect, test } from "@playwright/test";
import { withDb } from "./db";
import { BROWSER_UA, createLinkViaForm, uniqueCode } from "./helpers";

/** Asks the app server for `path` as if the visitor had typed `host` (Playwright's own client keeps the real one). */
function visit(baseURL: string, path: string, host: string, method = "GET") {
  const url = new URL(path, baseURL);
  return new Promise<{ status: number; location: string | undefined }>((resolve, reject) => {
    const request = http.request(
      {
        hostname: url.hostname,
        port: url.port,
        path: `${url.pathname}${url.search}`,
        method,
        headers: { host, "user-agent": BROWSER_UA },
      },
      (response) => {
        response.resume();
        resolve({ status: response.statusCode ?? 0, location: response.headers.location });
      },
    );
    request.on("error", reject);
    request.end();
  });
}

test.describe("custom domains", () => {
  test("a verified domain serves its own links, its bare address and nothing else", async ({
    page,
    request,
    baseURL,
  }) => {
    const site = baseURL ?? "";
    const hostname = `go-${Date.now().toString(36)}.e2e.test`;

    await page.goto("/dashboard/domains");
    await page.getByLabel("Domain", { exact: true }).fill(`https://${hostname.toUpperCase()}/`);
    await page.getByRole("button", { name: "Add domain" }).click();
    const row = page.locator(`[data-testid="domain-row"][data-hostname="${hostname}"]`);
    await expect(row.getByText("Waiting for DNS")).toBeVisible();
    await expect(row).toContainText(`_vialb.${hostname}`);
    await expect(row).toContainText("vialb-verify=");
    await expect(row).toContainText("domains.e2e.test");

    // The TXT record cannot be published from a test; mark the domain as proven instead.
    await withDb((sql) => sql`update domains set verified_at = now() where hostname = ${hostname}`);
    await page.reload();
    await expect(row.getByText("Verified")).toBeVisible();

    const code = uniqueCode("dom");
    await page.goto("/dashboard/links/new");
    await page.getByLabel("Long URL").fill("https://example.com/custom-domain");
    await page.getByTestId("link-domain").click();
    await page.getByRole("option", { name: hostname }).click();
    await page.getByLabel("Custom code (optional)").fill(code);
    await page.getByTestId("link-submit").click();
    await page.waitForURL(/\/dashboard\/links\/[0-9a-f-]{36}$/);
    await expect(page.getByText(`${hostname}/${code}`).first()).toBeVisible();
    const plain = await createLinkViaForm(page, { url: "https://example.com/plain" });

    expect(await visit(site, `/${code}`, hostname)).toMatchObject({
      status: 302,
      location: "https://example.com/custom-domain",
    });
    expect((await visit(site, `/${code}`, hostname, "HEAD")).status).toBe(200);
    expect((await visit(site, `/${plain.code}`, hostname)).status).toBe(404); // not on this domain
    expect((await visit(site, `/${code}`, "nobody.e2e.test")).status).toBe(404); // nobody verified that name
    expect((await visit(site, "/dashboard", hostname)).status).toBe(404);
    expect((await visit(site, "/sign-in", hostname)).status).toBe(404);
    expect(await visit(site, "/", hostname)).toMatchObject({ status: 302, location: `${site}/` });
    // The site's own address answers every link.
    const own = await request.get(`/${code}`, { maxRedirects: 0, headers: { "user-agent": BROWSER_UA } });
    expect(own.status()).toBe(302);

    // The certificate check knows only verified names.
    expect((await request.get(`/api/domains/tls-check?domain=${hostname}`)).status()).toBe(200);
    expect((await request.get("/api/domains/tls-check?domain=nobody.e2e.test")).status()).toBe(404);

    // Removing the domain keeps the link, back on the site's address.
    await page.goto("/dashboard/domains");
    await row.getByRole("button", { name: `Remove ${hostname}` }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Remove domain" }).click();
    await expect(row).toHaveCount(0);
    expect((await visit(site, `/${code}`, hostname)).status).toBe(404);
    const back = await request.get(`/${code}`, { maxRedirects: 0, headers: { "user-agent": BROWSER_UA } });
    expect(back.status()).toBe(302);
  });
});
