import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { drawableText, measureText, DISPLAY } from "@/lib/outlined-text";
import { linkCardSvg, linkCardVersion } from "@/lib/share-card";
import type { CreateLinkCommand } from "@/server/services/link.service";
import type { PageRead } from "@/server/ports/page-reader";
import { buildFixture, defined, SITE_URL, userActor, users, type FixtureOptions } from "../support/fixtures";

const WHATSAPP = "WhatsApp/2.24.6.77 A";
const PAGE = "https://shop.example/shoes";
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const meta = {
  title: "Blue shoes",
  description: "Light and waterproof",
  imageUrl: "https://cdn.example/blue.jpg",
};

async function setup(cmd: Partial<CreateLinkCommand> = {}, options: FixtureOptions = {}) {
  const f = buildFixture(options);
  f.pages.says(PAGE, meta);
  const { link } = await f.links.create(users.alice, { destinationUrl: PAGE, ...cmd }, { ip: null });
  const row = async () => defined(await f.linkRepo.findById(link.id));
  return { f, link, row };
}

async function shared(f: ReturnType<typeof buildFixture>, code: string) {
  const decision = await f.redirect.resolve({
    code,
    userAgent: WHATSAPP,
    searchParams: new URLSearchParams(),
  });
  if (decision.kind !== "preview") throw new Error(`Expected a preview, got ${decision.kind}`);
  const tag = (name: string) =>
    new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)"`).exec(decision.html)?.[1] ?? null;
  return {
    html: decision.html,
    title: tag("og:title"),
    description: tag("og:description"),
    image: tag("og:image"),
    tag,
  };
}

describe("what a shared link shows", () => {
  it("is the page's own title, text and picture, read the first time an app asks", async () => {
    const { f, link } = await setup();
    expect(f.pages.calls).toEqual([]);
    expect(await shared(f, link.code)).toMatchObject({
      title: "Blue shoes",
      description: "Light and waterproof",
      image: "https://cdn.example/blue.jpg",
    });
    await shared(f, link.code);
    expect(f.pages.calls).toEqual([PAGE]);
  });

  it("is ready before anyone asks when the link was read after it was made", async () => {
    const { f, link } = await setup();
    await f.linkPreviews.keepUp(link.id);
    await f.linkPreviews.keepUp(link.id);
    expect(f.pages.calls).toEqual([PAGE]);
    expect((await shared(f, link.code)).image).toBe(meta.imageUrl);
  });

  it("puts the owner's words first, then their card, then the page, then a card with the title", async () => {
    const own = await setup({
      ogTitle: "Mine",
      ogDescription: "Words",
      ogImageUrl: "https://me.example/a.png",
    });
    expect(await shared(own.f, own.link.code)).toMatchObject({
      title: "Mine",
      description: "Words",
      image: "https://me.example/a.png",
    });

    const card = { template: "plain", palette: "ink", headline: "Hi", subline: "", showHost: true } as const;
    const designed = await setup({ cardDesign: card });
    const seen = await shared(designed.f, designed.link.code);
    expect(seen.image).toMatch(new RegExp(`^${SITE_URL}/${designed.link.code}/card\\?v=\\w+$`));
    expect(seen.tag("og:image:alt")).toBe("Hi");
    expect(seen.title).toBe("Blue shoes");

    const bare = await setup();
    bare.f.pages.says(PAGE, { title: "No picture here" });
    const plain = await shared(bare.f, bare.link.code);
    expect(plain.image).toMatch(/\/card\?v=/);
    expect(plain.tag("og:image:width")).toBe("1200");
    expect(plain.tag("twitter:card")).toBe("summary_large_image");
  });

  it("never waits long for a slow website, and keeps what arrives later", async () => {
    const { f, link, row } = await setup();
    let answer: (read: PageRead) => void = () => {};
    f.pages.waits(PAGE, new Promise((resolve) => (answer = resolve)));
    const first = await shared(f, link.code);
    expect(first).toMatchObject({ title: "shop.example" });
    expect(first.image).toMatch(/\/card\?v=/);

    const nothing = { description: null, imageUrl: null, imageWidth: null, imageHeight: null };
    answer({ ok: true, meta: { ...nothing, title: "At last" } });
    await expect.poll(async () => (await f.linkPreviews.known(await row()))?.title).toBe("At last");
    expect((await shared(f, link.code)).title).toBe("At last");
    expect(f.pages.calls).toHaveLength(1);
  });

  it("never tells what is behind a password or a content warning, and does not even look", async () => {
    const secret = await setup({ password: "hunter22" });
    const locked = await shared(secret.f, secret.link.code);
    expect(locked.title).toBe("Password-protected link");
    expect(locked.image).toMatch(/\/card\?v=/);
    expect(locked.html).not.toContain("shop.example");

    const warned = await setup({ previewInterstitial: true, previewPage: { warning: "adult" } });
    const careful = await shared(warned.f, warned.link.code);
    expect(careful.html).not.toMatch(/Blue shoes|waterproof|cdn\.example/);
    expect([...secret.f.pages.calls, ...warned.f.pages.calls]).toEqual([]);

    // What was read before the password was set stays out of sight too.
    const later = await setup();
    await later.f.linkPreviews.keepUp(later.link.id);
    await later.f.links.update(users.alice, later.link.id, { password: "hunter22" });
    expect((await shared(later.f, later.link.code)).html).not.toMatch(/Blue shoes|shop\.example/);
  });

  it("describes the new page after the address changes", async () => {
    const { f, link } = await setup();
    await shared(f, link.code);
    f.pages.says("https://other.example/", { title: "Other" });
    await f.links.update(users.alice, link.id, { destinationUrl: "https://other.example/" });
    const after = await shared(f, link.code);
    expect(after.title).toBe("Other");
    expect(after.html).not.toContain("cdn.example");
  });

  it("uses only the link's own words on an instance that does not read websites", async () => {
    const { f, link } = await setup({}, { destinationPreviews: false });
    expect(await shared(f, link.code)).toMatchObject({ title: "shop.example", description: null });
    await f.linkPreviews.keepUp(link.id);
    expect(await f.linkPreviews.look(users.alice, { url: PAGE })).toBeNull();
    expect(f.pages.calls).toEqual([]);
  });
});

describe("keeping previews fresh", () => {
  it("reads a page again after a week, and keeps the old words when the website is down", async () => {
    const { f, link, row } = await setup();
    await shared(f, link.code);
    expect(await f.linkPreviews.runDue()).toBe("read 0 pages, 0 without an answer");

    f.clock.advance(7 * DAY);
    f.pages.says(PAGE, { ...meta, title: "Red shoes" });
    expect(await f.linkPreviews.runDue()).toBe("read 1 pages, 0 without an answer");
    expect((await shared(f, link.code)).title).toBe("Red shoes");

    f.clock.advance(7 * DAY);
    f.pages.silences(PAGE);
    expect(await f.linkPreviews.runDue()).toBe("read 1 pages, 1 without an answer");
    expect(await f.linkPreviews.known(await row())).toMatchObject({ title: "Red shoes", failures: 1 });
  });

  it("asks a silent website less and less often", async () => {
    const { f, link } = await setup();
    f.pages.silences(PAGE);
    await f.linkPreviews.keepUp(link.id);
    const waits: number[] = [];
    for (let i = 0; i < 5; i++) {
      const stored = defined(await f.previewRepo.find(link.id));
      waits.push((stored.nextCheckAt.getTime() - f.clock.now().getTime()) / HOUR);
      f.clock.current = stored.nextCheckAt;
      await f.linkPreviews.runDue();
    }
    expect(waits).toEqual([1, 6, 24, 168, 168]);
  });

  it("leaves links alone that nobody can open, or that have a password or a warning", async () => {
    const { f, link } = await setup();
    await f.linkPreviews.keepUp(link.id);
    f.clock.advance(8 * DAY);
    const due = () => f.previewRepo.listDue(f.clock.now(), 10);
    expect(await due()).toHaveLength(1);
    for (const patch of [
      { isEnabled: false },
      { passwordHash: "x" },
      { expiresAt: f.clock.now() },
      { maxClicks: 1, clickCount: 1 },
      { previewPage: { heading: null, message: null, buttonText: null, warning: "adult" as const } },
      { deletedAt: f.clock.now() },
    ]) {
      const before = defined(f.linkRepo.rows.get(link.id));
      f.linkRepo.rows.set(link.id, { ...before, ...patch });
      expect(await due(), Object.keys(patch)[0]).toEqual([]);
      f.linkRepo.rows.set(link.id, before);
    }
  });
});

describe("the link form", () => {
  it("shows a typed address without saving anything, and reads it once", async () => {
    const { f } = await setup();
    const url = "https://new.example/";
    f.pages.says(url, { title: "New" });
    const seen = { url, reached: true, title: "New", description: null, imageUrl: null };
    expect(await f.linkPreviews.look(users.alice, { url })).toEqual(seen);
    expect(await f.linkPreviews.look(users.alice, { url })).toEqual(seen);
    expect(f.pages.calls).toEqual([url]);
    expect(f.previewRepo.rows.size).toBe(0);

    f.pages.says(url, { title: "Newer" });
    expect(await f.linkPreviews.look(users.alice, { url, again: true })).toMatchObject({ title: "Newer" });
  });

  it("refreshes and keeps the preview of a saved link", async () => {
    const { f, link } = await setup();
    expect(await f.linkPreviews.stored(users.alice, link.id)).toBeNull();
    await f.linkPreviews.look(users.alice, { url: PAGE, linkId: link.id });
    f.pages.says(PAGE, { title: "Changed" });
    await f.linkPreviews.look(users.alice, { url: PAGE, linkId: link.id, again: true });
    expect(await f.linkPreviews.stored(users.alice, link.id)).toMatchObject({
      title: "Changed",
      reached: true,
    });
    expect((await shared(f, link.code)).title).toBe("Changed");
  });

  it("says when a website did not answer", async () => {
    const { f } = await setup();
    expect(await f.linkPreviews.look(users.alice, { url: "https://silent.example/" })).toMatchObject({
      reached: false,
      title: null,
    });
  });

  it("is only for people who may change links, and within limits", async () => {
    const { f, link } = await setup({}, { blockedDomains: ["bad.example"] });
    const viewer = userActor("bob", "user", { id: "ws-alice", role: "viewer" });
    await expect(f.linkPreviews.look(viewer, { url: PAGE })).rejects.toThrow();
    await expect(f.linkPreviews.look(users.anon, { url: PAGE })).rejects.toThrow();
    await expect(f.linkPreviews.look(users.bob, { url: PAGE, linkId: link.id })).rejects.toThrow();
    await expect(f.linkPreviews.stored(users.bob, link.id)).rejects.toThrow();
    await expect(f.linkPreviews.look(users.alice, { url: "https://bad.example/" })).rejects.toThrow();
    expect(f.pages.calls).toEqual([]);

    let refused = 0;
    for (let i = 0; i < 70; i++) {
      await f.linkPreviews.look(userActor("carol"), { url: PAGE }).catch(() => refused++);
    }
    expect(refused).toBe(10);
  });
});

describe("the automatic card", () => {
  it("is drawn for any live link, and again when its title changes", async () => {
    const { f, link } = await setup();
    const first = defined(await f.card.forCode(link.code));
    expect(await sharp(first.body).metadata()).toMatchObject({ format: "png", width: 1200, height: 630 });
    expect(defined(await f.card.forCode(link.code)).body).toBe(first.body);
    await f.links.update(users.alice, link.id, { title: "Another title" });
    expect(defined(await f.card.forCode(link.code)).body).not.toBe(first.body);
    await f.links.update(users.alice, link.id, { isEnabled: false });
    expect(await f.card.forCode(link.code)).toBeNull();
  });

  it("draws brand letters as shapes and other scripts as text, escaped", () => {
    const address = "sho.rt/abc";
    const latin = linkCardSvg({ title: "Café & co", note: "shop.example", address });
    expect(latin).not.toContain("<text");
    expect(latin).toContain('aria-label="Café &amp; co"');
    const arabic = linkCardSvg({ title: "مرحبا <b>", note: null, address });
    expect(arabic).toContain('direction="rtl"');
    expect(arabic).toContain("&lt;b&gt;");
    expect(linkCardSvg({ title: "🎉", note: null, address })).not.toContain("🎉");
  });

  it("measures with kerning, removes emoji and gives every text its own address", () => {
    expect(drawableText("  Sale 🎉🇱🇧 now\n ")).toBe("Sale now");
    expect(measureText(DISPLAY, "AV", 100)).toBeLessThan(
      measureText(DISPLAY, "A", 100) + measureText(DISPLAY, "V", 100),
    );
    const card = { title: "A", note: null, address: "sho.rt/a" };
    expect(linkCardVersion(card)).not.toBe(linkCardVersion({ ...card, title: "B" }));
  });
});
