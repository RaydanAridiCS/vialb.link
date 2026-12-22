import { RATE_LIMITS } from "@/lib/constants";
import { appendClickRef } from "@/lib/conversions";
import type { PreviewPageView } from "@/lib/preview-page";
import { hasPixels, optsOutOfTracking, parseConsent, type LinkPixels } from "@/lib/pixels";
import { needsGeo, pickRoute } from "@/lib/routing";
import type { Link } from "@/server/domain/types";
import { GoneError, NotFoundError, RateLimitedError, ValidationError } from "@/server/errors";
import { utcDay, randomToken, splitBucket, visitorHash } from "@/server/lib/hashing";
import { isExpired } from "@/server/lib/expiry";
import type { DailySaltProvider } from "@/server/lib/daily-salt";
import { renderPreviewHtml } from "@/server/lib/html";
import { forwardQuery } from "@/server/lib/query";
import { shareMetaOf } from "@/server/lib/share-text";
import { detectPlatform, isAnyBot } from "@/server/lib/user-agent";
import type { GeoResolver } from "@/server/ports/geo-resolver";
import type { Clock } from "@/server/ports/clock";
import type { PasswordHasher } from "@/server/ports/password-hasher";
import type { RateLimiter } from "@/server/ports/rate-limiter";
import type { ILinkRepository } from "@/server/repositories/link.repository";
import { toPreviewPageDto } from "./dto";
import { linkBaseUrl, type DomainService } from "./domain.service";
import type { LinkPreviewService } from "./link-preview.service";
import type { WebhookService } from "./webhook.service";

export type RedirectDecision =
  | { kind: "not_found" }
  | { kind: "gone"; reason: "disabled" | "expired" | "limit" }
  | { kind: "preview"; linkId: string; html: string }
  | { kind: "password" }
  | {
      kind: "redirect";
      linkId: string;
      destination: string;
      routedBy: string | null;
      /** The `vclid` added to `destination`, stored with the click; `null` unless the link tracks conversions. */
      clickRef: string | null;
    }
  /** The link asks for a preview: show the destination and a Continue button instead of redirecting. */
  | {
      kind: "interstitial";
      linkId: string;
      destination: string;
      routedBy: string | null;
      clickRef: string | null;
      /** The owner's own content for that page. */
      page: PreviewPageView | null;
    }
  /** The link has retargeting pixels: show the consent page, which forwards to `destination`. */
  | {
      kind: "pixel";
      linkId: string;
      destination: string;
      routedBy: string | null;
      clickRef: string | null;
      pixels: LinkPixels;
      /** `granted` when the visitor already agreed; the page then loads tags without asking again. */
      consent: "ask" | "granted";
    };

export interface RedirectRequest {
  code: string;
  /**
   * Set when the request came in on a custom domain: only links on that domain answer there. This site's own
   * address answers every link, also those on a custom domain.
   */
  domainId?: string;
  userAgent: string | null;
  searchParams: URLSearchParams;
  /** Client IP and request headers, only used to find the visitor's country for routing rules. */
  ip?: string | null;
  headers?: Headers;
}

export interface UnlockRequest {
  code: string;
  password: string;
  ip: string | null;
  searchParams?: URLSearchParams;
  userAgent?: string | null;
  headers?: Headers;
}

export interface RedirectServiceDeps {
  links: ILinkRepository;
  clock: Clock;
  hasher: PasswordHasher;
  limiter: RateLimiter;
  siteName: string;
  siteUrl: string;
  forwardQueryParams: boolean;
  /** What the pages behind links say about themselves. Without it shared links only use their own words. */
  previews?: Pick<LinkPreviewService, "forApps">;
  /** Needed only for country routing rules; without it those rules never match. */
  geo?: GeoResolver;
  /** Whether the instance lets links use pixels right now. Without it pixels are off. */
  pixelsEnabled?: () => Promise<boolean>;
  /**
   * The daily salt, used to give each visitor a stable A/B bucket for the day. Without it (or without a client
   * address) visitors are assigned at random.
   */
  salts?: DailySaltProvider;
  /** 0 up to (not including) 1; replaced in tests to make random assignment predictable. */
  random?: () => number;
  /** Names custom domains, so a shared link's preview shows the address that was shared. */
  domains?: Pick<DomainService, "hostnames">;
  /** Hears every counted click (webhooks for click milestones and limits). Never throws. */
  events?: Pick<WebhookService, "linkAccessed">;
}

/**
 * The hot path. Decides what `GET /[code]` returns, in this exact order:
 * not found → disabled → expired → preview bot (OG page, no access consumed)
 * → password → atomic access-limit consume → smart routing → redirect (or the pixel page, when the
 * link has retargeting pixels and the visitor has not opted out).
 */
export class RedirectService {
  private dummyHash: Promise<string> | null = null;

  constructor(private readonly deps: RedirectServiceDeps) {}

  async resolve(request: RedirectRequest): Promise<RedirectDecision> {
    const link = await this.find(request.code, request.domainId);
    if (!link) return { kind: "not_found" };
    if (!link.isEnabled) return { kind: "gone", reason: "disabled" };
    if (isExpired(link.expiresAt, this.deps.clock.now())) return { kind: "gone", reason: "expired" };

    if (isAnyBot(request.userAgent)) {
      const [destination, baseUrl] = await Promise.all([
        this.deps.previews?.forApps(link),
        linkBaseUrl(this.deps.domains, this.deps.siteUrl, link),
      ]);
      const site = { name: this.deps.siteName, url: this.deps.siteUrl };
      return {
        kind: "preview",
        linkId: link.id,
        html: renderPreviewHtml(shareMetaOf(link, destination ?? null, site, baseUrl)),
      };
    }

    if (link.passwordHash !== null) return { kind: "password" };

    const consumed = await this.deps.links.consumeAccess(link.id);
    if (consumed === null) return { kind: "gone", reason: "limit" };
    await this.deps.events?.linkAccessed(link, consumed.clickCount);
    const { destination, routedBy } = await this.route(link, consumed.destinationUrl, {
      userAgent: request.userAgent,
      ip: request.ip ?? null,
      headers: request.headers,
    });
    const target = this.deps.forwardQueryParams
      ? forwardQuery(destination, request.searchParams)
      : destination;
    const { destination: finalTarget, clickRef } = this.withClickRef(link, target);
    if (link.previewInterstitial && /^https?:\/\//i.test(finalTarget)) {
      return {
        kind: "interstitial",
        linkId: link.id,
        destination: finalTarget,
        routedBy,
        clickRef,
        page: toPreviewPageDto(link),
      };
    }
    const pixel = await this.pixelStep(link, finalTarget, request.headers);
    if (pixel) {
      return { kind: "pixel", linkId: link.id, destination: finalTarget, routedBy, clickRef, ...pixel };
    }
    return { kind: "redirect", linkId: link.id, destination: finalTarget, routedBy, clickRef };
  }

  /**
   * Links that track conversions hand the destination a fresh random id (`vclid`). It is derived from
   * nothing about the visitor, and only real redirects get one (bots and previews never reach this point).
   */
  private withClickRef(link: Link, destination: string): { destination: string; clickRef: string | null } {
    if (!link.conversionsEnabled || !/^https?:\/\//i.test(destination))
      return { destination, clickRef: null };
    const clickRef = randomToken(12);
    return { destination: appendClickRef(destination, clickRef), clickRef };
  }

  /**
   * Decides whether a visitor goes through the pixel page. Not when the instance has pixels off, the
   * link has none, the visitor signals they do not want tracking, or they already said no.
   */
  private async pixelStep(
    link: Link,
    target: string,
    headers: Headers | undefined,
  ): Promise<{ pixels: LinkPixels; consent: "ask" | "granted" } | null> {
    if (!hasPixels(link.pixels) || !/^https?:\/\//i.test(target)) return null;
    if (optsOutOfTracking(headers)) return null;
    if (!(await this.deps.pixelsEnabled?.())) return null;
    const consent = parseConsent(headers?.get("cookie"));
    if (consent === "denied") return null;
    return { pixels: link.pixels, consent: consent === "granted" ? "granted" : "ask" };
  }

  /**
   * Smart routing: the first rule matching the visitor's device and country replaces the normal
   * destination. Links without rules skip this entirely, and the country lookup (local, no network)
   * only runs when some rule asks for one. Anything unknown simply falls through to the default.
   */
  private async route(
    link: Link,
    defaultDestination: string,
    visitor: { userAgent: string | null; ip: string | null; headers?: Headers },
  ): Promise<{ destination: string; routedBy: string | null }> {
    if (link.routingRules.length === 0) return { destination: defaultDestination, routedBy: null };

    let country: string | null = null;
    if (needsGeo(link.routingRules) && this.deps.geo) {
      try {
        country = (await this.deps.geo.resolve({ ip: visitor.ip, headers: visitor.headers ?? new Headers() }))
          .country;
      } catch {
        // A failing lookup must never break the redirect.
      }
    }
    const bucket = await this.bucketFor(link, visitor);
    const match = pickRoute(link.routingRules, {
      platform: detectPlatform(visitor.userAgent),
      country,
      bucket,
    });
    return match
      ? { destination: match.url, routedBy: match.label }
      : { destination: defaultDestination, routedBy: "default" };
  }

  /**
   * Chooses the A/B bucket (0-99) function for this visitor. A known address gets a stable bucket for the UTC day
   * (hash of address, browser and the day's salt, then link and rule), so a returning visitor sees the same
   * variant without any cookie. Without an address it falls back to a random draw.
   */
  private async bucketFor(
    link: Link,
    visitor: { userAgent: string | null; ip: string | null },
  ): Promise<((ruleIndex: number) => number) | undefined> {
    if (!link.routingRules.some((rule) => (rule.variants?.length ?? 0) > 0)) return undefined;
    const random = this.deps.random ?? Math.random;
    if (visitor.ip === null || !this.deps.salts) {
      return () => Math.min(99, Math.floor(random() * 100));
    }
    const salt = await this.deps.salts.forDay(utcDay(this.deps.clock.now()));
    const key = visitorHash(visitor.ip, visitor.userAgent, salt);
    return (ruleIndex) => splitBucket(key, link.id, ruleIndex);
  }

  /**
   * Side-effect-free answer for HEAD requests (link checkers must not consume access): 200 for a link that works,
   * 410 for one that is disabled, expired or out of visits, 404 for one that does not exist.
   */
  async headStatus(code: string, domainId?: string): Promise<200 | 404 | 410> {
    const link = await this.find(code, domainId);
    if (!link) return 404;
    if (!link.isEnabled || isExpired(link.expiresAt, this.deps.clock.now())) return 410;
    if (link.maxClicks !== null && link.clickCount >= link.maxClicks) return 410;
    return 200;
  }

  /** The link behind a code, as seen from `domainId` (a custom domain) or from this site (`undefined`). */
  private async find(code: string, domainId: string | undefined): Promise<Link | null> {
    const link = await this.deps.links.findByCode(code);
    if (!link) return null;
    if (domainId !== undefined && link.domainId !== domainId) return null;
    return link;
  }

  /** Whether a link exists and is password protected (for the password page). */
  async describeProtected(code: string): Promise<"protected" | "unprotected" | "missing"> {
    const link = await this.deps.links.findByCode(code);
    if (!link) return "missing";
    return link.passwordHash ? "protected" : "unprotected";
  }

  /** Password page submit. Generic errors only; rate limited per (IP, code) and per code. */
  async unlock(request: UnlockRequest): Promise<{
    linkId: string;
    destination: string;
    routedBy: string | null;
    clickRef: string | null;
    /** Set when the link asks for a preview: show the destination (and any warning) instead of redirecting. */
    preview: { page: PreviewPageView | null } | null;
  }> {
    await this.limit(`pw:ip:${request.ip ?? "unknown"}:${request.code}`, RATE_LIMITS.passwordPerIpCode);
    await this.limit(`pw:code:${request.code}`, RATE_LIMITS.passwordPerCode);

    const link = await this.deps.links.findByCode(request.code);
    if (!link || link.passwordHash === null) {
      // Spend comparable time so response timing doesn't reveal which codes exist.
      await this.deps.hasher.verify(await this.getDummyHash(), request.password);
      throw new NotFoundError("Link not found");
    }
    if (!link.isEnabled) throw new GoneError("disabled");
    if (isExpired(link.expiresAt, this.deps.clock.now())) throw new GoneError("expired");

    const verification = await this.deps.hasher.verify(link.passwordHash, request.password);
    if (!verification.valid) throw new ValidationError("Incorrect password", { field: "password" });
    if (verification.needsRehash) {
      await this.deps.links.update(link.id, { passwordHash: await this.deps.hasher.hash(request.password) });
    }

    const consumed = await this.deps.links.consumeAccess(link.id);
    if (consumed === null) throw new GoneError("limit");
    await this.deps.events?.linkAccessed(link, consumed.clickCount);
    const { destination, routedBy } = await this.route(link, consumed.destinationUrl, {
      userAgent: request.userAgent ?? null,
      ip: request.ip,
      headers: request.headers,
    });
    const target =
      this.deps.forwardQueryParams && request.searchParams
        ? forwardQuery(destination, request.searchParams)
        : destination;
    const tracked = this.withClickRef(link, target);
    const preview =
      link.previewInterstitial && /^https?:\/\//i.test(tracked.destination)
        ? { page: toPreviewPageDto(link) }
        : null;
    return { linkId: link.id, ...tracked, routedBy, preview };
  }

  private async limit(key: string, rule: { limit: number; windowMs: number }) {
    const result = await this.deps.limiter.consume(key, rule.limit, rule.windowMs);
    if (!result.allowed) {
      throw new RateLimitedError(Math.max(1, Math.ceil((result.resetAt - Date.now()) / 1000)));
    }
  }

  private getDummyHash(): Promise<string> {
    this.dummyHash ??= this.deps.hasher.hash("timing-equalizer-not-a-real-password");
    return this.dummyHash;
  }
}
