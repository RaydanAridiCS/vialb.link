import { describe, expect, it } from "vitest";
import { contactVCard, parseBlock, type BioContact } from "@/lib/bio-blocks";
import { parseEmbed } from "@/lib/embeds";
import { buildFixture, users } from "../support/fixtures";

const contact: BioContact = {
  name: "Alice Example",
  organization: "Example, Ltd",
  jobTitle: "",
  phone: "+961 1 234 567",
  email: "alice@example.com",
  website: "",
};

describe("parseEmbed", () => {
  it.each([
    ["https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3", "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"],
    ["https://youtu.be/dQw4w9WgXcQ", "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"],
    ["https://vimeo.com/123456789/abcdef12", "https://player.vimeo.com/video/123456789?dnt=1&h=abcdef12"],
    [
      "https://open.spotify.com/intl-fr/track/11dFghVXANMlKmJXsNCbNl?si=x",
      "https://open.spotify.com/embed/track/11dFghVXANMlKmJXsNCbNl",
    ],
    [
      "https://soundcloud.com/some-artist/some-song",
      "https://w.soundcloud.com/player/?url=https%3A%2F%2Fsoundcloud.com%2Fsome-artist%2Fsome-song",
    ],
    [
      "https://music.apple.com/us/album/some-album/1440857781?i=1440857795",
      "https://embed.music.apple.com/us/album/some-album/1440857781?i=1440857795",
    ],
  ])("builds the player address for %s", (url, src) => {
    expect(parseEmbed(url)?.src).toBe(src);
  });

  it.each([
    "https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ",
    "https://evil.example/https://youtu.be/dQw4w9WgXcQ",
    "https://youtube.com@evil.example/watch?v=dQw4w9WgXcQ",
    "https://www.youtube.com:8443/watch?v=dQw4w9WgXcQ",
    "https://youtu.be/../../x",
    "https://open.spotify.com/track/..%2f..%2fevil",
    "https://www.youtube.com/watch?v=<script>",
    "javascript:alert(1)",
    "not a link",
    "",
  ])("refuses %s", (url) => {
    expect(parseEmbed(url)).toBeNull();
  });
});

describe("parseBlock", () => {
  it("cleans text and keeps the rules of each kind", () => {
    expect(parseBlock({ kind: "heading", label: "  My\nlinks ", content: null })).toEqual({
      ok: true,
      value: { kind: "heading", label: "My links", content: null },
    });
    expect(parseBlock({ kind: "link", label: " ", content: null })).toMatchObject({
      ok: false,
      field: "label",
    });
    expect(parseBlock({ kind: "text", label: "", content: { text: "" } })).toMatchObject({
      ok: false,
      field: "content.text",
    });
    expect(parseBlock({ kind: "faq", label: "", content: { items: [] } }).ok).toBe(false);
    expect(
      parseBlock({ kind: "contact", label: "Save", content: { ...contact, website: "javascript:alert(1)" } })
        .ok,
    ).toBe(false);
    expect(parseBlock({ kind: "script", label: "x", content: null }).ok).toBe(false);
  });
});

describe("contactVCard", () => {
  it("escapes what would end a line or a field", () => {
    const card = contactVCard(contact, "https://sho.rt/@alice");
    expect(card).toContain("ORG:Example\\, Ltd\r\n");
    expect(card).toContain("N:Example;Alice;;;\r\n");
    expect(card).not.toContain("TITLE");
  });
});

describe("BioService blocks", () => {
  async function page() {
    const f = buildFixture({ blockedDomains: ["bad.example"] });
    f.userRepo.rows.push({ id: "alice", email: "a@example.com", name: "alice", role: "user", banned: false });
    await f.bio.saveProfile(users.alice, {
      handle: "alice",
      theme: "paper",
      socials: [],
      showBadge: true,
      isPublished: true,
    });
    const link = (label: string) =>
      f.bio.addBlock(users.alice, { kind: "link", label, url: `https://${label.toLowerCase()}.example` });
    return { f, link };
  }

  it("a link deleted elsewhere no longer blocks reordering, editing, removing or deleting the page", async () => {
    const { f, link } = await page();
    const a = await link("A");
    const b = await link("B");
    await f.links.delete(users.alice, [a.link?.id ?? ""]);

    expect((await f.bio.getEditor(users.alice)).blocks[0]).toMatchObject({ state: "removed", link: null });
    await f.bio.reorderBlocks(users.alice, [b.id, a.id]);
    // A new address brings the button back with a new short link.
    const back = await f.bio.updateBlock(users.alice, a.id, { url: "https://again.example" });
    expect(back).toMatchObject({ state: "live", link: { destinationUrl: "https://again.example" } });

    await f.links.delete(users.alice, [back.link?.id ?? "", b.link?.id ?? ""]);
    await f.bio.removeBlock(users.alice, a.id);
    await f.bio.deletePage(users.alice);
    expect((await f.bio.getEditor(users.alice)).profile).toBeNull();
  });

  it("shows blocks without a link, and scheduled ones only during their time", async () => {
    const { f } = await page();
    await f.bio.addBlock(users.alice, { kind: "heading", label: "Music" });
    await f.bio.addBlock(users.alice, {
      kind: "heading",
      label: "Soon",
      startsAt: new Date(f.clock.now().getTime() + 3_600_000),
      endsAt: new Date(f.clock.now().getTime() + 7_200_000),
    });
    const labels = async () => (await f.bio.getPublic("alice"))?.blocks.map((b) => b.label);
    expect(await labels()).toEqual(["Music"]);
    f.clock.advance(3_600_000);
    expect(await labels()).toEqual(["Music", "Soon"]);
    f.clock.advance(3_600_000);
    expect(await labels()).toEqual(["Music"]);
  });

  it("puts a password and a warning on the link, and only takes the owner's own thumbnails", async () => {
    const { f } = await page();
    const block = await f.bio.addBlock(users.alice, {
      kind: "link",
      label: "Members",
      url: "https://m.example",
      password: "open sesame",
      warning: "adult",
    });
    expect(block.link).toMatchObject({ hasPassword: true, warning: "adult" });
    expect((await f.bio.updateBlock(users.alice, block.id, { warning: "none" })).link?.warning).toBe("none");

    const mine = await f.media.upload(users.alice, "thumbnail", new Uint8Array([1]));
    const theirs = await f.media.upload(users.bob, "thumbnail", new Uint8Array([1]));
    const avatar = await f.media.upload(users.alice, "avatar", new Uint8Array([1]));
    for (const thumbnailId of [theirs.id, avatar.id]) {
      await expect(f.bio.updateBlock(users.alice, block.id, { thumbnailId })).rejects.toMatchObject({
        details: { field: "thumbnailId" },
      });
    }
    await f.bio.updateBlock(users.alice, block.id, { thumbnailId: mine.id });
    f.clock.advance(25 * 3_600_000);
    await f.media.cleanUp();
    expect([...f.mediaRepo.rows.keys()]).toEqual([mine.id]);
  });
});
