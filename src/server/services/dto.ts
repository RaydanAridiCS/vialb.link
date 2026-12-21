import { domainBaseUrl } from "@/lib/domains";
import { mediaUrl } from "@/lib/media";
import type { LinkPixels } from "@/lib/pixels";
import type { PreviewPageView } from "@/lib/preview-page";
import type { QrEcc, QrFrame, QrShape } from "@/lib/qr-options";
import type { RoutingRule } from "@/lib/routing";
import type { CardDesign } from "@/lib/social-card";
import type { ApiKey, HealthReason, HealthState, Link, LinkHealth } from "@/server/domain/types";
import { needsAttention } from "@/server/lib/health-state";

export type LinkStatus = "active" | "expired" | "limit_reached" | "disabled";

/** What the dashboard and API show about the last destination checks. */
export interface LinkHealthDto {
  state: HealthState;
  /** Flagged and not dismissed: the dashboard shows a "needs attention" badge. */
  needsAttention: boolean;
  dismissed: boolean;
  lastCheckedAt: string | null;
  reason: HealthReason | null;
  statusCode: number | null;
  /** Which URL failed: the destination or a routing target. */
  failingTarget: string | null;
}

export function toHealthDto(health: LinkHealth): LinkHealthDto {
  return {
    state: health.state,
    needsAttention: needsAttention(health),
    dismissed: health.state === "flagged" && health.dismissedAt !== null,
    lastCheckedAt: health.lastCheckedAt?.toISOString() ?? null,
    reason: health.lastReason,
    statusCode: health.lastStatusCode,
    failingTarget: health.failingTarget,
  };
}

/** Serializable link shape shared by server actions, pages and the REST API. */
export interface LinkDto {
  id: string;
  code: string;
  shortUrl: string;
  /** The workspace's own domain the link is served on; `null` = this site's address. */
  domain: { id: string; hostname: string } | null;
  destinationUrl: string;
  title: string | null;
  tags: string[];
  /** The folder the link is filed in. */
  folder: { id: string; name: string } | null;
  routingRules: RoutingRule[];
  cardDesign: CardDesign | null;
  pixels: LinkPixels | null;
  hasPassword: boolean;
  /** Address of the public, read-only stats page; `null` while the owner keeps it private. */
  statsUrl: string | null;
  /** The redirect adds a `vclid` to the destination so it can report conversions. */
  conversionsEnabled: boolean;
  /** Visitors see a "you are about to leave" page first. */
  previewInterstitial: boolean;
  /** The owner's own content on the preview page; `null` when there is none. */
  previewPage: (PreviewPageView & { imageId: string | null }) | null;
  expiresAt: string | null;
  maxClicks: number | null;
  clickCount: number;
  isEnabled: boolean;
  status: LinkStatus;
  ogTitle: string | null;
  ogDescription: string | null;
  ogImageUrl: string | null;
  qrFgColor: string;
  qrBgColor: string;
  qrEcc: QrEcc;
  qrFrame: QrFrame;
  qrFrameText: string | null;
  qrShape: QrShape;
  /** An uploaded picture in the middle of the code, and where to see it. */
  qrLogoId: string | null;
  qrLogoUrl: string | null;
  /** `null` when the link was never checked (or the monitor is off). */
  health: LinkHealthDto | null;
  ownerId: string | null;
  createdAt: string;
  updatedAt: string;
}

export function linkStatus(link: Link, now: Date): LinkStatus {
  if (!link.isEnabled) return "disabled";
  if (link.expiresAt && link.expiresAt.getTime() <= now.getTime()) return "expired";
  if (link.maxClicks !== null && link.clickCount >= link.maxClicks) return "limit_reached";
  return "active";
}

/** The short address of a code: on its custom domain when it has one, else on this site. */
export function shortUrlFor(siteUrl: string, code: string, hostname: string | null = null): string {
  return `${hostname ? domainBaseUrl(hostname) : siteUrl}/${encodeURIComponent(code)}`;
}

export function toPreviewPageDto(
  link: Pick<Link, "previewPage" | "previewMediaId">,
): (PreviewPageView & { imageId: string | null }) | null {
  if (!link.previewPage && !link.previewMediaId) return null;
  return {
    heading: link.previewPage?.heading ?? null,
    message: link.previewPage?.message ?? null,
    buttonText: link.previewPage?.buttonText ?? null,
    warning: link.previewPage?.warning ?? "none",
    imageId: link.previewMediaId,
    imageUrl: link.previewMediaId ? mediaUrl(link.previewMediaId) : null,
  };
}

export function toLinkDto(
  link: Link,
  siteUrl: string,
  now: Date,
  health: LinkHealth | null = null,
  folder: { id: string; name: string } | null = null,
  domain: { id: string; hostname: string } | null = null,
): LinkDto {
  return {
    id: link.id,
    code: link.code,
    shortUrl: shortUrlFor(siteUrl, link.code, domain?.hostname ?? null),
    domain,
    destinationUrl: link.destinationUrl,
    title: link.title,
    tags: link.tags,
    folder,
    routingRules: link.routingRules,
    cardDesign: link.cardDesign,
    pixels: link.pixels,
    hasPassword: link.passwordHash !== null,
    statsUrl: link.statsToken ? `${siteUrl}/stats/${link.statsToken}` : null,
    conversionsEnabled: link.conversionsEnabled,
    previewInterstitial: link.previewInterstitial,
    previewPage: toPreviewPageDto(link),
    expiresAt: link.expiresAt?.toISOString() ?? null,
    maxClicks: link.maxClicks,
    clickCount: link.clickCount,
    isEnabled: link.isEnabled,
    status: linkStatus(link, now),
    ogTitle: link.ogTitle,
    ogDescription: link.ogDescription,
    ogImageUrl: link.ogImageUrl,
    qrFgColor: link.qrFgColor,
    qrBgColor: link.qrBgColor,
    qrEcc: link.qrEcc,
    qrFrame: link.qrFrame,
    qrFrameText: link.qrFrameText,
    qrShape: link.qrShape,
    qrLogoId: link.qrLogoMediaId,
    qrLogoUrl: link.qrLogoMediaId ? mediaUrl(link.qrLogoMediaId) : null,
    health: health ? toHealthDto(health) : null,
    ownerId: link.userId,
    createdAt: link.createdAt.toISOString(),
    updatedAt: link.updatedAt.toISOString(),
  };
}

export interface ApiKeyDto {
  id: string;
  name: string;
  prefix: string;
  lastUsedAt: string | null;
  createdAt: string;
  revokedAt: string | null;
}

export function toApiKeyDto(key: ApiKey): ApiKeyDto {
  return {
    id: key.id,
    name: key.name,
    prefix: key.prefix,
    lastUsedAt: key.lastUsedAt?.toISOString() ?? null,
    createdAt: key.createdAt.toISOString(),
    revokedAt: key.revokedAt?.toISOString() ?? null,
  };
}
