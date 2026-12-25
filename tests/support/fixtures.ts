import { MemoryRateLimiter } from "@/server/adapters/rate-limiters";
import { NoopCaptchaVerifier, NoopUrlSafetyChecker } from "@/server/adapters/external-checks";
import type { WorkspaceRole } from "@/lib/permissions";
import type { Actor } from "@/server/domain/types";
import type { CaptchaVerifier } from "@/server/ports/captcha-verifier";
import type { Clock } from "@/server/ports/clock";
import type { CodeGenerator } from "@/server/ports/code-generator";
import type { DnsResolver } from "@/server/ports/dns-resolver";
import type { GeoResolver } from "@/server/ports/geo-resolver";
import type { ImageProcessor } from "@/server/ports/image-processor";
import type { Mailer, MailMessage } from "@/server/ports/mailer";
import type { PageRead, PageReader } from "@/server/ports/page-reader";
import type { PasswordHasher } from "@/server/ports/password-hasher";
import type { ProbeResult, UrlProbe } from "@/server/ports/url-probe";
import type { UrlSafetyChecker } from "@/server/ports/url-safety-checker";
import type { WebhookRequest, WebhookResponse, WebhookSender } from "@/server/ports/webhook-sender";
import { AesSecretBox } from "@/server/adapters/secret-box";
import { InMemoryWebhookRepository } from "@/server/repositories/in-memory/webhook.repository.memory";
import { WebhookService } from "@/server/services/webhook.service";
import { InMemoryAbuseReportRepository } from "@/server/repositories/in-memory/abuse-report.repository.memory";
import { InMemoryAdminLogRepository } from "@/server/repositories/in-memory/admin-log.repository.memory";
import { InMemoryBioRepository } from "@/server/repositories/in-memory/bio.repository.memory";
import { InMemoryConversionRepository } from "@/server/repositories/in-memory/conversion.repository.memory";
import { InMemoryDomainRepository } from "@/server/repositories/in-memory/domain.repository.memory";
import { InMemoryFolderRepository } from "@/server/repositories/in-memory/folder.repository.memory";
import { InMemoryJobRepository } from "@/server/repositories/in-memory/job.repository.memory";
import {
  InMemoryEmailDeliveryRepository,
  InMemoryUserPreferencesRepository,
} from "@/server/repositories/in-memory/reports.repositories.memory";
import { InMemoryLinkHealthRepository } from "@/server/repositories/in-memory/link-health.repository.memory";
import { InMemoryLinkPreviewRepository } from "@/server/repositories/in-memory/link-preview.repository.memory";
import { InMemoryLinkRepository } from "@/server/repositories/in-memory/link.repository.memory";
import { InMemoryBioSubscriberRepository } from "@/server/repositories/in-memory/bio-subscriber.repository.memory";
import { InMemoryBioViewRepository } from "@/server/repositories/in-memory/bio-view.repository.memory";
import { InMemoryMediaRepository } from "@/server/repositories/in-memory/media.repository.memory";
import { InMemoryWorkspaceRepository } from "@/server/repositories/in-memory/workspace.repository.memory";
import {
  InMemoryApiKeyRepository,
  InMemoryClickRepository,
  InMemorySettingsRepository,
  InMemoryUserRepository,
} from "@/server/repositories/in-memory/other.repositories.memory";
import { AbuseService } from "@/server/services/abuse.service";
import { AbuseReportService } from "@/server/services/abuse-report.service";
import { AdminGateService } from "@/server/services/admin-gate.service";
import { AdminService } from "@/server/services/admin.service";
import { AnalyticsService } from "@/server/services/analytics.service";
import { BioService } from "@/server/services/bio.service";
import { DomainService } from "@/server/services/domain.service";
import { FolderService } from "@/server/services/folder.service";
import { HealthMonitorService, type HealthMonitorDeps } from "@/server/services/health-monitor.service";
import { CardService } from "@/server/services/card.service";
import { ApiKeyService } from "@/server/services/api-key.service";
import { LinkService } from "@/server/services/link.service";
import { LinkPreviewService } from "@/server/services/link-preview.service";
import { MediaService } from "@/server/services/media.service";
import { QrService } from "@/server/services/qr.service";
import { ConversionService } from "@/server/services/conversion.service";
import { ReportService } from "@/server/services/report.service";
import { BioAudienceService } from "@/server/services/bio-audience.service";
import { BioInsightsService } from "@/server/services/bio-insights.service";
import { RetentionService } from "@/server/services/retention.service";
import { RedirectService } from "@/server/services/redirect.service";
import { SettingsService } from "@/server/services/settings.service";
import { WorkspaceService } from "@/server/services/workspace.service";
import { logger } from "@/lib/logger";
import { DailySaltProvider } from "@/server/lib/daily-salt";

export class FakeClock implements Clock {
  constructor(public current = new Date("2026-06-01T12:00:00Z")) {}
  now(): Date {
    return new Date(this.current);
  }
  advance(ms: number) {
    this.current = new Date(this.current.getTime() + ms);
  }
}

/** Deterministic code generator; returns queued codes first, then counters. */
export class SequenceCodeGenerator implements CodeGenerator {
  readonly queue: string[] = [];
  readonly lengths: number[] = [];
  private n = 0;
  generate(length: number): string {
    this.lengths.push(length);
    return this.queue.shift() ?? `g${String(this.n++).padStart(length - 1, "0")}`;
  }
}

/** Fast fake hasher ("plain:<pw>"); `legacy:` hashes report needsRehash like bcrypt. */
export class FakeHasher implements PasswordHasher {
  async hash(plain: string) {
    return `plain:${plain}`;
  }
  async verify(hash: string, plain: string) {
    if (hash.startsWith("legacy:")) {
      const valid = hash === `legacy:${plain}`;
      return { valid, needsRehash: valid };
    }
    return { valid: hash === `plain:${plain}`, needsRehash: false };
  }
}

export const SITE_URL = "https://sho.rt";
/** Where custom domains point in tests (`CUSTOM_DOMAINS_TARGET`). */
export const DOMAINS_TARGET = "domains.sho.rt";

/** Scripted DNS: names without records have none. `down` makes every lookup fail like a dead name server. */
export class FakeDns implements DnsResolver {
  readonly txtRecords = new Map<string, string[]>();
  readonly cnames = new Map<string, string[]>();
  readonly addresses = new Map<string, string[]>();
  down = false;
  async txt(name: string): Promise<string[]> {
    if (this.down) throw Object.assign(new Error("queryTxt ETIMEOUT"), { code: "ETIMEOUT" });
    return this.txtRecords.get(name) ?? [];
  }
  async target(name: string): Promise<{ cnames: string[]; addresses: string[] }> {
    if (this.down) throw Object.assign(new Error("query ETIMEOUT"), { code: "ETIMEOUT" });
    return { cnames: this.cnames.get(name) ?? [], addresses: this.addresses.get(name) ?? [] };
  }
}

/** Records every webhook request; answers with `next` (default: 200) or with what `respond` returns. */
export class FakeWebhookSender implements WebhookSender {
  readonly sent: WebhookRequest[] = [];
  respond: (request: WebhookRequest) => WebhookResponse = () => ({ ok: true, status: 200, error: null });
  async send(request: WebhookRequest): Promise<WebhookResponse> {
    this.sent.push(request);
    return this.respond(request);
  }
  /** The parsed bodies of everything sent, in order. */
  bodies(): { type: string; timestamp: string; data: Record<string, unknown> }[] {
    return this.sent.map((request) => JSON.parse(request.body));
  }
}

/** The key webhook secrets are sealed with in tests. */
export const TEST_INSTANCE_KEY = "test-instance-key-test-instance-key";

/** Narrows a possibly-missing value in tests without a non-null assertion. */
export function defined<T>(value: T | null | undefined, what = "value"): T {
  if (value === null || value === undefined) throw new Error(`Expected ${what} to be present`);
  return value;
}

const OK_PROBE: ProbeResult = { ok: true, status: 200, reason: null, finalUrl: null };

/** Scripted URL probe: answers per URL (default: healthy) and records every call. */
export class FakeUrlProbe implements UrlProbe {
  readonly calls: string[] = [];
  readonly results = new Map<string, ProbeResult>();
  async probe(url: string): Promise<ProbeResult> {
    this.calls.push(url);
    return this.results.get(url) ?? OK_PROBE;
  }
  fail(url: string, reason: NonNullable<ProbeResult["reason"]>, status: number | null = null) {
    this.results.set(url, { ok: false, status, reason, finalUrl: url });
  }
  heal(url: string) {
    this.results.delete(url);
  }
}

/** Scripted web pages: an address without one does not answer. Records every read. */
export class FakePageReader implements PageReader {
  readonly calls: string[] = [];
  private readonly pages = new Map<string, PageRead | Promise<PageRead>>();
  async read(url: string): Promise<PageRead> {
    this.calls.push(url);
    return (await this.pages.get(url)) ?? { ok: false };
  }
  says(url: string, meta: Partial<Extract<PageRead, { ok: true }>["meta"]>) {
    const nothing = { title: null, description: null, imageUrl: null, imageWidth: null, imageHeight: null };
    this.pages.set(url, { ok: true, meta: { ...nothing, ...meta } });
  }
  /** Answers when `read` settles. */
  waits(url: string, read: Promise<PageRead>) {
    this.pages.set(url, read);
  }
  silences(url: string) {
    this.pages.delete(url);
  }
}

/** Captures outgoing mail instead of sending it. */
export class FakeMailer implements Mailer {
  readonly sent: MailMessage[] = [];
  failNext = false;
  constructor(public isConfigured = true) {}
  async send(message: MailMessage): Promise<void> {
    if (this.failNext) {
      this.failNext = false;
      throw new Error("Email provider down");
    }
    this.sent.push(message);
  }
}

/** Keeps the bytes as they are and reports a fixed size, so service tests need no native code. */
export class FakeImageProcessor implements ImageProcessor {
  readonly calls: string[] = [];
  async process(input: Uint8Array, purpose: string) {
    this.calls.push(purpose);
    return { data: input, contentType: "image/webp" as const, width: 40, height: 30 };
  }
}

/** A signed-in actor acting in their own workspace (`ws-<name>`), where they are the owner. */
export function userActor(
  userId: string,
  role: "user" | "admin" = "user",
  workspace: { id: string; role: WorkspaceRole } = { id: `ws-${userId}`, role: "owner" },
): Extract<Actor, { kind: "user" }> {
  return { kind: "user", userId, role, workspace };
}

export const users = {
  alice: userActor("alice"),
  bob: userActor("bob"),
  admin: userActor("root", "admin"),
  anon: { kind: "anonymous", ip: "203.0.113.7" } as Actor,
};

export interface FixtureOptions {
  allowAnonymousLinks?: boolean;
  blockedDomains?: string[];
  safety?: UrlSafetyChecker;
  captcha?: CaptchaVerifier;
  geo?: GeoResolver;
  forwardQueryParams?: boolean;
  pixelsEnabled?: boolean;
  healthMonitorEnabled?: boolean;
  weeklyReportEnabled?: boolean;
  clickRetentionDays?: number;
  requireAdmin2fa?: boolean;
  adminEmergencyOff?: boolean;
  conversionWindowDays?: number;
  /** Replaces the random draw used when a visitor has no address (A/B splits). */
  random?: () => number;
  healthFailureThreshold?: number;
  /** Batch size, concurrency and per-host pacing of the health monitor (defaults: no pacing). */
  healthPacing?: Partial<Pick<HealthMonitorDeps, "batchSize" | "concurrency" | "hostGapMs" | "sleep">>;
  /** `false` behaves like an instance with `DESTINATION_PREVIEWS=false`. */
  destinationPreviews?: boolean;
  /** `false` behaves like an instance without email delivery. */
  mailConfigured?: boolean;
  /** `false` behaves like an instance without `CUSTOM_DOMAINS_TARGET`. */
  customDomains?: boolean;
  /** `true` behaves like `WEBHOOKS_ALLOW_PRIVATE_TARGETS=true`. */
  webhooksAllowPrivate?: boolean;
}

export function buildFixture(options: FixtureOptions = {}) {
  const clock = new FakeClock();
  const linkRepo = new InMemoryLinkRepository(() => clock.now());
  const healthRepo = new InMemoryLinkHealthRepository(linkRepo);
  const folderRepo = new InMemoryFolderRepository(linkRepo, () => clock.now());
  const domainRepo = new InMemoryDomainRepository(linkRepo, () => clock.now());
  const dns = new FakeDns();
  const bioRepo = new InMemoryBioRepository(() => clock.now());
  const bioViewRepo = new InMemoryBioViewRepository();
  const mediaRepo = new InMemoryMediaRepository(linkRepo, bioRepo, () => clock.now());
  const images = new FakeImageProcessor();
  const jobRepo = new InMemoryJobRepository();
  const preferencesRepo = new InMemoryUserPreferencesRepository();
  const deliveryRepo = new InMemoryEmailDeliveryRepository();
  const probe = new FakeUrlProbe();
  const clickRepo = new InMemoryClickRepository(linkRepo);
  const conversionRepo = new InMemoryConversionRepository(clickRepo, linkRepo);
  const settingsRepo = new InMemorySettingsRepository();
  const userRepo = new InMemoryUserRepository();
  const adminLogRepo = new InMemoryAdminLogRepository(userRepo);
  const apiKeyRepo = new InMemoryApiKeyRepository();
  const workspaceRepo = new InMemoryWorkspaceRepository(userRepo, () => clock.now());
  // The shared test actors already carry `ws-<name>`; give those workspaces a real record.
  for (const name of ["alice", "bob", "root"]) workspaceRepo.seedPersonal(name, `ws-${name}`);
  const mailer = new FakeMailer(options.mailConfigured ?? true);
  const limiter = new MemoryRateLimiter(() => clock.now().getTime());
  const codes = new SequenceCodeGenerator();
  const hasher = new FakeHasher();
  const salts = new DailySaltProvider(settingsRepo);
  const geo = options.geo ?? { resolve: async () => ({ country: "FR", region: null, city: "Paris" }) };
  const settings = new SettingsService(
    settingsRepo,
    {
      allowAnonymousLinks: options.allowAnonymousLinks ?? false,
      allowSignups: true,
      anonLinkTtlHours: 24,
      blockedDomains: options.blockedDomains ?? [],
      blockedNames: [],
      allowedNames: [],
      pixelsEnabled: options.pixelsEnabled ?? false,
      healthMonitorEnabled: options.healthMonitorEnabled ?? false,
      weeklyReportEnabled: options.weeklyReportEnabled ?? false,
      reportSendDay: 1,
      reportSendHourUtc: 8,
      clickRetentionDays: options.clickRetentionDays ?? 0,
      requireAdmin2fa: options.requireAdmin2fa ?? false,
      branding: {},
    },
    () => clock.now().getTime(),
  );
  const abuse = new AbuseService({
    settings,
    limiter,
    siteHost: "sho.rt",
    safety: options.safety ?? new NoopUrlSafetyChecker(),
    captcha: options.captcha ?? new NoopCaptchaVerifier(),
  });
  const domains = new DomainService({
    domains: domainRepo,
    dns,
    clock,
    abuse,
    target: options.customDomains === false ? null : DOMAINS_TARGET,
    siteHosts: ["sho.rt"],
    cacheMs: 0,
  });
  const webhookRepo = new InMemoryWebhookRepository(() => clock.now());
  const webhookSender = new FakeWebhookSender();
  const webhooks = new WebhookService({
    webhooks: webhookRepo,
    links: linkRepo,
    sender: webhookSender,
    box: new AesSecretBox(TEST_INSTANCE_KEY, "webhook-signing-secret"),
    clock,
    abuse,
    logger,
    siteUrl: SITE_URL,
    domains,
    allowPrivateTargets: options.webhooksAllowPrivate ?? false,
    cacheMs: 0,
  });
  const links = new LinkService({
    links: linkRepo,
    clock,
    codes,
    hasher,
    abuse,
    settings,
    siteUrl: SITE_URL,
    ipPepper: "pepper",
    health: healthRepo,
    folders: folderRepo,
    workspaces: workspaceRepo,
    media: mediaRepo,
    adminLog: adminLogRepo,
    domains,
  });
  const previewRepo = new InMemoryLinkPreviewRepository(linkRepo);
  const pages = new FakePageReader();
  const linkPreviews = new LinkPreviewService({
    previews: previewRepo,
    reader: pages,
    links,
    linkRepo,
    abuse,
    clock,
    logger,
    enabled: options.destinationPreviews ?? true,
    patienceMs: 20,
  });
  const redirect = new RedirectService({
    links: linkRepo,
    previews: linkPreviews,
    clock,
    hasher,
    limiter,
    siteName: "Vialb",
    siteUrl: SITE_URL,
    forwardQueryParams: options.forwardQueryParams ?? true,
    geo: options.geo,
    pixelsEnabled: async () => (await settings.get()).pixelsEnabled,
    salts,
    random: options.random,
    domains,
    events: webhooks,
  });
  const analytics = new AnalyticsService({
    clicks: clickRepo,
    links,
    settingsRepo,
    geo,
    clock,
    logger,
    limiter,
    salts,
    conversions: conversionRepo,
  });
  const conversions = new ConversionService({
    conversions: conversionRepo,
    limiter,
    clock,
    logger,
    windowDays: options.conversionWindowDays ?? 30,
  });
  const workspaces = new WorkspaceService({
    workspaces: workspaceRepo,
    users: userRepo,
    mailer,
    abuse,
    clock,
    siteUrl: SITE_URL,
    siteName: "Vialb",
  });
  const safetyChecker = options.safety ?? new NoopUrlSafetyChecker();
  const healthMonitor = new HealthMonitorService({
    health: healthRepo,
    links,
    probe,
    safety: safetyChecker,
    abuse,
    settings,
    clock,
    logger,
    policy: {
      failureThreshold: options.healthFailureThreshold ?? 3,
      intervalMs: 24 * 3_600_000,
      retryMs: 3_600_000,
    },
    events: webhooks,
    hostGapMs: 0,
    sleep: async () => {},
    ...options.healthPacing,
  });
  const reports = new ReportService({
    clicks: clickRepo,
    workspaces: workspaceRepo,
    users: userRepo,
    preferences: preferencesRepo,
    deliveries: deliveryRepo,
    health: healthRepo,
    abuse,
    mailer,
    settings,
    clock,
    logger,
    siteUrl: SITE_URL,
    siteName: "Vialb",
  });
  const retention = new RetentionService({
    clicks: clickRepo,
    views: bioViewRepo,
    settingsRepo,
    settings,
    clock,
    logger,
    sleep: async () => {},
  });
  /** A person acting in a workspace they belong to, resolved the way a request does it. */
  const actAs = async (userId: string, workspaceId?: string, role: "user" | "admin" = "user") =>
    userActor(userId, role, await workspaces.resolveAccess(userId, workspaceId));
  const bio = new BioService({
    settings,
    bio: bioRepo,
    media: mediaRepo,
    links,
    linkRepo,
    users: userRepo,
    abuse,
    clock,
    siteUrl: SITE_URL,
    personalWorkspaceId: (userId) => workspaces.personalWorkspaceId(userId),
  });
  const bioSubscriberRepo = new InMemoryBioSubscriberRepository();
  const abuseReportRepo = new InMemoryAbuseReportRepository();
  const media = new MediaService({
    media: mediaRepo,
    users: userRepo,
    images,
    abuse,
    clock,
    personalWorkspaceId: (userId) => workspaces.personalWorkspaceId(userId),
  });

  return {
    clock,
    workspaceRepo,
    workspaces,
    mailer,
    actAs,
    linkRepo,
    healthRepo,
    healthMonitor,
    reports,
    retention,
    adminGate: new AdminGateService({
      settings,
      users: userRepo,
      emergencyOff: options.adminEmergencyOff ?? false,
    }),
    folders: new FolderService({ folders: folderRepo }),
    folderRepo,
    domains,
    domainRepo,
    dns,
    webhooks,
    webhookRepo,
    webhookSender,
    mediaRepo,
    images,
    media,
    conversions,
    conversionRepo,
    preferencesRepo,
    deliveryRepo,
    jobRepo,
    probe,
    clickRepo,
    bioRepo,
    bioViewRepo,
    settingsRepo,
    userRepo,
    apiKeyRepo,
    limiter,
    codes,
    hasher,
    settings,
    abuse,
    links,
    linkPreviews,
    previewRepo,
    pages,
    redirect,
    analytics,
    bio,
    bioSubscriberRepo,
    bioAudience: new BioAudienceService({
      bio: bioRepo,
      pages: bio,
      subscribers: bioSubscriberRepo,
      abuse,
      clock,
    }),
    bioInsights: new BioInsightsService({
      bio: bioRepo,
      views: bioViewRepo,
      clicks: clickRepo,
      geo,
      salts,
      clock,
      logger,
    }),
    card: new CardService({ linkRepo, siteUrl: SITE_URL, clock, previews: linkPreviews, media, domains }),
    qr: new QrService({ links, linkRepo, siteUrl: SITE_URL, media, domains }),
    apiKeys: new ApiKeyService({ apiKeys: apiKeyRepo, users: userRepo, workspaces: workspaceRepo, clock }),
    adminLogRepo,
    abuseReportRepo,
    abuseReports: new AbuseReportService({
      reports: abuseReportRepo,
      links: linkRepo,
      linkService: links,
      bio: bioRepo,
      users: userRepo,
      adminLog: adminLogRepo,
      abuse,
      limiter,
      domains,
      siteHosts: ["sho.rt"],
      clock,
    }),
    admin: new AdminService({
      users: userRepo,
      links: linkRepo,
      clicks: clickRepo,
      bio: bioRepo,
      log: adminLogRepo,
      clock,
    }),
  };
}
