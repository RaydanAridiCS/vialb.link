/** Webhook names and limits shared by the dashboard, the actions and the server. Safe for the browser. */

/** What an endpoint can subscribe to. `webhook.test` is only sent by the "Send test" button. */
export const WEBHOOK_EVENTS = [
  "link.clicks_reached",
  "link.limit_reached",
  "link.expired",
  "link.broken",
] as const;

export type WebhookEventType = (typeof WEBHOOK_EVENTS)[number];

export type WebhookPayloadType = WebhookEventType | "webhook.test";

export const WEBHOOK_EVENT_LABELS: Record<WebhookEventType, { title: string; description: string }> = {
  "link.clicks_reached": {
    title: "Click milestones",
    description: "A link reaches one of the click counts you choose.",
  },
  "link.limit_reached": {
    title: "Click limit reached",
    description: "A link with a click limit has used its last click.",
  },
  "link.expired": {
    title: "Link expired",
    description: "A link passes its expiry date.",
  },
  "link.broken": {
    title: "Broken destination",
    description: "The health check marks a link's destination as broken.",
  },
};

export const MAX_WEBHOOKS_PER_WORKSPACE = 5;
export const MAX_CLICK_THRESHOLDS = 5;
export const MAX_CLICK_THRESHOLD = 1_000_000_000;
export const MAX_WEBHOOK_URL_LENGTH = 2000;
export const MAX_WEBHOOK_DESCRIPTION_LENGTH = 100;

/** Attempts per event: the first right away, then after each of these waits. About two days in all. */
export const WEBHOOK_RETRY_DELAYS_MS = [
  60_000,
  5 * 60_000,
  30 * 60_000,
  2 * 3_600_000,
  6 * 3_600_000,
  12 * 3_600_000,
  24 * 3_600_000,
] as const;

export const WEBHOOK_MAX_ATTEMPTS = WEBHOOK_RETRY_DELAYS_MS.length + 1;

/** How long the delivery log keeps rows. */
export const WEBHOOK_LOG_DAYS = 30;

export function isWebhookEvent(value: string): value is WebhookEventType {
  return (WEBHOOK_EVENTS as readonly string[]).includes(value);
}

/** "100, 1000 10k" → [100, 1000, 10000]; `null` when a part is not a whole number from 1 up. */
export function parseClickThresholds(input: string): number[] | null {
  const parts = input
    .split(/[\s,;]+/)
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);
  const values: number[] = [];
  for (const part of parts) {
    const match = /^(\d+(?:\.\d+)?)([km]?)$/.exec(part.replace(/_/g, ""));
    if (!match) return null;
    const factor = match[2] === "k" ? 1_000 : match[2] === "m" ? 1_000_000 : 1;
    const value = Number(match[1]) * factor;
    if (!Number.isSafeInteger(value) || value < 1) return null;
    values.push(value);
  }
  return [...new Set(values)].sort((a, b) => a - b);
}
