import { RATE_LIMITS } from "@/lib/constants";
import { isForbiddenHostname, isPublicAddress } from "@/lib/ip-guard";
import type { Logger } from "@/lib/logger";
import { can } from "@/lib/permissions";
import {
  isWebhookEvent,
  MAX_CLICK_THRESHOLD,
  MAX_CLICK_THRESHOLDS,
  MAX_WEBHOOK_DESCRIPTION_LENGTH,
  MAX_WEBHOOK_URL_LENGTH,
  MAX_WEBHOOKS_PER_WORKSPACE,
  WEBHOOK_EVENTS,
  WEBHOOK_LOG_DAYS,
  WEBHOOK_MAX_ATTEMPTS,
  WEBHOOK_RETRY_DELAYS_MS,
  type WebhookEventType,
  type WebhookPayloadType,
} from "@/lib/webhooks";
import type {
  Actor,
  Link,
  LinkHealth,
  NewWebhookDelivery,
  Webhook,
  WebhookDelivery,
  WebhookDeliveryPatch,
  WebhookPatch,
} from "@/server/domain/types";
import { ForbiddenError, NotFoundError, ValidationError } from "@/server/errors";
import { randomToken } from "@/server/lib/hashing";
import { generateWebhookSecret, webhookHeaders } from "@/server/lib/webhook-signature";
import type { Clock } from "@/server/ports/clock";
import type { SecretBox } from "@/server/ports/secret-box";
import type { WebhookResponse, WebhookSender } from "@/server/ports/webhook-sender";
import type { ILinkRepository } from "@/server/repositories/link.repository";
import type { IWebhookRepository } from "@/server/repositories/webhook.repository";
import type { AbuseService } from "./abuse.service";
import { requireUser, type UserActor } from "./authorization";
import type { DomainService } from "./domain.service";
import { shortUrlFor } from "./dto";

export interface WebhookServiceDeps {
  webhooks: IWebhookRepository;
  links: Pick<ILinkRepository, "findById" | "listExpiredBetween">;
  sender: WebhookSender;
  /** Seals the signing secrets at rest. */
  box: SecretBox;
  clock: Clock;
  abuse: Pick<AbuseService, "enforceRateLimit">;
  logger: Logger;
  siteUrl: string;
  /** Names custom domains, so payloads carry the address a link is shared under. */
  domains?: Pick<DomainService, "hostnames">;
  /** Accepts endpoints on private networks and plain http (intranet deployments, local tests). */
  allowPrivateTargets?: boolean;
  /** How long the list of switched-on endpoints is remembered, in milliseconds. */
  cacheMs?: number;
  /** `false` leaves new events to the scheduler instead of sending them at once. */
  deliverImmediately?: boolean;
  /** Deliveries claimed per round, and sent at the same time. */
  batchSize?: number;
  concurrency?: number;
}

export interface WebhookInput {
  url: string;
  description?: string | null;
  events: readonly string[];
  clickThresholds?: readonly number[];
}

export type WebhookUpdate = Partial<WebhookInput> & { enabled?: boolean };

const ROLE_TOO_LOW = "Only owners and admins of this workspace can manage its webhooks.";
const LEASE_MS = 2 * 60_000;
const DEFAULT_BATCH = 25;
const DEFAULT_CONCURRENCY = 5;
const MAX_ROUNDS = 20;
const EXPIRY_PAGE = 200;
const PRUNE_EVERY_MS = 3_600_000;
const DAY_MS = 24 * 3_600_000;

/**
 * Webhooks: a workspace's owners and admins register https endpoints, and the workspace's link events are POSTed
 * there, signed. Events become rows in an outbox first (once per endpoint, thanks to a dedupe key), are sent at
 * once in the background, and the scheduler retries failures with growing gaps. Payloads describe links only:
 * nothing about the people who clicked them.
 */
export class WebhookService {
  private watcherCache: { until: number; load: Promise<Map<string, Webhook[]>> } | null = null;
  private draining: Promise<void> | null = null;
  private drainAgain = false;
  private lastPruneAt = 0;

  constructor(private readonly deps: WebhookServiceDeps) {}

  // ---- Managing endpoints -------------------------------------------------------------------------------------

  async list(actor: Actor): Promise<Webhook[]> {
    const user = this.requireManager(actor);
    return this.deps.webhooks.list(user.workspace.id);
  }

  /** Adds an endpoint. The signing secret is returned this once; afterwards only rolling it shows a new one. */
  async create(actor: Actor, input: WebhookInput): Promise<{ webhook: Webhook; secret: string }> {
    const user = this.requireManager(actor);
    const clean = this.clean(input);
    if ((await this.deps.webhooks.count(user.workspace.id)) >= MAX_WEBHOOKS_PER_WORKSPACE) {
      throw new ValidationError(`A workspace can have at most ${MAX_WEBHOOKS_PER_WORKSPACE} webhooks`, {
        field: "url",
      });
    }
    const secret = generateWebhookSecret();
    const webhook = await this.deps.webhooks.create({
      workspaceId: user.workspace.id,
      ...clean,
      secretSealed: this.deps.box.seal(secret),
      createdBy: user.userId,
      // Only links that expire from now on: a new endpoint is not sent the workspace's history.
      expiryCheckedAt: this.deps.clock.now(),
    });
    this.forgetWatchers();
    return { webhook, secret };
  }

  async update(actor: Actor, id: string, input: WebhookUpdate): Promise<Webhook> {
    const webhook = await this.managed(actor, id);
    const patch: WebhookPatch = {};
    if (input.url !== undefined) patch.url = this.cleanUrl(input.url);
    if (input.description !== undefined) patch.description = cleanDescription(input.description);
    if (input.events !== undefined) patch.events = cleanEvents(input.events);
    if (input.clickThresholds !== undefined) patch.clickThresholds = cleanThresholds(input.clickThresholds);
    if (input.enabled !== undefined) patch.enabled = input.enabled;
    requireThresholds(patch.events ?? webhook.events, patch.clickThresholds ?? webhook.clickThresholds);

    const now = this.deps.clock.now();
    // Expiry events start from now whenever they are switched on, so an endpoint is never sent a backlog.
    const wantedExpiry = (w: Pick<Webhook, "enabled" | "events">) =>
      w.enabled && w.events.includes("link.expired");
    const after = { enabled: patch.enabled ?? webhook.enabled, events: patch.events ?? webhook.events };
    if (!wantedExpiry(webhook) && wantedExpiry(after)) patch.expiryCheckedAt = now;

    const updated = await this.deps.webhooks.update(webhook.id, patch);
    if (!updated) throw new NotFoundError("Webhook not found");
    if (webhook.enabled && patch.enabled === false) {
      await this.deps.webhooks.failPending(webhook.id, "The endpoint was switched off", now);
    }
    this.forgetWatchers();
    return updated;
  }

  /** Replaces the signing secret. The old one stops working at once. */
  async rollSecret(actor: Actor, id: string): Promise<string> {
    const webhook = await this.managed(actor, id);
    const secret = generateWebhookSecret();
    await this.deps.webhooks.update(webhook.id, { secretSealed: this.deps.box.seal(secret) });
    this.forgetWatchers();
    return secret;
  }

  /** Deletes the endpoint and its delivery log. */
  async remove(actor: Actor, id: string): Promise<void> {
    const webhook = await this.managed(actor, id);
    await this.deps.webhooks.delete(webhook.id);
    this.forgetWatchers();
  }

  /** The endpoint's newest deliveries, newest first. */
  async deliveries(actor: Actor, id: string, limit = 20): Promise<WebhookDelivery[]> {
    const webhook = await this.managed(actor, id);
    return this.deps.webhooks.listDeliveries(webhook.id, Math.min(Math.max(limit, 1), 100));
  }

  /** Sends a `webhook.test` event now and returns how it went. Tests are not retried. */
  async sendTest(actor: Actor, id: string): Promise<WebhookDelivery> {
    const user = requireUser(actor);
    const webhook = await this.managed(actor, id);
    if (!webhook.enabled) throw new ValidationError("Switch the endpoint on before sending a test");
    await this.deps.abuse.enforceRateLimit(`webhook:send:${user.userId}`, RATE_LIMITS.webhookSend);
    const now = this.deps.clock.now();
    const [row] = await this.deps.webhooks.enqueue([
      this.row(webhook.id, "webhook.test", null, now, {
        workspaceId: webhook.workspaceId,
        webhookId: webhook.id,
        message: "This is a test event. Your endpoint is set up.",
      }),
    ]);
    if (!row) throw new NotFoundError("Webhook not found");
    return this.sendNow(row, webhook);
  }

  /** Sends a delivered or failed event again, with the same `webhook-id`, and returns how it went. */
  async resend(actor: Actor, deliveryId: string): Promise<WebhookDelivery> {
    const user = requireUser(actor);
    const original = await this.deps.webhooks.findDelivery(deliveryId);
    if (!original) throw new NotFoundError("Delivery not found");
    const webhook = await this.managed(actor, original.webhookId);
    if (!webhook.enabled) throw new ValidationError("Switch the endpoint on before sending again");
    if (original.status === "pending") throw new ValidationError("This event is still being sent");
    await this.deps.abuse.enforceRateLimit(`webhook:send:${user.userId}`, RATE_LIMITS.webhookSend);
    const [row] = await this.deps.webhooks.enqueue([
      {
        webhookId: webhook.id,
        eventId: original.eventId,
        eventType: original.eventType,
        dedupeKey: null,
        payload: original.payload,
        nextAttemptAt: this.deps.clock.now(),
      },
    ]);
    if (!row) throw new NotFoundError("Webhook not found");
    return this.sendNow(row, webhook);
  }

  // ---- Events -------------------------------------------------------------------------------------------------

  /**
   * Called on every counted click with the link's new count (each count reaches exactly one caller). Sends
   * `link.clicks_reached` at the endpoints' milestones and `link.limit_reached` on the last allowed click.
   * Costs a map lookup when the workspace has no endpoints. Never throws.
   */
  async linkAccessed(link: Link, clickCount: number): Promise<void> {
    try {
      if (!link.workspaceId) return;
      const watchers = await this.watchers(link.workspaceId);
      if (watchers.length === 0) return;
      const milestone = watchers.filter(
        (w) => w.events.includes("link.clicks_reached") && w.clickThresholds.includes(clickCount),
      );
      const limit =
        link.maxClicks !== null && clickCount === link.maxClicks
          ? watchers.filter((w) => w.events.includes("link.limit_reached"))
          : [];
      if (milestone.length === 0 && limit.length === 0) return;

      const now = this.deps.clock.now();
      const data = { workspaceId: link.workspaceId, link: await this.linkData(link, clickCount) };
      await this.add([
        ...milestone.map((w) =>
          this.row(w.id, "link.clicks_reached", `clicks:${link.id}:${clickCount}`, now, {
            ...data,
            threshold: clickCount,
          }),
        ),
        ...limit.map((w) =>
          this.row(w.id, "link.limit_reached", `limit:${link.id}:${clickCount}`, now, data),
        ),
      ]);
    } catch (error) {
      this.deps.logger.warn({ err: error, linkId: link.id }, "Could not queue a webhook");
    }
  }

  /** Called when the health monitor newly marks a link broken. Never throws. */
  async linkBroken(health: LinkHealth): Promise<void> {
    try {
      const link = await this.deps.links.findById(health.linkId);
      if (!link?.workspaceId) return;
      const watchers = (await this.watchers(link.workspaceId)).filter((w) =>
        w.events.includes("link.broken"),
      );
      if (watchers.length === 0) return;
      const now = this.deps.clock.now();
      const flaggedAt = health.flaggedAt ?? now;
      const data = {
        workspaceId: link.workspaceId,
        link: await this.linkData(link),
        check: {
          reason: health.lastReason,
          statusCode: health.lastStatusCode,
          failingUrl: health.failingTarget,
          checkedAt: health.lastCheckedAt?.toISOString() ?? null,
        },
      };
      await this.add(
        watchers.map((w) =>
          this.row(w.id, "link.broken", `broken:${link.id}:${flaggedAt.getTime()}`, now, data),
        ),
      );
    } catch (error) {
      this.deps.logger.warn({ err: error, linkId: health.linkId }, "Could not queue a webhook");
    }
  }

  // ---- Scheduler ----------------------------------------------------------------------------------------------

  /** One scheduler pass: queue expiry events, send whatever is due, and trim the log. Returns a summary. */
  async runDue(): Promise<string> {
    const expired = await this.queueExpired();
    const sent = await this.drain();
    const now = this.deps.clock.now();
    if (now.getTime() - this.lastPruneAt >= PRUNE_EVERY_MS) {
      this.lastPruneAt = now.getTime();
      await this.deps.webhooks.pruneDeliveries(new Date(now.getTime() - WEBHOOK_LOG_DAYS * DAY_MS));
    }
    return `${expired} expiry events queued, ${sent.delivered} delivered, ${sent.retrying} to retry, ${sent.failed} failed`;
  }

  /** Resolves once background sending started by new events is done (tests, graceful shutdown). */
  async idle(): Promise<void> {
    while (this.draining) await this.draining;
  }

  /** Sends due deliveries in rounds until none are left or the round limit is hit. */
  async drain(): Promise<{ delivered: number; retrying: number; failed: number }> {
    const counts = { delivered: 0, retrying: 0, failed: 0 };
    const batchSize = this.deps.batchSize ?? DEFAULT_BATCH;
    for (let round = 0; round < MAX_ROUNDS; round++) {
      const now = this.deps.clock.now();
      const batch = await this.deps.webhooks.claimDue(now, new Date(now.getTime() + LEASE_MS), batchSize);
      if (batch.length === 0) break;
      const endpoints = new Map(
        (await this.deps.webhooks.findManyByIds(batch.map((d) => d.webhookId))).map((w) => [w.id, w]),
      );
      const queue = [...batch];
      const worker = async () => {
        for (let next = queue.shift(); next; next = queue.shift()) {
          const result = await this.attempt(next, endpoints.get(next.webhookId) ?? null);
          if (result.status === "delivered") counts.delivered++;
          else if (result.status === "pending") counts.retrying++;
          else counts.failed++;
        }
      };
      const workers = Math.min(this.deps.concurrency ?? DEFAULT_CONCURRENCY, queue.length);
      await Promise.all(Array.from({ length: workers }, worker));
      if (batch.length < batchSize) break;
    }
    return counts;
  }

  /** Queues `link.expired` for links that expired since each endpoint last looked. */
  private async queueExpired(): Promise<number> {
    const now = this.deps.clock.now();
    const endpoints = (await this.deps.webhooks.listEnabled()).filter((w) =>
      w.events.includes("link.expired"),
    );
    let queued = 0;
    for (const webhook of endpoints) {
      let after = webhook.expiryCheckedAt;
      let afterId: string | undefined;
      for (;;) {
        const page = await this.deps.links.listExpiredBetween(
          webhook.workspaceId,
          after,
          now,
          EXPIRY_PAGE,
          afterId,
        );
        const rows: NewWebhookDelivery[] = [];
        for (const link of page) {
          if (!link.expiresAt) continue;
          rows.push(
            this.row(
              webhook.id,
              "link.expired",
              `expired:${link.id}:${link.expiresAt.getTime()}`,
              link.expiresAt,
              { workspaceId: webhook.workspaceId, link: await this.linkData(link) },
            ),
          );
        }
        queued += (await this.deps.webhooks.enqueue(rows)).length;
        const last = page.at(-1);
        if (page.length < EXPIRY_PAGE || !last?.expiresAt) break;
        after = last.expiresAt;
        afterId = last.id;
      }
      await this.deps.webhooks.update(webhook.id, { expiryCheckedAt: now });
    }
    return queued;
  }

  // ---- Sending ------------------------------------------------------------------------------------------------

  private async sendNow(row: WebhookDelivery, webhook: Webhook): Promise<WebhookDelivery> {
    const now = this.deps.clock.now();
    const claimed = await this.deps.webhooks.claimOne(row.id, now, new Date(now.getTime() + LEASE_MS));
    // Someone else (the scheduler) is already sending it; the log will show how it went.
    if (!claimed) return row;
    return this.attempt(claimed, webhook);
  }

  /** One try at one delivery, and its outcome written back. */
  private async attempt(delivery: WebhookDelivery, webhook: Webhook | null): Promise<WebhookDelivery> {
    const attempts = delivery.attempts + 1;
    let response: WebhookResponse;
    let final = attempts >= WEBHOOK_MAX_ATTEMPTS || delivery.eventType === "webhook.test";
    if (!webhook?.enabled) {
      response = { ok: false, status: null, error: "The endpoint was switched off" };
      final = true;
    } else {
      const secret = this.deps.box.open(webhook.secretSealed);
      if (secret === null) {
        response = {
          ok: false,
          status: null,
          error: "The signing secret can no longer be read. Roll the secret.",
        };
      } else {
        const timestamp = Math.floor(this.deps.clock.now().getTime() / 1000);
        try {
          response = await this.deps.sender.send({
            url: webhook.url,
            body: delivery.payload,
            headers: webhookHeaders(secret, delivery.eventId, timestamp, delivery.payload),
          });
        } catch (error) {
          this.deps.logger.warn({ err: error, webhookId: webhook.id }, "Webhook send crashed");
          response = { ok: false, status: null, error: "The request failed" };
        }
      }
    }

    const finished = this.deps.clock.now();
    const patch: WebhookDeliveryPatch = {
      attempts,
      lastAttemptAt: finished,
      responseStatus: response.status,
      lastError: response.error,
      lockedUntil: null,
    };
    if (response.ok) {
      Object.assign(patch, { status: "delivered", deliveredAt: finished, lastError: null });
    } else if (final) {
      patch.status = "failed";
    } else {
      const delay = WEBHOOK_RETRY_DELAYS_MS[attempts - 1] ?? WEBHOOK_RETRY_DELAYS_MS.at(-1) ?? 60_000;
      Object.assign(patch, { status: "pending", nextAttemptAt: new Date(finished.getTime() + delay) });
    }
    return (await this.deps.webhooks.updateDelivery(delivery.id, patch)) ?? { ...delivery, ...patch };
  }

  private async add(rows: readonly NewWebhookDelivery[]): Promise<void> {
    if (rows.length === 0) return;
    const added = await this.deps.webhooks.enqueue(rows);
    if (added.length > 0) this.kick();
  }

  /** Starts sending in the background; a call while that runs makes it go round once more. */
  private kick(): void {
    if (this.deps.deliverImmediately === false) return;
    if (this.draining) {
      this.drainAgain = true;
      return;
    }
    this.draining = (async () => {
      do {
        this.drainAgain = false;
        await this.drain();
      } while (this.drainAgain);
    })()
      .catch((error: unknown) => this.deps.logger.warn({ err: error }, "Webhook sending failed"))
      .finally(() => {
        this.draining = null;
      });
  }

  // ---- Helpers ------------------------------------------------------------------------------------------------

  private row(
    webhookId: string,
    type: WebhookPayloadType,
    dedupeKey: string | null,
    at: Date,
    data: Record<string, unknown>,
  ): NewWebhookDelivery {
    return {
      webhookId,
      eventId: `msg_${randomToken(18)}`,
      eventType: type,
      dedupeKey,
      payload: JSON.stringify({ type, timestamp: at.toISOString(), data }),
      nextAttemptAt: this.deps.clock.now(),
    };
  }

  /** What payloads say about a link: its own settings and counts, never anything about visitors. */
  private async linkData(link: Link, clickCount = link.clickCount) {
    const hostname =
      link.domainId && this.deps.domains
        ? ((await this.deps.domains.hostnames([link.domainId])).get(link.domainId) ?? null)
        : null;
    return {
      id: link.id,
      code: link.code,
      kind: link.kind,
      shortUrl: shortUrlFor(this.deps.siteUrl, link.code, hostname),
      destinationUrl: link.destinationUrl,
      title: link.title,
      tags: link.tags,
      clickCount,
      maxClicks: link.maxClicks,
      expiresAt: link.expiresAt?.toISOString() ?? null,
      enabled: link.isEnabled,
    };
  }

  /** Switched-on endpoints of one workspace, from a list of all of them that is remembered for a short while. */
  private async watchers(workspaceId: string): Promise<Webhook[]> {
    const now = this.deps.clock.now().getTime();
    if (!this.watcherCache || this.watcherCache.until <= now) {
      const load = this.deps.webhooks.listEnabled().then((rows) => {
        const byWorkspace = new Map<string, Webhook[]>();
        for (const row of rows)
          byWorkspace.set(row.workspaceId, [...(byWorkspace.get(row.workspaceId) ?? []), row]);
        return byWorkspace;
      });
      const entry = { until: now + (this.deps.cacheMs ?? 30_000), load };
      this.watcherCache = entry;
      load.catch(() => {
        if (this.watcherCache === entry) this.watcherCache = null;
      });
    }
    return (await this.watcherCache.load).get(workspaceId) ?? [];
  }

  private forgetWatchers() {
    this.watcherCache = null;
  }

  private clean(input: WebhookInput) {
    const events = cleanEvents(input.events);
    const clickThresholds = cleanThresholds(input.clickThresholds ?? []);
    requireThresholds(events, clickThresholds);
    return {
      url: this.cleanUrl(input.url),
      description: cleanDescription(input.description ?? null),
      events,
      clickThresholds,
    };
  }

  private cleanUrl(input: string): string {
    const value = input.trim();
    if (!value) throw new ValidationError("Enter the address that should receive events", { field: "url" });
    if (value.length > MAX_WEBHOOK_URL_LENGTH)
      throw new ValidationError("That address is too long", { field: "url" });
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      throw new ValidationError("Enter a full address, such as https://example.com/hooks", { field: "url" });
    }
    const allowPrivate = this.deps.allowPrivateTargets ?? false;
    if (url.protocol !== "https:" && !(allowPrivate && url.protocol === "http:")) {
      throw new ValidationError("Use an https:// address", { field: "url" });
    }
    if (url.username || url.password) {
      throw new ValidationError("Leave the user name and password out of the address", { field: "url" });
    }
    if (!allowPrivate && isNonPublicHost(url.hostname)) {
      throw new ValidationError("That address is not on the public internet", { field: "url" });
    }
    url.hash = "";
    return url.href;
  }

  private requireManager(actor: Actor): UserActor {
    const user = requireUser(actor);
    if (user.role !== "admin" && !can(user.workspace.role, "workspace:update")) {
      throw new ForbiddenError(ROLE_TOO_LOW);
    }
    return user;
  }

  private async managed(actor: Actor, id: string): Promise<Webhook> {
    const user = this.requireManager(actor);
    const webhook = await this.deps.webhooks.findById(id);
    if (!webhook || webhook.workspaceId !== user.workspace.id) throw new NotFoundError("Webhook not found");
    return webhook;
  }
}

function cleanEvents(input: readonly string[]): WebhookEventType[] {
  const chosen = new Set(input.filter(isWebhookEvent));
  if (chosen.size === 0) throw new ValidationError("Choose at least one event", { field: "events" });
  // Stored in the order the dashboard lists them.
  return WEBHOOK_EVENTS.filter((event) => chosen.has(event));
}

function cleanThresholds(input: readonly number[]): number[] {
  if (input.some((value) => !Number.isInteger(value) || value < 1 || value > MAX_CLICK_THRESHOLD)) {
    throw new ValidationError(
      `Click counts are whole numbers from 1 to ${MAX_CLICK_THRESHOLD.toLocaleString("en")}`,
      {
        field: "clickThresholds",
      },
    );
  }
  const values = [...new Set(input)].sort((a, b) => a - b);
  if (values.length > MAX_CLICK_THRESHOLDS) {
    throw new ValidationError(`Choose at most ${MAX_CLICK_THRESHOLDS} click counts`, {
      field: "clickThresholds",
    });
  }
  return values;
}

function requireThresholds(events: readonly WebhookEventType[], thresholds: readonly number[]) {
  if (events.includes("link.clicks_reached") && thresholds.length === 0) {
    throw new ValidationError("Add at least one click count, such as 100", { field: "clickThresholds" });
  }
}

function cleanDescription(input: string | null): string | null {
  const value = input?.trim() ?? "";
  if (value.length > MAX_WEBHOOK_DESCRIPTION_LENGTH) {
    throw new ValidationError(`Keep the description under ${MAX_WEBHOOK_DESCRIPTION_LENGTH} characters`, {
      field: "description",
    });
  }
  return value || null;
}

/** Names and literals that point into a private network. Names that only resolve there are refused when sending. */
function isNonPublicHost(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, "");
  if (isForbiddenHostname(host)) return true;
  const literal = host.includes(":") || /^[\d.]+$/.test(host);
  return literal && !isPublicAddress(host);
}
