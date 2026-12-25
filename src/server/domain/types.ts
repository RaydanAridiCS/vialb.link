/**
 * Persistence-agnostic domain types. Repositories return these; services and
 * routes never see Drizzle row types.
 */

import type { ReportReason } from "@/lib/abuse-reports";
import type { BioStyle } from "@/lib/bio-style";
import type { SocialLink } from "@/lib/bio";
import type { BioBlockContent, BioBlockKind, BioLayout } from "@/lib/bio-blocks";
import type { InstanceBranding } from "@/lib/branding";
import type { MediaPurpose } from "@/lib/media";
import type { PaletteKey } from "@/lib/palettes";
import type { WorkspaceRole } from "@/lib/permissions";
import type { LinkPixels } from "@/lib/pixels";
import type { PreviewPageText } from "@/lib/preview-page";
import type { CardDesign } from "@/lib/social-card";
import type { RoutingRule } from "@/lib/routing";
import type { QrEcc, QrFrame, QrShape } from "@/lib/qr-options";
import type { WebhookEventType, WebhookPayloadType } from "@/lib/webhooks";

export type Role = "user" | "admin";

/** The workspace a signed-in user is acting in, and what they may do there. Re-checked on every request. */
export interface WorkspaceAccess {
  id: string;
  role: WorkspaceRole;
}

export type Actor =
  | { kind: "user"; userId: string; role: Role; workspace: WorkspaceAccess }
  | { kind: "anonymous"; ip: string | null }
  | { kind: "system" };

/** `bio_button` links are created by a bio page and hidden from the normal links list. */
export type LinkKind = "link" | "bio_button";

export interface Link {
  id: string;
  kind: LinkKind;
  code: string;
  destinationUrl: string;
  /** Who created it. `null` for anonymous links, and when that person has since left. */
  userId: string | null;
  /** The workspace the link belongs to; `null` only for anonymous links nobody has claimed. */
  workspaceId: string | null;
  title: string | null;
  /** The folder it is filed in, if any. */
  folderId: string | null;
  /** The workspace's own domain the link is served on; `null` = this site's address. */
  domainId: string | null;
  tags: string[];
  /** Ordered smart-routing rules; the first match replaces `destinationUrl`. */
  routingRules: RoutingRule[];
  /** Designed social preview card; `null` when the link has none. */
  cardDesign: CardDesign | null;
  /** Retargeting pixel IDs; `null` when the link has none. Only used while the instance allows pixels. */
  pixels: LinkPixels | null;
  passwordHash: string | null;
  expiresAt: Date | null;
  maxClicks: number | null;
  clickCount: number;
  isEnabled: boolean;
  deletedAt: Date | null;
  ogTitle: string | null;
  ogDescription: string | null;
  ogImageUrl: string | null;
  qrFgColor: string;
  qrBgColor: string;
  qrEcc: QrEcc;
  qrFrame: QrFrame;
  qrFrameText: string | null;
  qrShape: QrShape;
  /** The picture in the middle of the code (`media.id`). */
  qrLogoMediaId: string | null;
  createdIpHash: string | null;
  claimTokenHash: string | null;
  /** Token in the URL of the public, read-only stats page; `null` when the owner has not turned it on. */
  statsToken: string | null;
  /** The redirect adds a `vclid` to the destination so conversions can be reported. */
  conversionsEnabled: boolean;
  /** Visitors see the destination and a Continue button before being sent there. */
  previewInterstitial: boolean;
  /** The owner's own words and warning on that page. */
  previewPage: PreviewPageText | null;
  /** The owner's picture on that page (`media.id`). */
  previewMediaId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export type NewLink = Pick<Link, "code" | "destinationUrl"> &
  Partial<
    Pick<
      Link,
      | "kind"
      | "userId"
      | "workspaceId"
      | "title"
      | "folderId"
      | "domainId"
      | "tags"
      | "routingRules"
      | "cardDesign"
      | "pixels"
      | "passwordHash"
      | "expiresAt"
      | "maxClicks"
      | "clickCount"
      | "isEnabled"
      | "ogTitle"
      | "ogDescription"
      | "ogImageUrl"
      | "qrFgColor"
      | "qrBgColor"
      | "qrEcc"
      | "qrFrame"
      | "qrFrameText"
      | "qrShape"
      | "qrLogoMediaId"
      | "createdIpHash"
      | "claimTokenHash"
      | "statsToken"
      | "conversionsEnabled"
      | "previewInterstitial"
      | "previewPage"
      | "previewMediaId"
      | "createdAt"
    >
  >;

export type LinkPatch = Partial<
  Pick<
    Link,
    | "destinationUrl"
    | "title"
    | "folderId"
    | "domainId"
    | "tags"
    | "routingRules"
    | "cardDesign"
    | "pixels"
    | "passwordHash"
    | "expiresAt"
    | "maxClicks"
    | "isEnabled"
    | "ogTitle"
    | "ogDescription"
    | "ogImageUrl"
    | "qrFgColor"
    | "qrBgColor"
    | "qrEcc"
    | "qrFrame"
    | "qrFrameText"
    | "qrShape"
    | "qrLogoMediaId"
    | "userId"
    | "workspaceId"
    | "claimTokenHash"
    | "statsToken"
    | "conversionsEnabled"
    | "previewInterstitial"
    | "previewPage"
    | "previewMediaId"
  >
>;

/** `failing` = recent failures below the threshold; `flagged` = shown to the owner as "needs attention". */
export type HealthState = "ok" | "failing" | "flagged";

export type HealthReason =
  | "not_found"
  | "server_error"
  | "timeout"
  | "redirect_loop"
  | "too_many_redirects"
  | "dns"
  | "tls"
  | "blocked_target"
  | "network"
  | "unsafe";

export interface HealthCheckEntry {
  /** ISO timestamp. */
  at: string;
  ok: boolean;
  reason: HealthReason | null;
  status: number | null;
}

export interface LinkHealth {
  linkId: string;
  state: HealthState;
  consecutiveFailures: number;
  lastCheckedAt: Date | null;
  nextCheckAt: Date;
  lastReason: HealthReason | null;
  lastStatusCode: number | null;
  failingTarget: string | null;
  flaggedAt: Date | null;
  dismissedAt: Date | null;
  history: HealthCheckEntry[];
}

/** What the page behind a link says about itself, as last read from `url`. */
export interface LinkPreview {
  linkId: string;
  url: string;
  title: string | null;
  description: string | null;
  imageUrl: string | null;
  imageWidth: number | null;
  imageHeight: number | null;
  /** Reads in a row that failed. */
  failures: number;
  checkedAt: Date;
  nextCheckAt: Date;
}

export interface Folder {
  id: string;
  workspaceId: string;
  name: string;
  createdAt: Date;
}

/** An uploaded picture, without its bytes. */
export interface Media {
  id: string;
  workspaceId: string;
  createdBy: string | null;
  purpose: MediaPurpose;
  contentType: string;
  width: number;
  height: number;
  byteSize: number;
  contentHash: string;
  createdAt: Date;
}

export type NewMedia = Omit<Media, "id" | "createdAt"> & { data: Uint8Array };

export interface FolderWithCount extends Folder {
  linkCount: number;
}

export type LinkStatusFilter = "all" | "active" | "expired" | "disabled" | "protected";
export type LinkSort = "created_desc" | "created_asc" | "clicks_desc" | "clicks_asc";

export interface LinkListQuery {
  /** Restrict to one workspace. `undefined` = every link (admin only). */
  workspaceId?: string;
  /** Only links this person created, in any workspace (admin only). */
  createdBy?: string;
  search?: string;
  /** Only links carrying this (normalized) tag. */
  tag?: string;
  /** A folder id, or `none` for links that are in no folder. */
  folder?: string;
  /** `attention` = flagged by the health monitor and not dismissed. */
  health?: "attention";
  /** Defaults to `link`: bio page buttons are hidden unless `any` is asked for (admin review). */
  kind?: LinkKind | "any";
  status?: LinkStatusFilter;
  sort?: LinkSort;
  page: number;
  pageSize: number;
  now: Date;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface CursorPage<T> {
  items: T[];
  nextCursor: string | null;
}

export type DeviceType = "desktop" | "mobile" | "tablet" | "bot" | "other";

export interface NewClick {
  linkId: string;
  occurredAt?: Date;
  visitorHash: string;
  country: string | null;
  region: string | null;
  city: string | null;
  browser: string | null;
  browserVersion: string | null;
  os: string | null;
  osVersion: string | null;
  deviceType: DeviceType;
  referrerHost: string | null;
  referrerUrl: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmTerm: string | null;
  utmContent: string | null;
  language: string | null;
  isBot: boolean;
  /** Which smart-routing rule sent the visitor (`default`, `ios`, `country:FR`…). `null` for links without rules. */
  routedBy?: string | null;
  /** The `vclid` handed to the destination; present only for links that track conversions. */
  clickRef?: string | null;
}

export interface Click extends NewClick {
  id: number;
  occurredAt: Date;
}

export interface TimeRange {
  from: Date;
  to: Date;
}

export type Bucket = "hour" | "day";

export interface ClickFilter extends TimeRange {
  linkId: string;
  includeBots: boolean;
}

export interface AnalyticsSummary {
  totalClicks: number;
  uniqueVisitors: number;
  botClicks: number;
}

export interface TimeseriesPoint {
  bucket: Date;
  clicks: number;
}

export interface HeatmapCell {
  /** 0 = Sunday … 6 = Saturday (UTC). */
  weekday: number;
  hour: number;
  clicks: number;
}

export interface DimensionCount {
  value: string;
  clicks: number;
}

export type AnalyticsDimension =
  | "country"
  | "city"
  | "device_type"
  | "browser"
  | "os"
  | "referrer_host"
  | "utm_source"
  | "utm_medium"
  | "utm_campaign"
  | "language"
  | "routed_by";

/** One workspace's week for the report email: all clicks exclude bots and bio-page buttons. */
export interface WorkspaceReport {
  clicks: number;
  previousClicks: number;
  /** Visitors counted once per UTC day (see docs/analytics.md), so the same person on two days counts twice. */
  uniqueVisitors: number;
  topLinks: { linkId: string; code: string; title: string | null; clicks: number; previousClicks: number }[];
  topReferrers: DimensionCount[];
  topCountries: DimensionCount[];
}

export interface UserPreferences {
  userId: string;
  weeklyReport: boolean;
  brokenLinksEmail: boolean;
}

export interface UserOverviewStats {
  totalLinks: number;
  clicks7d: number;
  clicks30d: number;
  topLinks: { id: string; code: string; title: string | null; clicks: number }[];
  daily: TimeseriesPoint[];
}

export interface InstanceStats {
  users: number;
  links: number;
  clicks: number;
  clicks24h: number;
}

export interface InstanceSettingsOverride {
  allowAnonymousLinks: boolean | null;
  allowSignups: boolean | null;
  anonLinkTtlHours: number | null;
  blockedDomains: string[] | null;
  blockedNames: string[] | null;
  allowedNames: string[] | null;
  pixelsEnabled: boolean | null;
  healthMonitorEnabled: boolean | null;
  weeklyReportEnabled: boolean | null;
  reportSendDay: number | null;
  reportSendHourUtc: number | null;
  clickRetentionDays: number | null;
  requireAdmin2fa: boolean | null;
  branding: InstanceBranding | null;
}

export interface InstanceSettings {
  allowAnonymousLinks: boolean;
  allowSignups: boolean;
  anonLinkTtlHours: number;
  blockedDomains: string[];
  /** Bio page names and short codes nobody may take, on top of the built-in list. */
  blockedNames: string[];
  /** Names the built-in list protects, but that may be taken here. */
  allowedNames: string[];
  /** Whether links may send visitors through the retargeting-pixel consent page. */
  pixelsEnabled: boolean;
  /** Whether the background job checks link destinations and flags broken ones. */
  healthMonitorEnabled: boolean;
  /** Whether the weekly report (and broken-links digest) emails are sent. */
  weeklyReportEnabled: boolean;
  /** Day of the week the report is sent, 0 = Sunday … 6 = Saturday (UTC). */
  reportSendDay: number;
  /** Hour of that day (UTC, 0-23). */
  reportSendHourUtc: number;
  /** How many days individual clicks are kept; 0 keeps them forever. */
  clickRetentionDays: number;
  /** Administrators need two-factor authentication to use the admin area. */
  requireAdmin2fa: boolean;
  /** How the 404 and "gone" pages look; empty = default. */
  branding: InstanceBranding;
}

export interface ApiKey {
  id: string;
  userId: string;
  /** The workspace this key acts in. */
  workspaceId: string;
  name: string;
  prefix: string;
  hash: string;
  lastUsedAt: Date | null;
  createdAt: Date;
  revokedAt: Date | null;
}

export interface UserSummary {
  id: string;
  email: string;
  name: string;
  role: string | null;
  banned: boolean | null;
}

/** A workspace's own domain for short links, such as `go.example.com`. */
export interface Domain {
  id: string;
  workspaceId: string;
  /** Lowercase, ASCII (punycode for international names), without a port or trailing dot. */
  hostname: string;
  /** Goes in the TXT record that proves the workspace controls the domain. */
  verificationToken: string;
  /** When the TXT record was found. Links can use the domain, and it answers, only once this is set. */
  verifiedAt: Date | null;
  lastCheckedAt: Date | null;
  /** Where the bare domain (`https://go.example.com/`) sends visitors; `null` = this site's front page. */
  rootRedirectUrl: string | null;
  createdBy: string | null;
  createdAt: Date;
}

export type NewDomain = Pick<Domain, "workspaceId" | "hostname" | "verificationToken" | "createdBy">;

export type DomainPatch = Partial<Pick<Domain, "verifiedAt" | "lastCheckedAt" | "rootRedirectUrl">>;

/** A workspace's webhook endpoint. */
export interface Webhook {
  id: string;
  workspaceId: string;
  url: string;
  description: string | null;
  events: WebhookEventType[];
  /** Click counts that send `link.clicks_reached`, ascending. */
  clickThresholds: number[];
  /** The signing secret, encrypted with the instance key. */
  secretSealed: string;
  enabled: boolean;
  /** Links that expired up to this instant have been looked at for `link.expired`. */
  expiryCheckedAt: Date;
  createdBy: string | null;
  createdAt: Date;
}

export type NewWebhook = Pick<
  Webhook,
  "workspaceId" | "url" | "description" | "events" | "clickThresholds" | "secretSealed" | "createdBy"
> & { expiryCheckedAt: Date };

export type WebhookPatch = Partial<
  Pick<
    Webhook,
    "url" | "description" | "events" | "clickThresholds" | "secretSealed" | "enabled" | "expiryCheckedAt"
  >
>;

export type WebhookDeliveryStatus = "pending" | "delivered" | "failed";

/** One event for one endpoint: the outbox row and its line in the delivery log. */
export interface WebhookDelivery {
  id: string;
  webhookId: string;
  /** The `webhook-id` header; a resend keeps it. */
  eventId: string;
  eventType: WebhookPayloadType;
  /** Makes an event happen once per endpoint; `null` for tests and resends. */
  dedupeKey: string | null;
  /** The exact JSON body that is sent. */
  payload: string;
  status: WebhookDeliveryStatus;
  attempts: number;
  nextAttemptAt: Date;
  lockedUntil: Date | null;
  lastAttemptAt: Date | null;
  responseStatus: number | null;
  lastError: string | null;
  deliveredAt: Date | null;
  createdAt: Date;
}

export type NewWebhookDelivery = Pick<
  WebhookDelivery,
  "webhookId" | "eventId" | "eventType" | "dedupeKey" | "payload" | "nextAttemptAt"
>;

export type WebhookDeliveryPatch = Partial<
  Pick<
    WebhookDelivery,
    | "status"
    | "attempts"
    | "nextAttemptAt"
    | "lockedUntil"
    | "lastAttemptAt"
    | "responseStatus"
    | "lastError"
    | "deliveredAt"
  >
>;

/**
 * One account as the admin area shows it. On purpose it holds no IP addresses, sessions, last-seen times or the
 * addresses left on the person's bio page: see docs/admin.md.
 */
export interface AdminUserDetail extends UserSummary {
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  banReason: string | null;
  banExpires: Date | null;
  createdAt: Date;
  /** `credential` (email and password), `google`, `github`. */
  signInMethods: string[];
}

/** Links someone created that still exist, and the visits counted on them. */
export interface CreatorTotals {
  links: number;
  clicks: number;
}

export type AdminActionKind =
  | "user.banned"
  | "user.unbanned"
  | "user.role_changed"
  | "link.updated"
  | "link.disabled"
  | "link.enabled"
  | "link.deleted"
  | "settings.updated"
  | "job.run"
  | "report.dismissed";

export type AdminTargetType = "user" | "link" | "instance" | "job";

/** Small, flat facts about an admin action: a ban reason, the new role, which settings changed. */
export type AdminActionDetails = Record<string, string | string[]>;

export interface NewAdminAction {
  action: AdminActionKind;
  targetType: AdminTargetType;
  targetId: string | null;
  targetLabel?: string | null;
  details?: AdminActionDetails;
}

export interface AdminAction {
  id: string;
  /** Null once the administrator's account is deleted. */
  actorId: string | null;
  actorName: string | null;
  action: AdminActionKind;
  targetType: AdminTargetType;
  targetId: string | null;
  /** Link code or job name, or the user's current name; null when a user target no longer exists. */
  targetLabel: string | null;
  details: AdminActionDetails;
  createdAt: Date;
}

export interface AdminActionQuery {
  /** Only actions on this account. */
  userId?: string;
  page: number;
  pageSize: number;
}

export interface BioProfile {
  userId: string;
  /** Lowercase, unique. Served at `/@handle`. */
  handle: string;
  displayName: string | null;
  bio: string | null;
  avatarUrl: string | null;
  avatarMediaId: string | null;
  backgroundMediaId: string | null;
  theme: PaletteKey;
  /** `null` is the default style. */
  style: BioStyle | null;
  socials: SocialLink[];
  showBadge: boolean;
  isPublished: boolean;
  /** `null` uses the name and the bio. */
  seoTitle: string | null;
  seoDescription: string | null;
  noindex: boolean;
  /** The link block visitors are sent to instead of seeing the page. */
  redirectBlockId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export type NewBioProfile = Omit<BioProfile, "createdAt" | "updatedAt">;

export interface NewBioView {
  userId: string;
  occurredAt: Date;
  visitorHash: string;
  country: string | null;
  referrerHost: string | null;
  deviceType: string;
}

export type BioViewDimension = "country" | "referrer_host" | "device_type";

/** Someone who left their email address on a bio page. */
export interface BioSubscriber {
  id: string;
  userId: string;
  email: string;
  consentText: string;
  createdAt: Date;
}

export type NewBioSubscriber = Omit<BioSubscriber, "id">;

/** One block of a bio page, in the `bio_buttons` table. */
export interface BioBlock {
  id: string;
  userId: string;
  kind: BioBlockKind;
  /** Blocks of kind `link` redirect through this hidden `links` row, so clicks are counted like any link. */
  linkId: string | null;
  label: string;
  content: BioBlockContent;
  layout: BioLayout;
  highlight: boolean;
  thumbnailMediaId: string | null;
  /** Only shown between these moments; `null` means no limit on that side. */
  startsAt: Date | null;
  endsAt: Date | null;
  position: number;
  isVisible: boolean;
  createdAt: Date;
}

/** The repository appends the block after the user's last one, visible. */
export type NewBioBlock = Pick<BioBlock, "userId" | "kind" | "linkId" | "label"> &
  Partial<Pick<BioBlock, "content" | "layout" | "highlight" | "thumbnailMediaId" | "startsAt" | "endsAt">>;

export type BioBlockPatch = Partial<Omit<BioBlock, "id" | "userId" | "kind" | "position" | "createdAt">>;

export interface Workspace {
  id: string;
  name: string;
  /** A person's own space: always exactly one member, cannot be renamed, shared or deleted. */
  isPersonal: boolean;
  createdAt: Date;
}

/** A workspace as one person sees it. */
export interface WorkspaceMembership extends Workspace {
  role: WorkspaceRole;
  memberCount: number;
}

export interface WorkspaceMember {
  userId: string;
  name: string;
  email: string;
  role: WorkspaceRole;
  joinedAt: Date;
}

export interface WorkspaceInvite {
  id: string;
  workspaceId: string;
  email: string;
  role: WorkspaceRole;
  invitedBy: string | null;
  expiresAt: Date;
  createdAt: Date;
}

/** What a report is about: a short link by its id, or a bio page by its owner's id. */
export interface ReportTarget {
  type: "link" | "bio_page";
  id: string;
}

/** `acted`: the link was deleted or the owner banned. `dismissed`: an administrator saw nothing wrong. */
export type ReportOutcome = "acted" | "dismissed";

export interface NewAbuseReport {
  target: ReportTarget;
  /** The short code or handle. */
  label: string;
  reason: ReportReason;
  details: string | null;
  createdAt: Date;
}

export interface ReportNote {
  id: string;
  reason: ReportReason;
  details: string;
  createdAt: Date;
}

/** Everything still open about one link or page. */
export interface OpenReportCase {
  target: ReportTarget;
  label: string;
  /** Open reports, and closed ones from before. */
  open: number;
  closed: number;
  latestAt: Date;
  /** Most named first. */
  reasons: { reason: ReportReason; count: number }[];
  /** What people wrote, newest first. */
  notes: ReportNote[];
}
