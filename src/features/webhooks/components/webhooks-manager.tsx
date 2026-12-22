"use client";

import {
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Trash2,
  TriangleAlert,
  Webhook,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog, type Confirmation } from "@/components/confirm-dialog";
import { CopyButton } from "@/components/copy-button";
import { RelativeTime } from "@/components/relative-time";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { actionMessage, type ActionError } from "@/lib/action-error";
import {
  MAX_WEBHOOKS_PER_WORKSPACE,
  parseClickThresholds,
  WEBHOOK_EVENT_LABELS,
  WEBHOOK_EVENTS,
  type WebhookEventType,
} from "@/lib/webhooks";
import type { WebhookDeliveryDto, WebhookDto } from "@/server/services/dto";
import {
  createWebhookAction,
  removeWebhookAction,
  resendWebhookDeliveryAction,
  rollWebhookSecretAction,
  sendWebhookTestAction,
  updateWebhookAction,
} from "../actions";

export type WebhookRow = WebhookDto & { deliveries: WebhookDeliveryDto[] };

/** The first message anywhere in next-safe-action's nested validation errors. */
function firstValidationMessage(errors: unknown): string | undefined {
  if (!errors || typeof errors !== "object") return undefined;
  if (Array.isArray(errors)) {
    for (const item of errors) {
      const found = typeof item === "string" ? item : firstValidationMessage(item);
      if (found) return found;
    }
    return undefined;
  }
  for (const value of Object.values(errors)) {
    const found = firstValidationMessage(value);
    if (found) return found;
  }
  return undefined;
}

const onError =
  (fallback: string) =>
  ({ error }: { error: { serverError?: ActionError; validationErrors?: unknown } }) =>
    toast.error(
      error.serverError
        ? actionMessage(error, fallback)
        : (firstValidationMessage(error.validationErrors) ?? fallback),
    );

/** Endpoints that receive the workspace's link events, their signing secrets and their delivery logs. */
export function WebhooksManager({ webhooks }: { webhooks: WebhookRow[] }) {
  const router = useRouter();
  const [revealed, setRevealed] = useState<{ id: string; secret: string } | null>(null);
  const [confirming, setConfirming] = useState<Confirmation | null>(null);
  const [formKey, setFormKey] = useState(0);

  const create = useAction(createWebhookAction, {
    onSuccess: ({ data }) => {
      if (!data) return;
      setRevealed(data);
      setFormKey((key) => key + 1);
      toast.success("Endpoint added. Copy its signing secret now.");
      router.refresh();
    },
    onError: onError("Could not add the endpoint"),
  });
  const roll = useAction(rollWebhookSecretAction, {
    onSuccess: ({ data }) => {
      if (!data) return;
      setRevealed(data);
      toast.success("New signing secret made. The old one no longer works.");
    },
    onError: onError("Could not make a new secret"),
  });
  const remove = useAction(removeWebhookAction, {
    onSuccess: () => {
      toast.success("Endpoint deleted");
      router.refresh();
    },
    onError: onError("Could not delete the endpoint"),
  });

  const full = webhooks.length >= MAX_WEBHOOKS_PER_WORKSPACE;

  return (
    <div className="space-y-6">
      <ConfirmDialog confirmation={confirming} onClose={() => setConfirming(null)} />
      <Card>
        <CardHeader>
          <CardTitle>Add an endpoint</CardTitle>
          <CardDescription>
            Each event is sent as a signed POST request with a JSON body. Up to {MAX_WEBHOOKS_PER_WORKSPACE}{" "}
            endpoints per workspace.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <WebhookForm
            key={formKey}
            submitLabel="Add endpoint"
            pending={create.isPending}
            disabled={full}
            onSubmit={(values) => create.execute(values)}
          />
        </CardContent>
      </Card>

      {webhooks.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center text-sm text-muted-foreground">
            <span className="grid size-11 place-items-center rounded-2xl bg-accent text-accent-foreground">
              <Webhook className="size-5" aria-hidden />
            </span>
            No endpoints yet. Add one above, then send a test event to check it.
          </CardContent>
        </Card>
      ) : (
        <ul className="space-y-4" data-testid="webhook-list">
          {webhooks.map((webhook) => (
            <WebhookCard
              key={webhook.id}
              webhook={webhook}
              secret={revealed?.id === webhook.id ? revealed.secret : null}
              busy={remove.isPending || roll.isPending}
              onRoll={() =>
                setConfirming({
                  title: "Make a new signing secret?",
                  description:
                    "The current secret stops working at once. Requests signed with the new one fail at your endpoint until you put it there.",
                  action: "Make new secret",
                  destructive: true,
                  onConfirm: () => roll.execute({ id: webhook.id }),
                })
              }
              onRemove={() =>
                setConfirming({
                  title: "Delete this endpoint?",
                  description: `${webhook.url} stops receiving events, and its delivery log is deleted.`,
                  action: "Delete endpoint",
                  destructive: true,
                  onConfirm: () => remove.execute({ id: webhook.id }),
                })
              }
            />
          ))}
        </ul>
      )}
    </div>
  );
}

interface FormValues {
  url: string;
  description: string | null;
  events: WebhookEventType[];
  clickThresholds: number[];
}

function WebhookForm({
  initial,
  submitLabel,
  pending,
  disabled = false,
  onSubmit,
  onCancel,
}: {
  initial?: FormValues;
  submitLabel: string;
  pending: boolean;
  disabled?: boolean;
  onSubmit: (values: FormValues) => void;
  onCancel?: () => void;
}) {
  const [url, setUrl] = useState(initial?.url ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [events, setEvents] = useState<WebhookEventType[]>(
    initial?.events ?? ["link.limit_reached", "link.expired"],
  );
  const [thresholds, setThresholds] = useState(
    initial?.clickThresholds.length ? initial.clickThresholds.join(", ") : "100, 1000",
  );
  const parsed = parseClickThresholds(thresholds);
  const wantsClicks = events.includes("link.clicks_reached");
  const thresholdsInvalid = wantsClicks && (parsed === null || parsed.length === 0);
  const idPrefix = initial ? "edit-webhook" : "new-webhook";

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (thresholdsInvalid) return;
        onSubmit({
          url,
          description: description.trim() || null,
          events,
          clickThresholds: wantsClicks ? (parsed ?? []) : [],
        });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-url`}>Endpoint address</Label>
          <Input
            id={`${idPrefix}-url`}
            type="url"
            inputMode="url"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://example.com/hooks/links"
            autoComplete="off"
            spellCheck={false}
            disabled={disabled}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-description`}>Description (optional)</Label>
          <Input
            id={`${idPrefix}-description`}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="e.g. Sales dashboard"
            maxLength={100}
            disabled={disabled}
          />
        </div>
      </div>

      <fieldset className="space-y-2" disabled={disabled}>
        <legend className="text-sm font-medium">Events</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {WEBHOOK_EVENTS.map((event) => {
            const id = `${idPrefix}-${event}`;
            const checked = events.includes(event);
            return (
              <label
                key={event}
                htmlFor={id}
                className="flex cursor-pointer gap-3 rounded-lg border p-3 text-sm has-[[data-state=checked]]:border-primary/60"
              >
                <Checkbox
                  id={id}
                  checked={checked}
                  disabled={disabled}
                  onCheckedChange={(value) =>
                    setEvents((current) =>
                      value === true ? [...current, event] : current.filter((item) => item !== event),
                    )
                  }
                  className="mt-0.5"
                />
                <span className="space-y-0.5">
                  <span className="block font-medium">{WEBHOOK_EVENT_LABELS[event].title}</span>
                  <span className="block text-muted-foreground">
                    {WEBHOOK_EVENT_LABELS[event].description}
                  </span>
                  <code className="block font-mono text-xs text-muted-foreground">{event}</code>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {wantsClicks ? (
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-thresholds`}>Click counts</Label>
          <Input
            id={`${idPrefix}-thresholds`}
            value={thresholds}
            onChange={(event) => setThresholds(event.target.value)}
            placeholder="100, 1000, 10k"
            aria-invalid={thresholdsInvalid}
            disabled={disabled}
          />
          <p className={thresholdsInvalid ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
            {thresholdsInvalid
              ? "Enter whole numbers separated by commas, such as 100, 1000."
              : "Any link in this workspace sends one event when it reaches each of these counts. Up to 5."}
          </p>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          disabled={pending || disabled || events.length === 0 || !url.trim() || thresholdsInvalid}
        >
          {pending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : initial ? null : (
            <Plus className="size-4" />
          )}
          {submitLabel}
        </Button>
        {onCancel ? (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
      </div>
    </form>
  );
}

function WebhookCard({
  webhook,
  secret,
  busy,
  onRoll,
  onRemove,
}: {
  webhook: WebhookRow;
  secret: string | null;
  busy: boolean;
  onRoll: () => void;
  onRemove: () => void;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);

  const update = useAction(updateWebhookAction, {
    onSuccess: () => {
      setEditing(false);
      router.refresh();
    },
    onError: onError("Could not save the endpoint"),
  });
  const test = useAction(sendWebhookTestAction, {
    onSuccess: ({ data }) => {
      if (data?.status === "delivered") toast.success(`Test delivered (${data.responseStatus ?? "OK"})`);
      else if (data?.status === "failed") toast.error(`Test failed: ${data.error ?? "no answer"}`);
      else toast.message("The test is being sent");
      router.refresh();
    },
    onError: onError("Could not send the test"),
  });

  return (
    <li data-testid="webhook-row" data-url={webhook.url}>
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
          <div className="min-w-0 flex-1 space-y-1">
            <CardTitle className="flex items-center gap-2 text-base">
              <Webhook className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="truncate font-mono text-sm" title={webhook.url}>
                {webhook.url}
              </span>
            </CardTitle>
            <CardDescription>{webhook.description ?? "No description"}</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Label htmlFor={`enabled-${webhook.id}`} className="text-sm text-muted-foreground">
              {webhook.enabled ? "On" : "Off"}
            </Label>
            <Switch
              id={`enabled-${webhook.id}`}
              checked={webhook.enabled}
              disabled={update.isPending}
              onCheckedChange={(enabled) => update.execute({ id: webhook.id, enabled })}
              aria-label={webhook.enabled ? "Switch this endpoint off" : "Switch this endpoint on"}
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {secret ? <SecretPanel secret={secret} /> : null}

          {editing ? (
            <WebhookForm
              initial={webhook}
              submitLabel="Save"
              pending={update.isPending}
              onSubmit={(values) => update.execute({ id: webhook.id, ...values })}
              onCancel={() => setEditing(false)}
            />
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {webhook.events.map((event) => (
                <Badge key={event} variant="secondary">
                  {WEBHOOK_EVENT_LABELS[event].title}
                  {event === "link.clicks_reached" && webhook.clickThresholds.length > 0
                    ? `: ${webhook.clickThresholds.map((n) => n.toLocaleString("en-US")).join(", ")}`
                    : null}
                </Badge>
              ))}
            </div>
          )}

          {!editing ? (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={!webhook.enabled || test.isPending}
                onClick={() => test.execute({ id: webhook.id })}
                data-testid="send-webhook-test"
              >
                {test.isPending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                Send test
              </Button>
              <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
                <Pencil className="size-4" />
                Edit
              </Button>
              <Button variant="outline" size="sm" disabled={busy} onClick={onRoll}>
                <RefreshCw className="size-4" />
                New secret
              </Button>
              <Button variant="ghost" size="sm" disabled={busy} onClick={onRemove}>
                <Trash2 className="size-4" />
                Delete
              </Button>
            </div>
          ) : null}

          <DeliveryLog deliveries={webhook.deliveries} canResend={webhook.enabled} />
        </CardContent>
      </Card>
    </li>
  );
}

function SecretPanel({ secret }: { secret: string }) {
  return (
    <div
      className="animate-in space-y-3 rounded-2xl bg-ink p-5 text-ink-foreground fade-in slide-in-from-top-1"
      role="status"
    >
      <p className="flex items-center gap-2 text-sm font-medium">
        <TriangleAlert className="size-4 text-primary" aria-hidden /> Copy the signing secret now. You
        won&apos;t see it again.
      </p>
      <div className="flex items-center gap-2">
        <code
          className="flex-1 truncate rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2 font-mono text-sm"
          data-testid="webhook-secret"
        >
          {secret}
        </code>
        <CopyButton value={secret} variant="default" />
      </div>
      <p className="text-xs leading-5 text-white/70">
        Each request carries <code className="font-mono">webhook-id</code>,{" "}
        <code className="font-mono">webhook-timestamp</code> and{" "}
        <code className="font-mono">webhook-signature</code> headers in the{" "}
        <a
          href="https://www.standardwebhooks.com"
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-4"
        >
          Standard Webhooks
        </a>{" "}
        format, so its libraries can check them with this secret.
      </p>
    </div>
  );
}

const STATUS_BADGES = {
  delivered: { label: "Delivered", variant: "success" },
  pending: { label: "Retrying", variant: "warning" },
  failed: { label: "Failed", variant: "destructive" },
} as const;

function DeliveryLog({ deliveries, canResend }: { deliveries: WebhookDeliveryDto[]; canResend: boolean }) {
  const router = useRouter();
  const resend = useAction(resendWebhookDeliveryAction, {
    onSuccess: ({ data }) => {
      if (data?.status === "delivered") toast.success("Delivered");
      else if (data?.status === "pending") toast.message("Not delivered yet; it will be tried again");
      else toast.error(`Failed: ${data?.error ?? "no answer"}`);
      router.refresh();
    },
    onError: onError("Could not send it again"),
  });

  return (
    <div className="space-y-2">
      <h3 className="text-sm font-medium">Recent deliveries</h3>
      {deliveries.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing sent yet.</p>
      ) : (
        <ul className="divide-y rounded-lg border text-sm" data-testid="webhook-deliveries">
          {deliveries.map((delivery) => {
            const badge =
              delivery.status === "pending" && delivery.attempts === 0
                ? { label: "Queued", variant: "secondary" as const }
                : STATUS_BADGES[delivery.status];
            return (
              <li key={delivery.id} data-testid="webhook-delivery" data-status={delivery.status}>
                <details className="group">
                  <summary className="grid cursor-pointer list-none grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 p-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
                    <span className="min-w-0 space-y-0.5">
                      <span className="block truncate font-mono text-xs">
                        {delivery.eventType}
                        {delivery.linkCode ? (
                          <span className="text-muted-foreground"> /{delivery.linkCode}</span>
                        ) : null}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        <RelativeTime value={delivery.createdAt} />
                        {delivery.attempts > 1 ? ` · ${delivery.attempts} attempts` : null}
                        {delivery.responseStatus !== null ? ` · ${delivery.responseStatus}` : null}
                        {delivery.status !== "delivered" && delivery.lastError
                          ? ` · ${delivery.lastError}`
                          : null}
                      </span>
                    </span>
                    <Badge variant={badge.variant}>{badge.label}</Badge>
                    {delivery.status !== "pending" && canResend ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="col-span-2 justify-self-start sm:col-span-1"
                        disabled={resend.isPending}
                        onClick={(event) => {
                          event.preventDefault();
                          resend.execute({ id: delivery.id });
                        }}
                      >
                        <RotateCcw className="size-4" />
                        Resend
                      </Button>
                    ) : (
                      <span className="hidden sm:block" />
                    )}
                  </summary>
                  <div className="space-y-2 border-t bg-muted/40 p-3">
                    {delivery.nextAttemptAt ? (
                      <p className="text-xs text-muted-foreground">
                        Next try <RelativeTime value={delivery.nextAttemptAt} />.
                      </p>
                    ) : null}
                    <p className="text-xs text-muted-foreground">
                      <code className="font-mono">webhook-id: {delivery.eventId}</code>
                    </p>
                    <pre className="max-h-64 overflow-auto rounded-md bg-background p-3 font-mono text-xs leading-5">
                      <code>{delivery.payload}</code>
                    </pre>
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
