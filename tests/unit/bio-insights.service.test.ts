import { describe, expect, it } from "vitest";
import type { NewClick } from "@/server/domain/types";
import { UnauthorizedError } from "@/server/errors";
import { buildFixture, users } from "../support/fixtures";

const DAY = 86_400_000;
const BROWSER =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

async function setup(isPublished = true) {
  const f = buildFixture();
  f.userRepo.rows.push({
    id: "alice",
    email: "alice@example.com",
    name: "alice",
    role: "user",
    banned: false,
  });
  await f.bio.saveProfile(users.alice, {
    handle: "alice",
    displayName: "Alice",
    bio: null,
    avatarUrl: null,
    theme: "paper",
    socials: [],
    showBadge: true,
    isPublished,
  });
  const visit = (headers: Record<string, string> = {}, ip = "203.0.113.7", handle = "alice") =>
    f.bioInsights.recordView({
      handle,
      ip,
      headers: new Headers({ "user-agent": BROWSER, "x-nonce": "n", ...headers }),
    });
  const click = (linkId: string, over: Partial<NewClick> = {}) =>
    f.clickRepo.record({
      linkId,
      occurredAt: new Date(f.clock.now().getTime() - 1000),
      visitorHash: "v",
      country: null,
      region: null,
      city: null,
      browser: null,
      browserVersion: null,
      os: null,
      osVersion: null,
      deviceType: "mobile",
      referrerHost: null,
      referrerUrl: null,
      utmSource: null,
      utmMedium: null,
      utmCampaign: null,
      utmTerm: null,
      utmContent: null,
      language: null,
      isBot: false,
      ...over,
    });
  const addLink = async (label: string) => {
    const block = await f.bio.addBlock(users.alice, { kind: "link", label, url: `https://${label}.example` });
    const stored = await f.bioRepo.findBlock(block.id);
    if (!stored?.linkId) throw new Error("a link block has a link");
    return stored.linkId;
  };
  return { f, visit, click, addLink };
}

describe("BioInsightsService.recordView", () => {
  it("stores where a visit came from, and never the address itself", async () => {
    const { f, visit } = await setup();
    await visit({ referer: "https://www.instagram.com/alice/" });
    expect(f.bioViewRepo.rows).toEqual([
      {
        userId: "alice",
        occurredAt: f.clock.now(),
        visitorHash: expect.stringMatching(/^[0-9a-f]{64}$/),
        country: "FR",
        referrerHost: expect.stringContaining("instagram.com"),
        deviceType: "mobile",
      },
    ]);
    expect(JSON.stringify(f.bioViewRepo.rows)).not.toContain("203.0.113.7");
  });

  it.each([
    ["a search engine", { "user-agent": "Googlebot/2.1 (+http://www.google.com/bot.html)" }],
    ["a link preview", { "user-agent": "facebookexternalhit/1.1" }],
    ["a browser prefetch", { "sec-purpose": "prefetch;prerender" }],
    ["an older prefetch", { purpose: "prefetch" }],
    ["a request the proxy left alone", { "x-nonce": "" }],
  ])("does not count %s", async (_what, headers) => {
    const { f, visit } = await setup();
    await visit(headers);
    expect(f.bioViewRepo.rows).toHaveLength(0);
  });

  it("does not count pages that are not there", async () => {
    const draft = await setup(false);
    await draft.visit();
    await draft.visit({}, "203.0.113.7", "nobody");
    expect(draft.f.bioViewRepo.rows).toHaveLength(0);
  });

  it("never throws: a page must not break because counting did", async () => {
    const { f, visit } = await setup();
    f.bioViewRepo.record = async () => {
      throw new Error("database away");
    };
    await expect(visit()).resolves.toBeUndefined();
  });
});

describe("BioInsightsService.get", () => {
  it("puts views next to clicks on the page's own links", async () => {
    const { f, visit, click, addLink } = await setup();
    const [shop, blog] = [await addLink("shop"), await addLink("blog")];
    await visit();
    await visit();
    await visit({}, "203.0.113.8");
    await visit({}, "203.0.113.9");
    f.clock.advance(1000);
    await click(blog);
    await click(blog);
    await click(shop);
    await click(shop, { isBot: true });
    await click("another-link");

    const insights = await f.bioInsights.get(users.alice, "7d");
    expect(insights).toMatchObject({
      bucket: "day",
      views: 4,
      visitors: 3,
      clicks: 3,
      clickRate: 75,
      previous: { views: 0, visitors: 0, clicks: 0 },
      devices: [{ value: "mobile", clicks: 4 }],
      countries: [{ value: "FR", clicks: 4 }],
      referrers: [{ value: "Unknown", clicks: 4 }],
    });
    expect(insights?.links.map((l) => [l.label, l.clicks])).toEqual([
      ["blog", 2],
      ["shop", 1],
    ]);
    const sum = (series: { clicks: number }[] = []) => series.reduce((total, p) => total + p.clicks, 0);
    expect(sum(insights?.viewSeries)).toBe(4);
    expect(sum(insights?.clickSeries)).toBe(3);
  });

  it("compares with the period before and has no rate without views", async () => {
    const { f, visit } = await setup();
    await visit();
    f.clock.advance(8 * DAY);
    expect(await f.bioInsights.get(users.alice, "7d")).toMatchObject({
      views: 0,
      clickRate: null,
      previous: { views: 1 },
    });
    expect(await f.bioInsights.get(users.alice, "30d")).toMatchObject({ views: 1, clickRate: 0 });
  });

  it("is only about your own page", async () => {
    const { f, visit } = await setup();
    await visit();
    expect(await f.bioInsights.get(users.bob, "7d")).toBeNull();
    await expect(f.bioInsights.get(users.anon, "7d")).rejects.toBeInstanceOf(UnauthorizedError);
  });
});
