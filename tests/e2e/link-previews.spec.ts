import http from "node:http";
import type { AddressInfo } from "node:net";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { createLinkViaForm, openOption, uniqueCode } from "./helpers";
import { withDb } from "./db";

const APPS = {
  WhatsApp: "WhatsApp/2.24.6.77 A",
  X: "Twitterbot/1.0",
  LinkedIn: "LinkedInBot/1.0 (compatible; Mozilla/5.0; Apache-HttpClient +http://www.linkedin.com)",
};

/** A small website on this machine, which the e2e server may reach. */
async function website() {
  const state = { title: "Blue shoes", asked: 0 };
  const server = http.createServer((request, response) => {
    const html = (body: string) => void response.writeHead(200, { "content-type": "text/html" }).end(body);
    if (request.url === "/plain") return html("<title>No picture here</title>");
    if (request.url === "/slow") return void setTimeout(() => html("<title>Finally</title>"), 4000);
    if (request.url === "/huge") return html(`<title>Huge</title>${"<!-- filler -->".repeat(400_000)}`);
    state.asked++;
    html(`<head><title>Shop</title><meta property="og:title" content="${state.title}">
      <meta property="og:description" content="Light &amp; waterproof">
      <meta property="og:image" content="https://cdn.example/blue.jpg"></head>`);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    state,
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}

async function shared(request: APIRequestContext, code: string, agent: string = APPS.WhatsApp) {
  const response = await request.get(`/${code}`, { maxRedirects: 0, headers: { "user-agent": agent } });
  expect(response.status()).toBe(200);
  const html = await response.text();
  const tag = (name: string) => new RegExp(`(?:property|name)="${name}" content="([^"]*)"`).exec(html)?.[1];
  return { html, title: tag("og:title"), text: tag("og:description"), image: tag("og:image") };
}

test.describe("link previews", () => {
  let site: Awaited<ReturnType<typeof website>>;
  test.beforeAll(async () => {
    site = await website();
  });
  test.afterAll(() => site.close());

  test("a shared link shows the page it leads to, in every app", async ({ page, request }) => {
    const { code, id } = await createLinkViaForm(page, { url: `${site.url}/shoes` });
    for (const [app, agent] of Object.entries(APPS)) {
      expect(await shared(request, code, agent), app).toMatchObject({
        title: "Blue shoes",
        text: "Light &amp; waterproof",
        image: "https://cdn.example/blue.jpg",
      });
    }

    // A password hides all of it at once.
    await page.goto(`/dashboard/links/${id}/edit`);
    await openOption(page, "Limits and protection");
    await page.getByLabel("Add a password").click();
    await page.getByLabel("New password").fill("hunter2222");
    await page.getByTestId("link-submit").click();
    await page.waitForURL(/\/dashboard\/links\/[0-9a-f-]{36}$/);
    const locked = await shared(request, code);
    expect(locked.title).toBe("Password-protected link");
    expect(locked.html).not.toMatch(/Blue shoes|waterproof|cdn\.example|127\.0\.0\.1:\d+\/shoes/);
    expect(locked.image).toContain(`/${code}/card?v=`);
  });

  test("a page without a picture, a huge one and a slow one still get a card", async ({ page, request }) => {
    for (const [path, title] of [
      ["/plain", "No picture here"],
      ["/huge", "Huge"],
    ] as const) {
      const { code } = await createLinkViaForm(page, { url: site.url + path });
      const seen = await shared(request, code);
      expect(seen.title).toBe(title);
      const card = await request.get(new URL(seen.image ?? "").pathname);
      expect(card.headers()["content-type"]).toBe("image/png");
    }

    const { code, id } = await createLinkViaForm(page, { url: `${site.url}/slow` });
    await withDb((sql) => sql`delete from link_previews where link_id = ${id}`);
    const started = Date.now();
    const early = await shared(request, code);
    expect(Date.now() - started).toBeLessThan(4000);
    expect(early.image).toContain("/card?v=");
    await expect.poll(async () => (await shared(request, code)).title, { timeout: 15_000 }).toBe("Finally");
  });

  test("links from before this feature are filled the first time an app asks", async ({ page, request }) => {
    const { code, id } = await createLinkViaForm(page, { url: `${site.url}/older` });
    await expect
      .poll(() =>
        withDb((sql) => sql`select 1 from link_previews where link_id = ${id}`.then((r) => r.length)),
      )
      .toBe(1);
    await withDb((sql) => sql`delete from link_previews where link_id = ${id}`);
    expect((await shared(request, code)).image).toBe("https://cdn.example/blue.jpg");
  });

  test("the form shows what the website says while typing, and refreshes it", async ({ page, request }) => {
    await page.goto("/dashboard/links/new");
    const code = uniqueCode("lp");
    await page.getByLabel("Long URL").fill(`${site.url}/typed`);
    await page.getByLabel("Custom code (optional)").fill(code);
    const panel = page.getByRole("complementary", { name: "Live preview" });
    await expect(panel).toContainText("Blue shoes");
    await openOption(page, "Social preview");
    await expect(page.getByTestId("website-preview")).toContainText("Light & waterproof");
    await page.getByTestId("link-submit").click();
    await page.waitForURL(/\/dashboard\/links\/[0-9a-f-]{36}$/);

    site.state.title = "Red shoes";
    try {
      await page.goto(`${page.url()}/edit`);
      await openOption(page, "Social preview");
      await expect(page.getByTestId("website-preview")).toContainText("Blue shoes");
      await page.getByRole("button", { name: "Refresh from website" }).click();
      await expect(page.getByTestId("website-preview")).toContainText("Red shoes");
      expect((await shared(request, code)).title).toBe("Red shoes");
    } finally {
      site.state.title = "Blue shoes";
    }
  });
});
