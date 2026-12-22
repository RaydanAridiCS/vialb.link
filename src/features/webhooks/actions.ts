"use server";

import { revalidatePath } from "next/cache";
import { getContainer } from "@/server/container";
import { authActionClient } from "@/server/http/safe-action";
import type { WebhookDelivery } from "@/server/domain/types";
import { createWebhookSchema, updateWebhookSchema, webhookIdSchema } from "./schemas";

function refresh() {
  revalidatePath("/dashboard/webhooks");
}

function outcome(delivery: WebhookDelivery) {
  return {
    status: delivery.status,
    responseStatus: delivery.responseStatus,
    error: delivery.lastError,
  };
}

export const createWebhookAction = authActionClient
  .metadata({ name: "create-webhook" })
  .inputSchema(createWebhookSchema)
  .action(async ({ parsedInput, ctx }) => {
    const { webhook, secret } = await getContainer().webhooks.create(ctx.actor, parsedInput);
    refresh();
    return { id: webhook.id, secret };
  });

export const updateWebhookAction = authActionClient
  .metadata({ name: "update-webhook" })
  .inputSchema(updateWebhookSchema)
  .action(async ({ parsedInput: { id, ...input }, ctx }) => {
    await getContainer().webhooks.update(ctx.actor, id, input);
    refresh();
    return { ok: true };
  });

export const rollWebhookSecretAction = authActionClient
  .metadata({ name: "roll-webhook-secret" })
  .inputSchema(webhookIdSchema)
  .action(async ({ parsedInput, ctx }) => {
    const secret = await getContainer().webhooks.rollSecret(ctx.actor, parsedInput.id);
    return { id: parsedInput.id, secret };
  });

export const removeWebhookAction = authActionClient
  .metadata({ name: "remove-webhook" })
  .inputSchema(webhookIdSchema)
  .action(async ({ parsedInput, ctx }) => {
    await getContainer().webhooks.remove(ctx.actor, parsedInput.id);
    refresh();
    return { ok: true };
  });

export const sendWebhookTestAction = authActionClient
  .metadata({ name: "send-webhook-test" })
  .inputSchema(webhookIdSchema)
  .action(async ({ parsedInput, ctx }) => {
    const delivery = await getContainer().webhooks.sendTest(ctx.actor, parsedInput.id);
    refresh();
    return outcome(delivery);
  });

export const resendWebhookDeliveryAction = authActionClient
  .metadata({ name: "resend-webhook-delivery" })
  .inputSchema(webhookIdSchema)
  .action(async ({ parsedInput, ctx }) => {
    const delivery = await getContainer().webhooks.resend(ctx.actor, parsedInput.id);
    refresh();
    return outcome(delivery);
  });
