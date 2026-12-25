import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { GET as apiReference } from "@/app/docs/api/route";
import sitemap from "@/app/sitemap";
import { isOtherToolId, OTHERS } from "@/features/compare/data";
import { pageMetadata } from "@/lib/page-metadata";
import { examplePhotos } from "@/features/marketing/example-photos";
import { pageImageSvg } from "@/features/marketing/page-image";
import { PICTURES } from "@/features/showcase/pictures";
import { listedPages, PUBLIC_PAGES, shareImagePath } from "@/lib/public-pages";
import { PREVIEW_AGENTS, robotsRules } from "@/lib/robots-rules";
import { article, breadcrumbs, profilePage, siteGraph } from "@/lib/structured-data";

vi.mock("@/lib/env", () => ({ env: { SITE_URL: "https://vialb.link", MARKETING_PAGES: true } }));
// The sitemap lists the bio pages whose owners let search engines in; one is enough here.
vi.mock("@/server/container", () => ({
  getContainer: () => ({
    bio: { listForSearch: async () => [{ handle: "maya", updatedAt: new Date("2026-12-01") }] },
  }),
}));

/** The way Google reads robots.txt: the longest matching rule wins, and "allow" wins a tie. */
function allowed(agent: string, url: string): boolean {
  const rules = robotsRules({ marketing: true });
  const named = (rule: (typeof rules)[number]) =>
    ([] as string[]).concat(rule.userAgent).some((name) => name.toLowerCase() === agent.toLowerCase());
  const group = rules.find(named) ?? rules.find((rule) => rule.userAgent === "*");
  const longest = (patterns: string[]) =>
    Math.max(
      -1,
      ...patterns
        .filter((pattern) => {
          const body = pattern
            .replace(/\$$/, "")
            .split("*")
            .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
            .join(".*");
          return new RegExp(`^${body}${pattern.endsWith("$") ? "$" : ""}`).test(url);
        })
        .map((pattern) => pattern.length),
    );
  return longest(group?.allow ?? []) >= longest(group?.disallow ?? []);
}

describe("robots.txt", () => {
  it("opens every page the sitemap lists, also with a campaign tag", () => {
    for (const page of PUBLIC_PAGES) {
      expect(allowed("Googlebot", page.path), page.path).toBe(true);
      expect(allowed("Googlebot", `${page.path}?utm_source=x`), page.path).toBe(true);
    }
    expect(allowed("Googlebot", "/@maya")).toBe(true);
    expect(allowed("Googlebot", "/examples/hands.webp")).toBe(true);
  });

  it("opens every address in the sitemap itself, so one added there by hand is not left blocked", async () => {
    const addresses = (await sitemap()).map(({ url }) => new URL(url));
    expect(addresses.map(({ pathname }) => pathname)).toContain("/@maya");
    for (const { pathname, search } of addresses) {
      for (const agent of ["Googlebot", "Bingbot"]) {
        expect(allowed(agent, pathname + search), `${agent} ${pathname}`).toBe(true);
      }
    }
  });

  it("opens the files those pages need to be drawn", () => {
    for (const file of [
      "/_next/static/chunks/main.js",
      "/_next/static/media/font.woff2",
      "/favicon.ico",
      "/icon.svg?abc",
      "/opengraph-image?abc",
      "/og/home.png?v=2026-12-17",
      "/api/media/0192",
      "/api/bio/maya/card.png",
    ]) {
      expect(allowed("Googlebot", file), file).toBe(true);
    }
  });

  it("lets search engines fetch the sitemap it points to", () => {
    for (const agent of ["Googlebot", "Bingbot", "Applebot"]) {
      expect(allowed(agent, "/sitemap.xml"), agent).toBe(true);
    }
  });

  it("keeps search engines out of short links and private pages", () => {
    for (const path of [
      "/abc1234",
      "/demolition",
      "/terms-2026",
      "/dashboard",
      "/admin/users",
      "/stats/token",
      "/invite/token",
      "/api/v1/links",
      "/forgot-password",
      "/p/abc1234",
    ]) {
      expect(allowed("Googlebot", path), path).toBe(false);
      expect(allowed("Applebot", path), path).toBe(false);
    }
  });

  it("lets apps read what a short link leads to, and nothing private", () => {
    expect(PREVIEW_AGENTS).toContain("Twitterbot");
    expect(PREVIEW_AGENTS).toContain("LinkedInBot");
    for (const agent of PREVIEW_AGENTS) {
      for (const path of [
        "/",
        "/abc1234",
        "/abc1234/card",
        "/og/home.png",
        "/@maya",
        "/api/bio/maya/card.png",
      ]) {
        expect(allowed(agent, path), `${agent} ${path}`).toBe(true);
      }
      for (const path of ["/dashboard/links", "/admin", "/api/v1/links", "/invite/token", "/stats/token"]) {
        expect(allowed(agent, path), `${agent} ${path}`).toBe(false);
      }
    }
  });
});

describe("public pages", () => {
  it("have their own title, description and canonical address, at a length results can show", () => {
    const heads = PUBLIC_PAGES.map((page) => pageMetadata(page.path));
    for (const key of ["title", "description"] as const) {
      expect(new Set(heads.map((head) => JSON.stringify(head[key]))).size, key).toBe(heads.length);
    }
    for (const page of PUBLIC_PAGES) {
      expect(page.title.length, page.path).toBeLessThanOrEqual(60);
      expect(page.description.length, page.path).toBeLessThanOrEqual(160);
      expect(page.description.length, page.path).toBeGreaterThan(50);
      expect(pageMetadata(page.path).alternates?.canonical).toBe(page.path);
      expect(new Date(page.updated).getTime(), page.path).toBeLessThanOrEqual(Date.now());
    }
  });

  it("exist, and every marketing page is on the list", () => {
    const groups = ["(marketing)", "(marketing)/(product)", "(auth)", "."].map((group) =>
      path.join("src/app", group),
    );
    for (const page of PUBLIC_PAGES) {
      // "/compare/linktree" is served by "compare/[tool]", which knows the tools in the comparison data.
      const tool = /^\/compare\/(.+)$/.exec(page.path)?.[1];
      if (tool) expect(isOtherToolId(tool), page.path).toBe(true);
      const folder = tool ? "/compare/[tool]" : page.path;
      const found = groups.some((group) =>
        ["page.tsx", "route.ts"].some((file) => existsSync(path.join(group, folder, file))),
      );
      expect(found, page.path).toBe(true);
    }
    const listed = new Set<string>(PUBLIC_PAGES.map((page) => page.path));
    const marketing = readdirSync("src/app/(marketing)", { recursive: true, encoding: "utf8" })
      .map((file) => file.replaceAll("\\", "/"))
      .filter((file) => file.endsWith("page.tsx") && !file.includes("["))
      .map((file) => `/${file.replace(/\([a-z]+\)\//, "").replace(/\/?page\.tsx$/, "")}`);
    for (const route of marketing) expect(listed.has(route), route).toBe(true);
    for (const { id } of OTHERS) expect(listed.has(`/compare/${id}`), id).toBe(true);
  });

  it("each have a share image of their own, with everything inside its edges", () => {
    const paths = PUBLIC_PAGES.map((page) => shareImagePath(page.path));
    expect(new Set(paths).size).toBe(PUBLIC_PAGES.length);
    for (const page of PUBLIC_PAGES) {
      expect(JSON.stringify(pageMetadata(page.path).twitter)).toContain(shareImagePath(page.path));
      const svg = pageImageSvg(page, "vialb.link");
      expect(svg).toContain('width="1200" height="630"');
      expect(svg, page.path).not.toMatch(/NaN|undefined|null|<text/);
      expect(pageImageSvg(page, "vialb.link").replaceAll(/c\d+/g, "")).toBe(svg.replaceAll(/c\d+/g, ""));
    }
  });

  it("put the example photos into the share images as data, as a picture cannot load another one", async () => {
    const photoOf = await examplePhotos();
    for (const address of Object.values(PICTURES))
      expect(photoOf(address)).toMatch(/^data:image\/jpeg;base64,/);
    const home = PUBLIC_PAGES.find((page) => page.path === "/");
    if (!home) throw new Error("no home page");
    const svg = pageImageSvg(home, "vialb.link", photoOf);
    expect(svg).toContain("data:image/jpeg;base64,");
    expect(svg).not.toContain("/examples/");
  });

  it("leave out everything about the product when that is turned off", () => {
    const shown = listedPages(false).map((page) => page.path);
    expect(shown).toEqual([
      "/",
      "/demo",
      "/docs/api",
      "/sign-up",
      "/sign-in",
      "/report",
      "/terms",
      "/privacy",
    ]);
    const rules = JSON.stringify(robotsRules({ marketing: false }));
    expect(rules).not.toContain("/qr-code-generator");
    // Every page in the folder that is switched off has to be marked, or it would stay in the sitemap as a 404.
    const folder = readdirSync("src/app/(marketing)/(product)", { withFileTypes: true }).filter((entry) =>
      entry.isDirectory(),
    );
    expect(folder.length).toBeGreaterThan(0);
    for (const { name } of folder) {
      const left = shown.filter((page) => page === `/${name}` || page.startsWith(`/${name}/`));
      expect(left, name).toEqual([]);
    }
  });

  it("the API reference has its heading and introduction in the HTML, before any JavaScript runs", async () => {
    const html = await (await apiReference()).text();
    expect(html).toMatch(
      /<div id="app">\s*<div[^>]*>\s*<h1>Vialb API<\/h1>\s*<p>Create and manage short links/,
    );
    expect(html).toContain("<code>Authorization: Bearer &lt;api key&gt;</code>");
    expect(html.match(/<h1>/g)).toHaveLength(1);
    // Scalar adds its own page beside it in #app, with the same heading; the copy in the HTML then hides.
    expect(html).toContain("#app > .api-intro:not(:only-child) { display: none; }");
  });

  it("take their head from the list", () => {
    for (const page of PUBLIC_PAGES) {
      const file = ["(marketing)", "(marketing)/(product)", "(auth)"]
        .map((group) => path.join("src/app", group, page.path, "page.tsx"))
        .find((candidate) => existsSync(candidate));
      if (file) expect(readFileSync(file, "utf8"), file).toContain(`pageMetadata("${page.path}")`);
    }
  });
});

describe("structured data", () => {
  it("describes the site and the app, without ratings nobody gave", () => {
    const text = JSON.stringify(siteGraph("https://vialb.link"));
    expect(text).toContain('"@type":"SoftwareApplication"');
    expect(text).toContain('"price":"0"');
    expect(text).not.toMatch(/"(aggregateRating|review|interactionStatistic)"/);
  });

  it("describes a guide with its date and its own address", () => {
    const data = article("https://vialb.link", "/guides/qr-code-menu");
    expect(data).toMatchObject({
      "@type": "Article",
      headline: "How to make a QR code for a menu",
      mainEntityOfPage: "https://vialb.link/guides/qr-code-menu",
      image: "https://vialb.link/og/guides-qr-code-menu.png",
    });
    expect(data.dateModified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("numbers the steps of a trail", () => {
    const trail = breadcrumbs("https://vialb.link", [
      { name: "Home", path: "/" },
      { name: "Demo", path: "/demo" },
    ]);
    expect(trail.itemListElement).toEqual([
      { "@type": "ListItem", position: 1, name: "Home", item: "https://vialb.link/" },
      { "@type": "ListItem", position: 2, name: "Demo", item: "https://vialb.link/demo" },
    ]);
  });

  it("describes a bio page with web addresses only", () => {
    const data = profilePage("https://vialb.link", {
      handle: "maya",
      displayName: null,
      bio: null,
      avatarUrl: "/api/media/1",
      socials: [{ url: "https://github.com/maya" }, { url: "tel:+123" }, { url: "mailto:a@b.c" }],
    });
    expect(data.mainEntity).toMatchObject({
      name: "@maya",
      image: "https://vialb.link/api/media/1",
      sameAs: ["https://github.com/maya"],
    });
    expect(data.mainEntity).not.toHaveProperty("description");
  });
});
