import { describe, expect, it } from "vitest";
import { LIMITS } from "@/lib/constants";
import { linktreeName, parseLinktree, parsePastedLinks } from "@/lib/page-import";
import { linktreeHtml, linktreeLink } from "../support/linktree";

describe("parsePastedLinks", () => {
  const one = (line: string) => parsePastedLinks(line).items[0];

  it("finds the title and the address in any order, with any separator", () => {
    const expected = { kind: "link", label: "My shop", url: "https://shop.example/a" };
    for (const line of [
      "My shop, https://shop.example/a",
      "My shop\thttps://shop.example/a",
      '"My shop","https://shop.example/a"',
      "https://shop.example/a - My shop",
      "My shop | shop.example/a",
      "- My shop: https://shop.example/a.",
    ]) {
      expect(one(line), line).toEqual(expected);
    }
  });

  it("keeps commas and brackets that belong to the address", () => {
    expect(one("A, https://e.example/a_(b)?c=1,2")).toMatchObject({ url: "https://e.example/a_(b)?c=1,2" });
  });

  it("takes a full address over something that only looks like one", () => {
    expect(one("Vol.one v2.beta https://e.example/x")).toEqual({
      kind: "link",
      label: "Vol.one v2.beta",
      url: "https://e.example/x",
    });
  });

  it("uses a title on the line above, and the site's name when there is none", () => {
    expect(parsePastedLinks("My shop\nhttps://shop.example/a\n\nwww.other.example").items).toEqual([
      { kind: "link", label: "My shop", url: "https://shop.example/a" },
      { kind: "link", label: "other.example", url: "https://www.other.example/" },
    ]);
  });

  it("counts lines without a web address", () => {
    expect(parsePastedLinks("write me@example.com\nhello\njavascript:alert(1)")).toEqual({
      items: [],
      skipped: 3,
    });
  });

  it("shortens a long title without cutting an emoji in half", () => {
    const label = one(`${"a".repeat(LIMITS.bioButtonLabelMax - 2)}😀😀 https://e.example`)?.label ?? "";
    expect(label).toBe(`${"a".repeat(LIMITS.bioButtonLabelMax - 2)}…`);
  });
});

describe("linktreeName", () => {
  it("reads a name or an address", () => {
    for (const value of ["alice", " @Alice ", "linktr.ee/alice", "https://www.linktr.ee/Alice/?utm=1#x"]) {
      expect(linktreeName(value), value).toBe("alice");
    }
  });

  it("refuses everything else", () => {
    for (const value of [
      "",
      "..",
      "a b",
      "../admin",
      "https://evil.example/alice",
      "alice@evil.example",
      "%2e",
    ]) {
      expect(linktreeName(value), value).toBeNull();
    }
  });
});

describe("parseLinktree", () => {
  it("reads the name, the text, the links and the profiles", () => {
    const page = parseLinktree(
      linktreeHtml({
        pageTitle: "Alice Example",
        description: "Potter\n in   Lisbon",
        links: [
          linktreeLink(1, "Shop", "https://shop.example/"),
          linktreeLink(2, "", "https://www.blog.example/"),
        ],
        socialLinks: [
          { type: "INSTAGRAM", url: "https://www.instagram.com/alice" },
          { type: "EMAIL_ADDRESS", url: "mailto:alice@example.com" },
          { type: "X", url: "https://x.com/alice" },
          { type: "X", url: "https://x.com/second" },
          { type: "TIKTOK", url: "https://evil.example/alice" },
          { type: "PAYMENT", url: "https://pay.example/alice" },
          { type: "YOUTUBE" },
        ],
      }),
    );
    expect(page).toEqual({
      displayName: "Alice Example",
      bio: "Potter in Lisbon",
      items: [
        { kind: "link", label: "Shop", url: "https://shop.example/" },
        { kind: "link", label: "blog.example", url: "https://www.blog.example/" },
      ],
      socials: [
        { platform: "instagram", url: "https://www.instagram.com/alice" },
        { platform: "email", url: "mailto:alice@example.com" },
        { platform: "x", url: "https://x.com/alice" },
      ],
      skipped: 0,
    });
  });

  it("puts the members of a group under its title, in their own order", () => {
    const page = parseLinktree(
      linktreeHtml({
        links: [
          linktreeLink(2, "Last", "https://e.example/last", { position: 5 }),
          linktreeLink(1, "Music", "", { type: "GROUP", position: 3 }),
          // The parent's id is a number there, the link's own a string.
          linktreeLink(4, "Second", "https://e.example/2", { position: 1, parent: { id: 1, context: {} } }),
          linktreeLink(3, "First", "https://youtu.be/dQw4w9WgXcQ", {
            type: "YOUTUBE_VIDEO",
            position: 0,
            parent: { id: 1, context: {} },
          }),
        ],
      }),
    );
    expect(page?.items.map((item) => [item.kind, item.label])).toEqual([
      ["heading", "Music"],
      ["embed", "First"],
      ["link", "Second"],
      ["link", "Last"],
    ]);
  });

  it("keeps headings, and counts what has no usable address", () => {
    const page = parseLinktree(
      linktreeHtml({
        links: [
          linktreeLink(1, "About", null, { type: "HEADER" }),
          linktreeLink(2, "Locked", null),
          linktreeLink(3, "Script", "javascript:alert(1)"),
          "not a link",
        ],
      }),
    );
    expect(page).toMatchObject({ items: [{ kind: "heading", label: "About" }], skipped: 3 });
  });

  it("is not stuck by a group that contains itself", () => {
    const page = parseLinktree(
      linktreeHtml({
        links: [
          linktreeLink(1, "A", "https://e.example/a", { parent: { id: 1 } }),
          linktreeLink(2, "B", "https://e.example/b", { parent: { id: 3 } }),
          linktreeLink(3, "C", "https://e.example/c", { parent: { id: 2 } }),
        ],
      }),
    );
    expect(page?.items).toHaveLength(1);
  });

  it("does not take another page for a profile", () => {
    expect(parseLinktree("<html></html>")).toBeNull();
    expect(parseLinktree('<script id="__NEXT_DATA__" type="application/json">{oops</script>')).toBeNull();
    expect(
      parseLinktree('<script id="__NEXT_DATA__">{"props":{"pageProps":{"username":"x"}}}</script>'),
    ).toBeNull();
  });
});
