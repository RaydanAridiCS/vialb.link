import type { Metadata } from "next";
import { PageHeader } from "@/components/app-shell";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { WebhooksManager } from "@/features/webhooks/components/webhooks-manager";
import { can } from "@/lib/permissions";
import { requireSession } from "@/server/auth/session";
import { getContainer } from "@/server/container";
import { toWebhookDeliveryDto, toWebhookDto } from "@/server/services/dto";

export const metadata: Metadata = { title: "Webhooks" };

export default async function WebhooksPage() {
  const { actor } = await requireSession();
  const canManage = actor.role === "admin" || can(actor.workspace.role, "workspace:update");
  const header = (
    <PageHeader
      title="Webhooks"
      description="Let your own systems know when a link reaches a click count, uses its last click, expires or points somewhere broken."
    />
  );
  if (!canManage) {
    return (
      <>
        {header}
        <Card>
          <CardHeader>
            <CardTitle>Only owners and admins can manage webhooks</CardTitle>
            <CardDescription>Ask an owner or admin of this workspace to add an endpoint.</CardDescription>
          </CardHeader>
        </Card>
      </>
    );
  }

  const service = getContainer().webhooks;
  const webhooks = await service.list(actor);
  const rows = await Promise.all(
    webhooks.map(async (webhook) => ({
      ...toWebhookDto(webhook),
      deliveries: (await service.deliveries(actor, webhook.id, 15)).map(toWebhookDeliveryDto),
    })),
  );

  return (
    <>
      {header}
      <WebhooksManager webhooks={rows} />
    </>
  );
}
