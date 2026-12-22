import { v7 as uuidv7 } from "uuid";
import type {
  NewWebhook,
  NewWebhookDelivery,
  Webhook,
  WebhookDelivery,
  WebhookDeliveryPatch,
  WebhookPatch,
} from "@/server/domain/types";
import type { IWebhookRepository } from "@/server/repositories/webhook.repository";

export class InMemoryWebhookRepository implements IWebhookRepository {
  readonly rows = new Map<string, Webhook>();
  readonly deliveries = new Map<string, WebhookDelivery>();

  constructor(private readonly now: () => Date = () => new Date()) {}

  async list(workspaceId: string): Promise<Webhook[]> {
    return [...this.rows.values()]
      .filter((w) => w.workspaceId === workspaceId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id))
      .map(copy);
  }

  async listEnabled(): Promise<Webhook[]> {
    return [...this.rows.values()].filter((w) => w.enabled).map(copy);
  }

  async findById(id: string): Promise<Webhook | null> {
    const row = this.rows.get(id);
    return row ? copy(row) : null;
  }

  async findManyByIds(ids: readonly string[]): Promise<Webhook[]> {
    return [...new Set(ids)].flatMap((id) => {
      const row = this.rows.get(id);
      return row ? [copy(row)] : [];
    });
  }

  async count(workspaceId: string): Promise<number> {
    return [...this.rows.values()].filter((w) => w.workspaceId === workspaceId).length;
  }

  async create(input: NewWebhook): Promise<Webhook> {
    const row: Webhook = { id: uuidv7(), enabled: true, createdAt: this.now(), ...input };
    this.rows.set(row.id, row);
    return copy(row);
  }

  async update(id: string, patch: WebhookPatch): Promise<Webhook | null> {
    const row = this.rows.get(id);
    if (!row) return null;
    Object.assign(row, patch);
    return copy(row);
  }

  async delete(id: string): Promise<boolean> {
    for (const [key, delivery] of this.deliveries) {
      if (delivery.webhookId === id) this.deliveries.delete(key);
    }
    return this.rows.delete(id);
  }

  async enqueue(rows: readonly NewWebhookDelivery[]): Promise<WebhookDelivery[]> {
    const added: WebhookDelivery[] = [];
    for (const input of rows) {
      if (!this.rows.has(input.webhookId)) continue;
      const taken =
        input.dedupeKey !== null &&
        [...this.deliveries.values()].some(
          (d) => d.webhookId === input.webhookId && d.dedupeKey === input.dedupeKey,
        );
      if (taken) continue;
      const row: WebhookDelivery = {
        id: uuidv7(),
        status: "pending",
        attempts: 0,
        lockedUntil: null,
        lastAttemptAt: null,
        responseStatus: null,
        lastError: null,
        deliveredAt: null,
        createdAt: this.now(),
        ...input,
      };
      this.deliveries.set(row.id, row);
      added.push({ ...row });
    }
    return added;
  }

  async claimDue(now: Date, lockedUntil: Date, limit: number): Promise<WebhookDelivery[]> {
    const due = [...this.deliveries.values()]
      .filter((d) => claimable(d, now))
      .sort((a, b) => a.nextAttemptAt.getTime() - b.nextAttemptAt.getTime())
      .slice(0, limit);
    for (const row of due) row.lockedUntil = lockedUntil;
    return due.map((d) => ({ ...d }));
  }

  async claimOne(id: string, now: Date, lockedUntil: Date): Promise<WebhookDelivery | null> {
    const row = this.deliveries.get(id);
    if (!row || !claimable(row, now, false)) return null;
    row.lockedUntil = lockedUntil;
    return { ...row };
  }

  async findDelivery(id: string): Promise<WebhookDelivery | null> {
    const row = this.deliveries.get(id);
    return row ? { ...row } : null;
  }

  async updateDelivery(id: string, patch: WebhookDeliveryPatch): Promise<WebhookDelivery | null> {
    const row = this.deliveries.get(id);
    if (!row) return null;
    Object.assign(row, patch);
    return { ...row };
  }

  async listDeliveries(webhookId: string, limit: number): Promise<WebhookDelivery[]> {
    return [...this.deliveries.values()]
      .filter((d) => d.webhookId === webhookId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id.localeCompare(a.id))
      .slice(0, limit)
      .map((d) => ({ ...d }));
  }

  async failPending(webhookId: string, error: string, at: Date): Promise<number> {
    let n = 0;
    for (const row of this.deliveries.values()) {
      if (row.webhookId === webhookId && row.status === "pending") {
        Object.assign(row, { status: "failed", lastError: error, lockedUntil: null, lastAttemptAt: at });
        n++;
      }
    }
    return n;
  }

  async pruneDeliveries(before: Date): Promise<number> {
    let n = 0;
    for (const [key, row] of this.deliveries) {
      if (row.status !== "pending" && row.createdAt < before) {
        this.deliveries.delete(key);
        n++;
      }
    }
    return n;
  }
}

function copy(row: Webhook): Webhook {
  return { ...row, events: [...row.events], clickThresholds: [...row.clickThresholds] };
}

function claimable(row: WebhookDelivery, now: Date, mustBeDue = true): boolean {
  return (
    row.status === "pending" &&
    (!mustBeDue || row.nextAttemptAt <= now) &&
    (row.lockedUntil === null || row.lockedUntil <= now)
  );
}
