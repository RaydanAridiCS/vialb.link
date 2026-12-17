import { describe, expect, it } from "vitest";
import {
  charsetOf,
  decodeEntities,
  decodePage,
  PAGE_META_LIMITS,
  readPageMeta,
} from "@/server/lib/page-meta";

const PAGE = "https://shop.example/shoes/blue";
const read = (head: string, page = PAGE) => readPageMeta(`<!doctype html><html><head>${head}</head>`, page);

describe("readPageMeta", () => {
  it("reads the share tags of a page", () => {
    expect(
      read(`<title>Shop</title>
        <meta property="og:title" content="Blue shoes">
        <meta property="og:description" content="Light &amp; waterproof">
        <meta property="og:image" content="https://cdn.example/blue.jpg">
        <meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">`),
    ).toEqual({
      title: "Blue shoes",
      description: "Light & waterproof",
      imageUrl: "https://cdn.example/blue.jpg",
      imageWidth: 1200,
      imageHeight: 630,
    });
  });

  it("falls back to the X tags, then to the title and description of the page", () => {
    expect(
      read(
        `<meta name="twitter:title" content="For X"><meta name="twitter:image" content="https://a.example/x.png">`,
      ),
    ).toMatchObject({ title: "For X", imageUrl: "https://a.example/x.png" });
    expect(read(`<title>\n  Just a title \n</title><meta name="description" content="About">`)).toMatchObject(
      {
        title: "Just a title",
        description: "About",
        imageUrl: null,
      },
    );
  });

  it("copes with any way to write a tag", () => {
    expect(read(`<META CONTENT='It&#39;s "here"' PROPERTY=og:title />`).title).toBe(`It's "here"`);
    expect(read(`<meta content = "a > b" property = "og:title">`).title).toBe("a > b");
    expect(read(`<meta property="og:title" content="">\n<title>Kept</title>`).title).toBe("Kept");
    expect(read(`<meta name="og:title" content="By name">`).title).toBe("By name");
  });

  it("ignores comments, scripts and everything after the head", () => {
    expect(read(`<!-- <meta property="og:title" content="Old"> --><title>New</title>`).title).toBe("New");
    expect(read(`<script>"<title>Not this</title>"</script><title>This</title>`).title).toBe("This");
    expect(
      readPageMeta(`<title>Real</title><body><meta property="og:title" content="Comment by a visitor">`, PAGE)
        .title,
    ).toBe("Real");
    expect(readPageMeta("<svg><title>Icon</title></svg><title>Page</title>", PAGE).title).toBe("Page");
  });

  it("only takes pictures an app can load, and tries the next one", () => {
    expect(read(`<meta property="og:image" content="/img/cover.png">`).imageUrl).toBe(
      "https://shop.example/img/cover.png",
    );
    expect(
      read(
        `<meta property="og:image" content="http://a.example/1.png"><meta property="og:image" content="https://a.example/2.png">`,
      ).imageUrl,
    ).toBe("https://a.example/2.png");
    for (const bad of ["data:image/png;base64,AAAA", "javascript:alert(1)", "https://u:p@a.example/1.png"]) {
      expect(read(`<meta property="og:image" content="${bad}">`).imageUrl).toBeNull();
    }
    const long = `https://a.example/${"x".repeat(PAGE_META_LIMITS.imageUrl)}`;
    expect(read(`<meta property="og:image" content="${long}">`).imageUrl).toBeNull();
    const refused = readPageMeta(
      `<meta property="og:image" content="https://10.0.0.1/a.png"><meta name="twitter:image" content="https://a.example/b.png">`,
      PAGE,
      (url) => url.hostname !== "10.0.0.1",
    );
    expect(refused.imageUrl).toBe("https://a.example/b.png");
  });

  it("shortens long texts and drops characters that cannot be seen or turn text around", () => {
    const { title } = read(`<title>${"word ".repeat(100)}</title>`);
    expect([...(title ?? "")].length).toBeLessThanOrEqual(PAGE_META_LIMITS.title);
    expect(title?.endsWith("…")).toBe(true);
    expect(read(`<title>a\u202eb\u0007c</title>`).title).toBe("a b c");
  });

  it("finds nothing in an empty or broken page", () => {
    const nothing = { title: null, description: null, imageUrl: null, imageWidth: null, imageHeight: null };
    for (const html of ["", "<", "<<<>>>", "<title>", "<meta", "<!--", "<script>", "plain text"]) {
      expect(readPageMeta(html, PAGE)).toEqual(nothing);
    }
  });

  it("stays quick on a page made to be slow", () => {
    const size = 1_500_000;
    const hostile = [
      "<script",
      "<script>",
      "<!--",
      "<meta ",
      "<title>",
      `<meta a="`,
      "<",
      `<meta name=a content=b>`,
    ];
    for (const part of hostile) {
      const html = part.repeat(Math.ceil(size / part.length)).slice(0, size);
      const started = performance.now();
      readPageMeta(html, PAGE);
      expect(performance.now() - started, part).toBeLessThan(3000);
    }
  });
});

describe("decoding", () => {
  it("decodes named and numbered characters and leaves the rest alone", () => {
    expect(decodeEntities("&lt;b&gt; &#8217; &#x1F600; &eacute; &unknown; &#0; &#xD800; AT&T")).toBe(
      "<b> ’ 😀 é &unknown;   AT&T",
    );
  });

  it("finds the character set in the header, then in the page", () => {
    expect(charsetOf("text/html; charset=ISO-8859-1", "")).toBe("iso-8859-1");
    expect(charsetOf("text/html", `<meta charset="windows-1256">`)).toBe("windows-1256");
    expect(charsetOf(undefined, "")).toBe("utf-8");
    expect(decodePage(Buffer.from([0x5a, 0x6f, 0xeb]), "text/html; charset=latin1")).toBe("Zoë");
    expect(decodePage(Buffer.from("Zoë"), "text/html; charset=no-such-set")).toBe("Zoë");
  });
});
