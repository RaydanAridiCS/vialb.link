import type {
  NewWebhook,
  NewWebhookDelivery,
  Webhook,
  WebhookDelivery,
  WebhookDeliveryPatch,
  WebhookPatch,
} from "@/server/domain/types";

/** Webhook endpoints, and their deliveries (the outbox the scheduler sends from, and the log people see). */
export interface IWebhookRepository {
  /** A workspace's endpoints, oldest first. */
  list(workspaceId: string): Promise<Webhook[]>;
  /** Every switched-on endpoint on the instance. */
  listEnabled(): Promise<Webhook[]>;
  findById(id: string): Promise<Webhook | null>;
  findManyByIds(ids: readonly string[]): Promise<Webhook[]>;
  count(workspaceId: string): Promise<number>;
  create(input: NewWebhook): Promise<Webhook>;
  update(id: string, patch: WebhookPatch): Promise<Webhook | null>;
  /** Deletes the endpoint and its deliveries. */
  delete(id: string): Promise<boolean>;

  /** Adds deliveries, skipping any whose `(webhookId, dedupeKey)` already exists. Returns the ones added. */
  enqueue(rows: readonly NewWebhookDelivery[]): Promise<WebhookDelivery[]>;
  /**
   * Takes up to `limit` pending deliveries that are due and not being sent, and marks them as being sent until
   * `lockedUntil`. Several callers at once never get the same row.
   */
  claimDue(now: Date, lockedUntil: Date, limit: number): Promise<WebhookDelivery[]>;
  /** The same claim for one delivery, or `null` when it is not pending or someone else is sending it. */
  claimOne(id: string, now: Date, lockedUntil: Date): Promise<WebhookDelivery | null>;
  findDelivery(id: string): Promise<WebhookDelivery | null>;
  updateDelivery(id: string, patch: WebhookDeliveryPatch): Promise<WebhookDelivery | null>;
  /** The newest deliveries of one endpoint, newest first. */
  listDeliveries(webhookId: string, limit: number): Promise<WebhookDelivery[]>;
  /** Gives up on an endpoint's pending deliveries (it was switched off). Returns how many. */
  failPending(webhookId: string, error: string, at: Date): Promise<number>;
  /** Deletes deliveries created before `before`, except pending ones. Returns how many. */
  pruneDeliveries(before: Date): Promise<number>;
}
