import { expect, test } from "@playwright/test";

// As a visitor: signed in, /sign-in and /sign-up send people on to the dashboard.
test.use({ storageState: { cookies: [], origins: [] } });

test("every address in the sitemap opens, and says it is the one to show in results", async ({ request }) => {
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.headers()["content-type"]).toContain("xml");
  const addresses = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    (match) => match[1] ?? "",
  );
  expect(addresses.length).toBeGreaterThan(5);

  const titles = new Set<string>();
  for (const address of addresses) {
    const response = await request.get(address, { maxRedirects: 0 });
    expect(response.status(), address).toBe(200);
    const html = await response.text();
    titles.add(/<title>([^<]*)<\/title>/.exec(html)?.[1] ?? "");
    // The API reference is drawn by another tool, which writes its own head.
    if (address.endsWith("/docs/api")) continue;
    const canonical = /<link rel="canonical" href="([^"]+)"/.exec(html)?.[1];
    expect(new URL(canonical ?? "", address).href, address).toBe(new URL(address).href);
    expect(html, address).not.toMatch(/<meta name="robots" content="[^"]*noindex/);
  }
  expect(titles.size, "titles are all different").toBe(addresses.length);
});

test("robots.txt points to the sitemap and lets link previews read short links", async ({ request }) => {
  const text = await (await request.get("/robots.txt")).text();
  expect(text).toMatch(/Sitemap: \S+\/sitemap\.xml/);
  expect(text).toContain("User-Agent: Twitterbot");
});
