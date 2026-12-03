import { describe, expect, it } from "vitest";
import { cleanPreviewPage, describeDestination } from "@/lib/preview-page";
import { interstitialHtml, staticPageCsp } from "@/lib/static-pages";
import { toPreviewPageDto } from "@/server/services/dto";
import { buildFixture, users } from "../support/fixtures";

const own = { heading: null, message: null, buttonText: null, warning: "none" as const, imageUrl: null };

describe("the owner's text", () => {
  it("is trimmed, and nothing is stored when nothing is left", () => {
    expect(cleanPreviewPage({ heading: "  Hi\nthere ", message: " a\r\n\r\n\r\n\r\nb " })).toEqual({
      ok: true,
      value: { heading: "Hi there", message: "a\n\nb", buttonText: null, warning: "none" },
    });
    expect(cleanPreviewPage({ heading: " ", message: "\u0000", buttonText: "" })).toEqual({
      ok: true,
      value: null,
    });
    expect(cleanPreviewPage({ warning: "adult" })).toMatchObject({ value: { warning: "adult" } });
  });

  it("loses the characters that can reverse how text reads, and keeps Arabic", () => {
    const result = cleanPreviewPage({ heading: "‮moc.elgoog‬", message: "مرحبا" });
    expect(result).toMatchObject({ value: { heading: "moc.elgoog", message: "مرحبا" } });
  });

  it("has a limit per field, counted in characters people see", () => {
    expect(cleanPreviewPage({ heading: "😀".repeat(80) }).ok).toBe(true);
    expect(cleanPreviewPage({ heading: "a".repeat(81) })).toMatchObject({ ok: false, field: "heading" });
    expect(cleanPreviewPage({ message: "a".repeat(301) })).toMatchObject({ ok: false, field: "message" });
    expect(cleanPreviewPage({ buttonText: "a".repeat(31) })).toMatchObject({
      ok: false,
      field: "buttonText",
    });
  });
});

describe("the destination", () => {
  it("is split around its host, with the port but never the rest of the address", () => {
    expect(describeDestination("https://shop.example:8443/a?x=1#y")).toEqual({
      before: "https://",
      host: "shop.example:8443",
      after: "/a?x=1#y",
      insecure: false,
      lookalike: false,
    });
  });

  it("is flagged when it is plain http or uses letters that can imitate another name", () => {
    expect(describeDestination("http://a.example/").insecure).toBe(true);
    const fake = describeDestination("https://www.аpple.com/"); // Cyrillic a
    expect(fake.lookalike).toBe(true);
    expect(fake.host).toContain("xn--");
  });

  it("shows the real host when the address carries a name that looks like one", () => {
    const parts = describeDestination("https://bank.example@evil.example/login");
    expect(parts.host).toBe("evil.example");
    const html = interstitialHtml("https://bank.example@evil.example/login", "x");
    expect(html).toContain('data-testid="interstitial-host">evil.example<');
  });
});

describe("the page visitors see", () => {
  it("keeps the fixed heading and the host whatever the owner writes, and escapes it all", () => {
    const html = interstitialHtml("https://shop.example/a", "promo", {}, undefined, {
      page: {
        ...own,
        heading: "<script>alert(1)</script>",
        message: "You are on google.com",
        buttonText: 'Open google.com"><img src=x>',
        imageUrl: '/api/media/1"onerror="x',
      },
    });
    expect(html).toContain("<h1>You are about to leave</h1>");
    expect(html).toContain("From the person who shared this link");
    expect(html).toContain('data-testid="interstitial-goes">goes to shop.example<');
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).not.toMatch(/<script|<img src=x|"onerror="/);
  });

  it("shows warnings, and the 18+ button cannot be reworded", () => {
    const html = interstitialHtml("http://a.example/", "x", {}, undefined, {
      page: { ...own, buttonText: "Free gift", warning: "adult" },
    });
    expect(html).toContain("interstitial-warning");
    expect(html).toContain("interstitial-insecure");
    expect(html).toContain("I am 18 or older, continue");
    expect(html).not.toContain("Free gift");
    const plain = interstitialHtml("https://a.example/", "x");
    expect(plain).not.toMatch(/interstitial-(warning|insecure|lookalike|own|goes)/);
    expect(plain).toContain(">Continue to a.example<");
  });

  it("only allows pictures from this site when the owner added one, and is inert in the editor", () => {
    expect(staticPageCsp({}, { ownImage: true })).toContain("img-src 'self'");
    expect(staticPageCsp({ logoUrl: "https://a.example/l.png" }, { ownImage: true })).toContain(
      "img-src 'self' https:",
    );
    expect(staticPageCsp()).not.toContain("img-src");
    expect(interstitialHtml("https://a.example/", "x", {}, undefined, { inert: true })).toContain(
      "<body inert>",
    );
    expect(interstitialHtml("https://a.example/", "x")).toContain("<body>");
  });
});

describe("saving a preview page", () => {
  const upload = (f: ReturnType<typeof buildFixture>, who = users.alice) =>
    f.media.upload(who, "preview", new Uint8Array([1, 2, 3]));

  it("works while creating a link, and visitors get it", async () => {
    const f = buildFixture();
    const picture = await upload(f);
    const { link } = await f.links.create(
      users.alice,
      {
        destinationUrl: "https://shop.example/",
        customCode: "withpage",
        previewInterstitial: true,
        previewPage: { heading: " Sale ", warning: "sensitive", imageId: picture.id },
      },
      { ip: null },
    );
    const page = {
      ...own,
      heading: "Sale",
      warning: "sensitive",
      imageUrl: picture.url,
      imageId: picture.id,
    };
    expect(link.previewPage).toEqual(page);
    const decision = await f.redirect.resolve({
      code: "withpage",
      userAgent: "Mozilla/5.0 Chrome/130",
      searchParams: new URLSearchParams(),
      ip: null,
    });
    expect(decision).toMatchObject({ kind: "interstitial", page });
  });

  it("keeps, replaces and removes it", async () => {
    const f = buildFixture();
    const picture = await upload(f);
    const { link } = await f.links.create(
      users.alice,
      { destinationUrl: "https://a.example/", previewPage: { heading: "One", imageId: picture.id } },
      { ip: null },
    );
    expect((await f.links.update(users.alice, link.id, { title: "t" })).previewPage?.heading).toBe("One");
    const replaced = await f.links.update(users.alice, link.id, { previewPage: { message: "Two" } });
    expect(replaced.previewPage).toMatchObject({ heading: null, message: "Two", imageId: null });
    expect((await f.links.update(users.alice, link.id, { previewPage: null })).previewPage).toBeNull();
  });

  it("refuses text that is too long and pictures that are not from this workspace", async () => {
    const f = buildFixture();
    const { link } = await f.links.create(
      users.alice,
      { destinationUrl: "https://a.example/" },
      { ip: null },
    );
    const save = (previewPage: object) => f.links.update(users.alice, link.id, { previewPage });
    await expect(save({ heading: "a".repeat(81) })).rejects.toMatchObject({
      details: { field: "previewPage.heading" },
    });
    const theirs = await upload(f, users.bob);
    const avatar = await f.media.upload(users.alice, "avatar", new Uint8Array([1]));
    for (const imageId of [theirs.id, avatar.id, "00000000-0000-4000-8000-000000000000"]) {
      await expect(save({ imageId })).rejects.toMatchObject({ details: { field: "previewPage.imageId" } });
    }
  });

  it("is not for visitors who are not signed in, or links with pixels", async () => {
    const f = buildFixture({ pixelsEnabled: true, allowAnonymousLinks: true });
    await expect(
      f.links.create(
        { kind: "anonymous", ip: null },
        { destinationUrl: "https://a.example/", previewInterstitial: true },
        { ip: null },
      ),
    ).rejects.toThrow(/Sign in/);
    await expect(
      f.links.create(
        users.alice,
        {
          destinationUrl: "https://a.example/",
          previewInterstitial: true,
          pixels: { meta: "123456789" },
        },
        { ip: null },
      ),
    ).rejects.toThrow(/pixels/);
  });

  it("on a link with a password, comes after the password", async () => {
    const f = buildFixture();
    const { link } = await f.links.create(
      users.alice,
      { destinationUrl: "https://a.example/", customCode: "locked", password: "correct horse" },
      { ip: null },
    );
    const unlock = () =>
      f.redirect.unlock({
        code: "locked",
        password: "correct horse",
        ip: "203.0.113.9",
        searchParams: new URLSearchParams(),
        userAgent: null,
      });
    expect((await unlock()).preview).toBeNull();
    await f.links.update(users.alice, link.id, {
      previewInterstitial: true,
      previewPage: { warning: "adult" },
    });
    expect((await unlock()).preview).toEqual({ page: expect.objectContaining({ warning: "adult" }) });
  });

  it("the daily job removes pictures nothing uses, after a day", async () => {
    const f = buildFixture();
    const [used, unused] = [await upload(f), await upload(f)];
    await f.links.create(
      users.alice,
      { destinationUrl: "https://a.example/", previewPage: { imageId: used.id } },
      { ip: null },
    );
    expect(await f.media.cleanUp()).toContain("deleted 0");
    f.clock.advance(25 * 3_600_000);
    expect(await f.media.cleanUp()).toContain("deleted 1");
    expect([...f.mediaRepo.rows.keys()]).toEqual([used.id]);
    expect(f.mediaRepo.rows.has(unused.id)).toBe(false);
  });
});

describe("toPreviewPageDto", () => {
  it("has content when there is only a picture, and none when there is nothing", () => {
    expect(toPreviewPageDto({ previewPage: null, previewMediaId: "m1" })).toEqual({
      ...own,
      imageId: "m1",
      imageUrl: "/api/media/m1",
    });
    expect(toPreviewPageDto({ previewPage: null, previewMediaId: null })).toBeNull();
  });
});
