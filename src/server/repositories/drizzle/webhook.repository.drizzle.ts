import "server-only";
import { and, asc, count, desc, eq, inArray, isNull, lt, lte, ne, or } from "drizzle-orm";
import type { Database } from "@/server/db/client";
import { webhookDeliveries, webhooks } from "@/server/db/schema";
import type {
  NewWebhook,
  NewWebhookDelivery,
  Webhook,
  WebhookDelivery,
  WebhookDeliveryPatch,
  WebhookPatch,
} from "@/server/domain/types";
import type { IWebhookRepository } from "@/server/repositories/webhook.repository";

export class DrizzleWebhookRepository implements IWebhookRepository {
  constructor(private readonly db: Database) {}

  async list(workspaceId: string): Promise<Webhook[]> {
    return this.db
      .select()
      .from(webhooks)
      .where(eq(webhooks.workspaceId, workspaceId))
      .orderBy(asc(webhooks.createdAt), asc(webhooks.id));
  }

  async listEnabled(): Promise<Webhook[]> {
    return this.db.select().from(webhooks).where(eq(webhooks.enabled, true));
  }

  async findById(id: string): Promise<Webhook | null> {
    const [row] = await this.db.select().from(webhooks).where(eq(webhooks.id, id)).limit(1);
    return row ?? null;
  }

  async findManyByIds(ids: readonly string[]): Promise<Webhook[]> {
    if (ids.length === 0) return [];
    return this.db
      .select()
      .from(webhooks)
      .where(inArray(webhooks.id, [...new Set(ids)]));
  }

  async count(workspaceId: string): Promise<number> {
    const [row] = await this.db
      .select({ total: count() })
      .from(webhooks)
      .where(eq(webhooks.workspaceId, workspaceId));
    return row?.total ?? 0;
  }

  async create(input: NewWebhook): Promise<Webhook> {
    const [row] = await this.db.insert(webhooks).values(input).returning();
    if (!row) throw new Error("Webhook insert returned nothing");
    return row;
  }

  async update(id: string, patch: WebhookPatch): Promise<Webhook | null> {
    if (Object.keys(patch).length === 0) return this.findById(id);
    const [row] = await this.db.update(webhooks).set(patch).where(eq(webhooks.id, id)).returning();
    return row ?? null;
  }

  async delete(id: string): Promise<boolean> {
    const deleted = await this.db.delete(webhooks).where(eq(webhooks.id, id)).returning({ id: webhooks.id });
    return deleted.length > 0;
  }

  async enqueue(rows: readonly NewWebhookDelivery[]): Promise<WebhookDelivery[]> {
    if (rows.length === 0) return [];
    return this.db
      .insert(webhookDeliveries)
      .values([...rows])
      .onConflictDoNothing({ target: [webhookDeliveries.webhookId, webhookDeliveries.dedupeKey] })
      .returning();
  }

  async claimDue(now: Date, lockedUntil: Date, limit: number): Promise<WebhookDelivery[]> {
    // SKIP LOCKED: replicas claiming at the same moment take different rows instead of waiting for each other.
    const due = this.db
      .select({ id: webhookDeliveries.id })
      .from(webhookDeliveries)
      .where(
        and(
          eq(webhookDeliveries.status, "pending"),
          lte(webhookDeliveries.nextAttemptAt, now),
          or(isNull(webhookDeliveries.lockedUntil), lte(webhookDeliveries.lockedUntil, now)),
        ),
      )
      .orderBy(asc(webhookDeliveries.nextAttemptAt))
      .limit(limit)
      .for("update", { skipLocked: true });
    return this.db
      .update(webhookDeliveries)
      .set({ lockedUntil })
      .where(inArray(webhookDeliveries.id, due))
      .returning();
  }

  async claimOne(id: string, now: Date, lockedUntil: Date): Promise<WebhookDelivery | null> {
    const [row] = await this.db
      .update(webhookDeliveries)
      .set({ lockedUntil })
      .where(
        and(
          eq(webhookDeliveries.id, id),
          eq(webhookDeliveries.status, "pending"),
          or(isNull(webhookDeliveries.lockedUntil), lte(webhookDeliveries.lockedUntil, now)),
        ),
      )
      .returning();
    return row ?? null;
  }

  async findDelivery(id: string): Promise<WebhookDelivery | null> {
    const [row] = await this.db.select().from(webhookDeliveries).where(eq(webhookDeliveries.id, id)).limit(1);
    return row ?? null;
  }

  async updateDelivery(id: string, patch: WebhookDeliveryPatch): Promise<WebhookDelivery | null> {
    if (Object.keys(patch).length === 0) return this.findDelivery(id);
    const [row] = await this.db
      .update(webhookDeliveries)
      .set(patch)
      .where(eq(webhookDeliveries.id, id))
      .returning();
    return row ?? null;
  }

  async listDeliveries(webhookId: string, limit: number): Promise<WebhookDelivery[]> {
    return this.db
      .select()
      .from(webhookDeliveries)
      .where(eq(webhookDeliveries.webhookId, webhookId))
      .orderBy(desc(webhookDeliveries.createdAt), desc(webhookDeliveries.id))
      .limit(limit);
  }

  async failPending(webhookId: string, error: string, at: Date): Promise<number> {
    const rows = await this.db
      .update(webhookDeliveries)
      .set({ status: "failed", lastError: error, lockedUntil: null, lastAttemptAt: at })
      .where(and(eq(webhookDeliveries.webhookId, webhookId), eq(webhookDeliveries.status, "pending")))
      .returning({ id: webhookDeliveries.id });
    return rows.length;
  }

  async pruneDeliveries(before: Date): Promise<number> {
    const rows = await this.db
      .delete(webhookDeliveries)
      .where(and(lt(webhookDeliveries.createdAt, before), ne(webhookDeliveries.status, "pending")))
      .returning({ id: webhookDeliveries.id });
    return rows.length;
  }
}
