import { sql } from "drizzle-orm";
import { boolean, index, integer, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { v7 as uuidv7 } from "uuid";
import type { WebhookEventType, WebhookPayloadType } from "@/lib/webhooks";
import type { WebhookDeliveryStatus } from "@/server/domain/types";
import { user } from "./auth";
import { workspaces } from "./workspaces";

/**
 * A workspace's webhook endpoint: an address that receives signed POST requests when something happens to the
 * workspace's links. The signing secret is stored encrypted (it has to be read back to sign), never hashed.
 */
export const webhooks = pgTable(
  "webhooks",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => uuidv7()),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    description: text("description"),
    /** Event types this endpoint receives, e.g. `link.expired`. */
    events: text("events").array().$type<WebhookEventType[]>().notNull(),
    /** Click counts that send `link.clicks_reached`, ascending. */
    clickThresholds: integer("click_thresholds")
      .array()
      .notNull()
      .default(sql`'{}'::integer[]`),
    secretSealed: text("secret_sealed").notNull(),
    enabled: boolean("enabled").notNull().default(true),
    /** Links that expired up to this instant have been looked at for `link.expired`. */
    expiryCheckedAt: timestamp("expiry_checked_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("webhooks_workspace_idx").on(t.workspaceId)],
);

/**
 * One event for one endpoint, and the state of sending it. Rows are both the outbox (pending ones are sent and
 * retried by the scheduler) and the delivery log people see. `dedupe_key` makes an event happen once per endpoint.
 */
export const webhookDeliveries = pgTable(
  "webhook_deliveries",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => uuidv7()),
    webhookId: uuid("webhook_id")
      .notNull()
      .references(() => webhooks.id, { onDelete: "cascade" }),
    /** The `webhook-id` header. A resend keeps it, so receivers can tell a repeat. */
    eventId: text("event_id").notNull(),
    eventType: text("event_type").$type<WebhookPayloadType>().notNull(),
    dedupeKey: text("dedupe_key"),
    /** The exact JSON body that is sent. */
    payload: text("payload").notNull(),
    /** `pending`, `delivered` or `failed`. */
    status: text("status").$type<WebhookDeliveryStatus>().notNull().default("pending"),
    attempts: integer("attempts").notNull().default(0),
    nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true }).notNull().defaultNow(),
    /** While in the future, some instance is sending it. */
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
    lastAttemptAt: timestamp("last_attempt_at", { withTimezone: true }),
    responseStatus: integer("response_status"),
    lastError: text("last_error"),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("webhook_deliveries_dedupe_unique").on(t.webhookId, t.dedupeKey),
    index("webhook_deliveries_due_idx")
      .on(t.nextAttemptAt)
      .where(sql`${t.status} = 'pending'`),
    index("webhook_deliveries_webhook_created_idx").on(t.webhookId, t.createdAt.desc()),
    index("webhook_deliveries_created_idx").on(t.createdAt),
  ],
);
