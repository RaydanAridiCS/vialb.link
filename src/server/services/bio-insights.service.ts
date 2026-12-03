import type { BioInsightsRange } from "@/lib/constants";
import type { Logger } from "@/lib/logger";
import type { Actor, Bucket, DimensionCount, TimeRange } from "@/server/domain/types";
import type { DailySaltProvider } from "@/server/lib/daily-salt";
import { utcDay, visitorHash } from "@/server/lib/hashing";
import { parseReferrer } from "@/server/lib/request";
import { isAnyBot, parseUserAgent } from "@/server/lib/user-agent";
import type { Clock } from "@/server/ports/clock";
import type { GeoResolver } from "@/server/ports/geo-resolver";
import type { IBioRepository } from "@/server/repositories/bio.repository";
import type { IBioViewRepository } from "@/server/repositories/bio-view.repository";
import type { IClickRepository } from "@/server/repositories/click.repository";
import { requireUser } from "./authorization";

const DAY_MS = 86_400_000;
const DAYS: Record<BioInsightsRange, number> = { "24h": 1, "7d": 7, "30d": 30, "90d": 90 };

interface Point {
  bucket: string;
  clicks: number;
}

export interface BioInsightsDto {
  bucket: Bucket;
  views: number;
  /** Counted once per UTC day, like link visitors. */
  visitors: number;
  clicks: number;
  /** Clicks per 100 views, one decimal; `null` without views. */
  clickRate: number | null;
  /** The same numbers for the equally long period before. */
  previous: { views: number; visitors: number; clicks: number };
  viewSeries: Point[];
  clickSeries: Point[];
  /** Links on the page now, most clicked first. */
  links: { id: string; label: string; clicks: number }[];
  referrers: DimensionCount[];
  countries: DimensionCount[];
  devices: DimensionCount[];
}

export interface BioInsightsServiceDeps {
  bio: IBioRepository;
  views: IBioViewRepository;
  clicks: IClickRepository;
  geo: GeoResolver;
  salts: DailySaltProvider;
  clock: Clock;
  logger: Logger;
}

/** A browser fetching the page before anyone asked to see it. */
function isPrefetch(headers: Headers): boolean {
  // The proxy leaves prefetches alone, so a request it has not marked is one of those.
  if (!headers.get("x-nonce")) return true;
  return `${headers.get("sec-purpose") ?? ""} ${headers.get("purpose") ?? ""}`.includes("prefetch");
}

/** How a bio page is doing: who opened it and what they clicked. */
export class BioInsightsService {
  constructor(private readonly deps: BioInsightsServiceDeps) {}

  /**
   * Counts one visit. Called from `after()`, so it never delays the page; every failure is logged and swallowed.
   * The same privacy model as clicks: a daily-salted hash, never the address itself.
   */
  async recordView(input: { handle: string; ip: string | null; headers: Headers }): Promise<void> {
    try {
      const userAgent = input.headers.get("user-agent");
      if (isAnyBot(userAgent) || isPrefetch(input.headers)) return;
      const profile = await this.deps.bio.findProfileByHandle(input.handle);
      if (!profile?.isPublished) return;
      const now = this.deps.clock.now();
      const [salt, geo] = await Promise.all([
        this.deps.salts.forDay(utcDay(now)),
        this.deps.geo.resolve({ ip: input.ip, headers: input.headers }),
      ]);
      await this.deps.views.record({
        userId: profile.userId,
        occurredAt: now,
        visitorHash: visitorHash(input.ip, userAgent, salt),
        country: geo.country,
        referrerHost: parseReferrer(input.headers.get("referer")).host,
        deviceType: parseUserAgent(userAgent).deviceType,
      });
    } catch (error) {
      this.deps.logger.error({ err: error }, "Could not record a bio page view");
    }
  }

  async get(actor: Actor, range: BioInsightsRange): Promise<BioInsightsDto | null> {
    const { userId } = requireUser(actor);
    const { bio, views, clicks, clock } = this.deps;
    if (!(await bio.findProfileByUserId(userId))) return null;

    const now = clock.now();
    const span = DAYS[range] * DAY_MS;
    const bucket: Bucket = range === "24h" ? "hour" : "day";
    const current: TimeRange = { from: new Date(now.getTime() - span), to: now };
    const before: TimeRange = { from: new Date(now.getTime() - 2 * span), to: current.from };

    const links = (await bio.listBlocks(userId)).flatMap((block) =>
      block.linkId ? [{ id: block.linkId, label: block.label }] : [],
    );
    const ids = links.map((link) => link.id);
    const [seen, seenBefore, viewSeries, clickSeries, perLink, perLinkBefore, referrers, countries, devices] =
      await Promise.all([
        views.summary(userId, current),
        views.summary(userId, before),
        views.timeseries(userId, current, bucket),
        clicks.timeseriesOf(ids, current, bucket),
        clicks.countByLink(ids, current),
        clicks.countByLink(ids, before),
        views.top(userId, current, "referrer_host", 10),
        views.top(userId, current, "country", 10),
        views.top(userId, current, "device_type", 6),
      ]);
    const total = (counts: Map<string, number>) => [...counts.values()].reduce((sum, n) => sum + n, 0);
    const clicked = total(perLink);
    const point = (p: { bucket: Date; clicks: number }) => ({
      bucket: p.bucket.toISOString(),
      clicks: p.clicks,
    });
    return {
      bucket,
      ...seen,
      clicks: clicked,
      clickRate: seen.views === 0 ? null : Math.round((clicked / seen.views) * 1000) / 10,
      previous: { ...seenBefore, clicks: total(perLinkBefore) },
      viewSeries: viewSeries.map(point),
      clickSeries: clickSeries.map(point),
      links: links
        .map((link) => ({ ...link, clicks: perLink.get(link.id) ?? 0 }))
        .sort((a, b) => b.clicks - a.clicks),
      referrers,
      countries,
      devices,
    };
  }
}
