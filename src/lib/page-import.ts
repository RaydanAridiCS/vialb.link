import { z } from "zod";
import { isSocialPlatform, normalizeSocialUrl, type SocialLink, type SocialPlatform } from "@/lib/bio";
import { LIMITS } from "@/lib/constants";
import { parseEmbed } from "@/lib/embeds";

/**
 * Reads what someone brings along from another link page: pasted lines, or a public Linktree page. Pure, so the same
 * code runs in the browser (pasting) and on the server (Linktree). Everything found here is only a suggestion: each
 * item goes through the normal checks when it is added.
 */

export type ImportItem =
  { kind: "heading"; label: string } | { kind: "link" | "embed"; label: string; url: string };

export interface ImportedPage {
  displayName: string | null;
  bio: string | null;
  items: ImportItem[];
  socials: SocialLink[];
  /** Entries without a usable address, such as a locked link. */
  skipped: number;
}

function clip(value: string, max: number): string {
  const clean = value.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  // An emoji is two units long; half of one is not a character.
  return `${clean
    .slice(0, max - 1)
    .replace(/[\uD800-\uDBFF]$/, "")
    .trimEnd()}…`;
}

/** An http(s) address, or `null`. */
function webAddress(raw: string): string | null {
  try {
    const url = new URL(raw);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

const hostOf = (url: string) => new URL(url).hostname.replace(/^www\./, "");

const WITH_SCHEME = /https?:\/\/[^\s"'<>]+/iu;
// Without a scheme it has to look like a domain, and may not be half of an email address.
const DOMAIN = /(?:^|[\s,;|"'(<])((?:[a-z0-9-]+\.)+[a-z]{2,24}(?:[/?#][^\s"'<>]*)?)(?=$|[\s,;|"')>])/iu;
const EDGES = /^[\s,;|:"'()<>–—-]+|[\s,;|:"'()<>–—-]+$/gu;

/**
 * One link per line, as "Title, address" in either order and with any common separator. A title on a line of its own
 * belongs to the address on the next line, which is what copying a list from a page usually gives.
 */
export function parsePastedLinks(text: string): { items: ImportItem[]; skipped: number } {
  const items: ImportItem[] = [];
  let skipped = 0;
  let title: string | null = null;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const raw = WITH_SCHEME.exec(line)?.[0] ?? DOMAIN.exec(line)?.[1] ?? "";
    // What ends a sentence or a column is not part of the address.
    const found = raw.replace(/[,;|.]+$/, "");
    const url = found ? webAddress(/^https?:\/\//i.test(found) ? found : `https://${found}`) : null;
    if (!found || !url) {
      if (title !== null) skipped++;
      title = line.replace(EDGES, "");
      continue;
    }
    const own = line.replace(raw, " ").replace(EDGES, "");
    if (own && title !== null) skipped++;
    items.push({
      kind: "link",
      label: clip(own || title || hostOf(url), LIMITS.bioButtonLabelMax),
      url,
    });
    title = null;
  }
  if (title !== null) skipped++;
  return { items, skipped };
}

/** The name in a Linktree address, or typed on its own. */
export function linktreeName(raw: string): string | null {
  const value = raw.trim().replace(/^(?:https?:\/\/)?(?:www\.)?linktr\.ee\//i, "");
  const name = value
    .replace(/^@/, "")
    .replace(/[/?#].*$/, "")
    .toLowerCase();
  return /^[a-z0-9._-]{1,60}$/.test(name) && /[a-z0-9]/.test(name) ? name : null;
}

const id = z.union([z.string(), z.number()]).transform(String);
const entry = z.object({
  id,
  type: z.string().catch(""),
  title: z.string().nullish().catch(null),
  url: z.string().nullish().catch(null),
  position: z.number().catch(0),
  parent: z.object({ id }).nullish().catch(null),
});
type Entry = z.infer<typeof entry>;

const pageData = z.object({
  props: z.object({
    pageProps: z.object({
      account: z.object({}),
      pageTitle: z.string().nullish().catch(null),
      description: z.string().nullish().catch(null),
      links: z.array(z.unknown()).catch([]),
      socialLinks: z.array(z.unknown()).catch([]),
    }),
  }),
});

const socialEntry = z.object({ type: z.string(), url: z.string() });

/** Where Linktree's name for a network differs from ours by more than case and underscores. */
const SOCIAL_NAMES: Record<string, SocialPlatform> = {
  emailaddress: "email",
  twitter: "x",
  phonenumber: "phone",
};

const NEXT_DATA = /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/;

/** Only the data the page carries for its own script; `null` when it is not a profile in the shape we know. */
export function parseLinktree(html: string): ImportedPage | null {
  let json: unknown;
  try {
    json = JSON.parse(NEXT_DATA.exec(html)?.[1] ?? "");
  } catch {
    return null;
  }
  const parsed = pageData.safeParse(json);
  if (!parsed.success) return null;
  const page = parsed.data.props.pageProps;

  const entries = page.links.flatMap((raw) => {
    const result = entry.safeParse(raw);
    return result.success ? [result.data] : [];
  });
  const ids = new Set(entries.map((e) => e.id));
  const inside = new Map<string | null, Entry[]>();
  for (const e of entries) {
    const parent = e.parent && ids.has(e.parent.id) && e.parent.id !== e.id ? e.parent.id : null;
    inside.set(parent, [...(inside.get(parent) ?? []), e]);
  }

  const items: ImportItem[] = [];
  let skipped = page.links.length - entries.length;
  // Groups are one level deep there; their members follow the group's title here.
  const add = (parent: string | null, depth: number) => {
    const list = [...(inside.get(parent) ?? [])].sort((a, b) => a.position - b.position);
    for (const e of list) {
      const url = webAddress(e.url ?? "");
      const members = depth < 2 && inside.has(e.id);
      const title = clip(e.title ?? "", LIMITS.bioButtonLabelMax);
      if (url) {
        const embed = e.type !== "CLASSIC" && parseEmbed(url) !== null;
        items.push({ kind: embed ? "embed" : "link", label: title || hostOf(url), url });
      } else if (title && (members || e.type === "HEADER")) {
        items.push({ kind: "heading", label: title });
      } else if (!members) {
        skipped++;
      }
      if (members) add(e.id, depth + 1);
    }
  };
  add(null, 0);

  const socials: SocialLink[] = [];
  for (const raw of page.socialLinks) {
    const social = socialEntry.safeParse(raw);
    if (!social.success) continue;
    const name = social.data.type.toLowerCase().replace(/[^a-z]/g, "");
    const platform = SOCIAL_NAMES[name] ?? name;
    if (!isSocialPlatform(platform) || socials.some((s) => s.platform === platform)) continue;
    const result = normalizeSocialUrl(platform, social.data.url);
    if (result.ok) socials.push({ platform, url: result.url });
  }

  return {
    displayName: clip(page.pageTitle ?? "", LIMITS.bioDisplayNameMax) || null,
    bio: clip(page.description ?? "", LIMITS.bioTextMax) || null,
    items,
    socials: socials.slice(0, LIMITS.bioSocialsMax),
    skipped,
  };
}
