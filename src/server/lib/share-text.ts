import { linkCardVersion, type LinkCardText } from "@/lib/share-card";
import { CARD_HEIGHT, CARD_WIDTH, cardVersion } from "@/lib/social-card";
import type { Link, LinkPreview } from "@/server/domain/types";
import type { PreviewMeta } from "./html";
import { mayDescribeDestination } from "./share-privacy";

export type SharedLink = Pick<
  Link,
  | "code"
  | "title"
  | "destinationUrl"
  | "passwordHash"
  | "previewPage"
  | "ogTitle"
  | "ogDescription"
  | "ogImageUrl"
  | "cardDesign"
>;

const shortUrlOf = (siteUrl: string, code: string) => `${siteUrl}/${encodeURIComponent(code)}`;

function hostOf(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return "Shared link";
  }
}

/** The owner's words first, then the page's own title, then just where the link goes. */
function titleOf(link: SharedLink, destination: LinkPreview | null): string {
  const fallback = link.passwordHash === null ? hostOf(link.destinationUrl) : "Password-protected link";
  return link.ogTitle ?? link.title ?? destination?.title ?? fallback;
}

/** What the automatic picture says. `baseUrl` is where the short link lives: this site or its custom domain. */
export function linkCardTextOf(
  link: SharedLink,
  destination: LinkPreview | null,
  baseUrl: string,
): LinkCardText {
  const title = titleOf(link, destination);
  const host = hostOf(link.destinationUrl);
  return {
    title,
    note: mayDescribeDestination(link) && host !== title ? host : null,
    address: shortUrlOf(baseUrl, link.code).replace(/^https?:\/\//, ""),
  };
}

/**
 * What an app is told when someone shares the link. A link always has a picture: the owner's own, their designed card,
 * the page's share image, or a card with the link's title. `destination` is `null` whenever nothing may be said about
 * the page (see {@link mayDescribeDestination}).
 */
export function shareMetaOf(
  link: SharedLink,
  destination: LinkPreview | null,
  site: { name: string; url: string },
  /** Where the short link lives when that is a custom domain; the pictures are always served by this site. */
  baseUrl: string = site.url,
): PreviewMeta {
  const shortUrl = shortUrlOf(baseUrl, link.code);
  const pictureUrl = shortUrlOf(site.url, link.code);
  const meta: PreviewMeta = {
    siteName: site.name,
    shortUrl,
    title: titleOf(link, destination),
    description: link.ogDescription ?? destination?.description ?? null,
    imageUrl: null,
    // Never leak the destination of a protected link to anyone, bots included.
    destinationUrl: link.passwordHash === null ? link.destinationUrl : null,
  };
  const ours = { imageWidth: CARD_WIDTH, imageHeight: CARD_HEIGHT };
  if (link.ogImageUrl) return { ...meta, imageUrl: link.ogImageUrl };
  if (link.cardDesign) {
    const imageUrl = `${pictureUrl}/card?v=${cardVersion(link.cardDesign)}`;
    return { ...meta, ...ours, imageUrl, imageAlt: link.cardDesign.headline };
  }
  if (destination?.imageUrl) {
    const { imageUrl, imageWidth, imageHeight, title } = destination;
    const size = imageWidth && imageHeight ? { imageWidth, imageHeight } : {};
    return { ...meta, ...size, imageUrl, imageAlt: title };
  }
  const version = linkCardVersion(linkCardTextOf(link, destination, baseUrl));
  return { ...meta, ...ours, imageUrl: `${pictureUrl}/card?v=${version}`, imageAlt: meta.title };
}
