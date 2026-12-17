/**
 * Reads what a web page says about itself for link previews: title, description and share image. Works on the raw
 * HTML of any site, so it expects anything and never throws. Pure: no I/O.
 */

export interface PageMeta {
  title: string | null;
  description: string | null;
  /** Absolute `https://` address of the share image. */
  imageUrl: string | null;
  imageWidth: number | null;
  imageHeight: number | null;
}

export const PAGE_META_LIMITS = { title: 200, description: 300, imageUrl: 2048 } as const;

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  hellip: "…",
  middot: "·",
  bull: "•",
  laquo: "«",
  raquo: "»",
  copy: "©",
  reg: "®",
  trade: "™",
  eacute: "é",
  egrave: "è",
  agrave: "à",
  ccedil: "ç",
  ouml: "ö",
  uuml: "ü",
  auml: "ä",
  szlig: "ß",
  ntilde: "ñ",
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi, (whole, name: string) => {
    if (name.startsWith("#")) {
      const hex = name[1] === "x" || name[1] === "X";
      const code = Number.parseInt(name.slice(hex ? 2 : 1), hex ? 16 : 10);
      const valid = code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff);
      return valid ? String.fromCodePoint(code) : "";
    }
    return ENTITIES[name] ?? ENTITIES[name.toLowerCase()] ?? whole;
  });
}

/** Control characters, and the ones that reorder text on screen. */
const UNSEEN = /[\u0000-\u001f\u007f-\u009f\u200b\u202a-\u202e\u2066-\u2069\ufeff]+/g;

function cleanText(value: string | undefined, max: number): string | null {
  if (!value) return null;
  const text = decodeEntities(value).replace(UNSEEN, " ").replace(/\s+/g, " ").trim();
  if (!text) return null;
  const letters = [...text];
  return letters.length <= max
    ? text
    : `${letters
        .slice(0, max - 1)
        .join("")
        .trimEnd()}…`;
}

/** The attributes of one tag, names in lower case. The first of two equal names wins, as in a browser. */
function attributesOf(tag: string): Map<string, string> {
  const found = new Map<string, string>();
  const pattern = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  for (const match of tag.matchAll(pattern)) {
    const name = (match[1] ?? "").toLowerCase();
    if (!found.has(name)) found.set(name, match[2] ?? match[3] ?? match[4] ?? "");
  }
  return found;
}

/** A tag longer than this is skipped: real share tags are far shorter. */
const MAX_TAG = 16_384;
/** Elements whose content is not markup, or not about this page. */
const SKIPPED = new Set(["script", "style", "template", "svg"]);

/** Where the tag starting at `open` ends (the index of its `>`), ignoring a `>` inside quotes. */
function tagEnd(html: string, open: number): number {
  const limit = Math.min(html.length, open + MAX_TAG);
  let quote = "";
  /** A quote only opens a value right after the equals sign. */
  let afterEquals = false;
  for (let i = open + 1; i < limit; i++) {
    const char = html[i] ?? "";
    if (quote) {
      if (char === quote) quote = "";
    } else if (char === ">") return i;
    else if ((char === '"' || char === "'") && afterEquals) quote = char;
    if (char.trim()) afterEquals = char === "=";
  }
  return -1;
}

/**
 * The `<meta>` tags and the title in front of the body. One pass from start to end, whatever the page contains: the
 * page belongs to a stranger, and a pattern that looks back and forth could be made to run for minutes.
 */
function readHead(html: string): { metas: Map<string, string>[]; title: string | undefined } {
  // Only ASCII letters, so every position stays the same as in `html`.
  const lower = html.replace(/[A-Z]+/g, (letters) => letters.toLowerCase());
  const metas: Map<string, string>[] = [];
  let title: string | undefined;
  let at = lower.indexOf("<");
  while (at !== -1) {
    let next = at + 1;
    if (lower.startsWith("<!--", at)) {
      const end = lower.indexOf("-->", at + 4);
      if (end === -1) break;
      next = end + 3;
    } else {
      const name = /^<(\/?[a-z][a-z0-9-]*)/.exec(lower.slice(at, at + 24))?.[1];
      if (name === "/head" || name === "body") break;
      if (name && !name.startsWith("/")) {
        const end = tagEnd(html, at);
        next = end === -1 ? at + MAX_TAG : end + 1;
        if (end !== -1 && name === "meta") metas.push(attributesOf(html.slice(at + 5, end)));
        if (end !== -1 && (name === "title" || SKIPPED.has(name))) {
          const close = lower.indexOf(`</${name}`, next);
          if (close === -1) break;
          if (name === "title") title ??= html.slice(next, close);
          next = close + 2;
        }
      }
    }
    at = lower.indexOf("<", next);
  }
  return { metas, title };
}

/** Only pictures an app on someone's phone can load: absolute, https, without a name and password inside. */
function imageAddress(value: string, pageUrl: string): URL | null {
  try {
    const url = new URL(decodeEntities(value).trim(), pageUrl);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    return url.href.length <= PAGE_META_LIMITS.imageUrl ? url : null;
  } catch {
    return null;
  }
}

function pixels(value: string | undefined): number | null {
  const size = Number.parseInt(value ?? "", 10);
  return Number.isFinite(size) && size > 0 && size <= 20_000 ? size : null;
}

/**
 * `pageUrl` is the address the page was finally read from, for images given as a path. `allowImage` refuses pictures
 * by address; the next one the page offers is tried instead.
 */
export function readPageMeta(
  html: string,
  pageUrl: string,
  allowImage: (url: URL) => boolean = () => true,
): PageMeta {
  const head = readHead(html);
  const values = new Map<string, string[]>();
  for (const attributes of head.metas) {
    const name = (attributes.get("property") ?? attributes.get("name") ?? "").trim().toLowerCase();
    const content = attributes.get("content");
    if (!name || !content?.trim()) continue;
    const known = values.get(name);
    if (!known) values.set(name, [content]);
    else if (known.length < 8) known.push(content);
  }
  const first = (...names: string[]) => names.flatMap((name) => values.get(name) ?? [])[0];

  const images = ["og:image:secure_url", "og:image", "og:image:url", "twitter:image", "twitter:image:src"]
    .flatMap((name) => (values.get(name) ?? []).map((value) => ({ name, value })))
    .flatMap(({ name, value }) => {
      const url = imageAddress(value, pageUrl);
      return url && allowImage(url) ? [{ name, url }] : [];
    });
  const image = images[0];
  // The size only describes the page's first `og:image`.
  const sized = image?.name.startsWith("og:") && (values.get("og:image") ?? []).length <= 1;

  return {
    title: cleanText(first("og:title", "twitter:title") ?? head.title, PAGE_META_LIMITS.title),
    description: cleanText(
      first("og:description", "twitter:description", "description"),
      PAGE_META_LIMITS.description,
    ),
    imageUrl: image?.url.href ?? null,
    imageWidth: sized ? pixels(first("og:image:width")) : null,
    imageHeight: sized ? pixels(first("og:image:height")) : null,
  };
}

/** The character set a page is written in: the header says it, or the first kilobytes of the page do. */
export function charsetOf(contentType: string | undefined, start: string): string {
  const named =
    /charset\s*=\s*["']?([\w-]+)/i.exec(contentType ?? "")?.[1] ??
    /<meta\b[^>]*charset\s*=\s*["']?([\w-]+)/i.exec(start)?.[1];
  return (named ?? "utf-8").toLowerCase();
}

export function decodePage(body: Uint8Array, contentType: string | undefined): string {
  const start = new TextDecoder("latin1").decode(body.subarray(0, 4096));
  try {
    return new TextDecoder(charsetOf(contentType, start)).decode(body);
  } catch {
    return new TextDecoder().decode(body);
  }
}
