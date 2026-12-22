import { z } from "zod";
import {
  MAX_CLICK_THRESHOLD,
  MAX_CLICK_THRESHOLDS,
  MAX_WEBHOOK_DESCRIPTION_LENGTH,
  MAX_WEBHOOK_URL_LENGTH,
  WEBHOOK_EVENTS,
} from "@/lib/webhooks";

const fields = {
  url: z.string().trim().min(1, "Enter the address that should receive events").max(MAX_WEBHOOK_URL_LENGTH),
  description: z.string().trim().max(MAX_WEBHOOK_DESCRIPTION_LENGTH).nullable().optional(),
  events: z.array(z.enum(WEBHOOK_EVENTS)).min(1, "Choose at least one event"),
  clickThresholds: z
    .array(z.number().int().min(1).max(MAX_CLICK_THRESHOLD))
    .max(MAX_CLICK_THRESHOLDS, `Choose at most ${MAX_CLICK_THRESHOLDS} click counts`),
};

export const createWebhookSchema = z.object(fields);

export const updateWebhookSchema = z.object({
  id: z.uuid(),
  url: fields.url.optional(),
  description: fields.description,
  events: fields.events.optional(),
  clickThresholds: fields.clickThresholds.optional(),
  enabled: z.boolean().optional(),
});

export const webhookIdSchema = z.object({ id: z.uuid() });
