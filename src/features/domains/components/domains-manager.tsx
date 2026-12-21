"use client";

import { Globe, Loader2, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog, type Confirmation } from "@/components/confirm-dialog";
import { CopyButton } from "@/components/copy-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { actionMessage, type ActionError } from "@/lib/action-error";
import { MAX_DOMAINS_PER_WORKSPACE } from "@/lib/domains";
import { addDomainAction, removeDomainAction, setRootRedirectAction, verifyDomainAction } from "../actions";

export interface DomainRow {
  id: string;
  hostname: string;
  verified: boolean;
  linkCount: number;
  rootRedirectUrl: string | null;
  /** The two DNS records to add. */
  txtName: string;
  txtValue: string;
}

const onError =
  (fallback: string) =>
  ({ error }: { error: { serverError?: ActionError } }) =>
    toast.error(actionMessage(error, fallback));

/** Add, verify and remove the workspace's own domains. Only owners and admins can change them. */
export function DomainsManager({
  domains,
  target,
  siteHost,
  canManage,
}: {
  domains: DomainRow[];
  /** The host name domains point at with a CNAME record. */
  target: string;
  siteHost: string;
  canManage: boolean;
}) {
  const router = useRouter();
  const [hostname, setHostname] = useState("");
  const [confirming, setConfirming] = useState<Confirmation | null>(null);

  const add = useAction(addDomainAction, {
    onSuccess: () => {
      setHostname("");
      toast.success("Domain added. Now add the two DNS records below.");
      router.refresh();
    },
    onError: onError("Could not add the domain"),
  });
  const remove = useAction(removeDomainAction, {
    onSuccess: () => {
      toast.success("Domain removed. Its links are back on this site's address.");
      router.refresh();
    },
    onError: onError("Could not remove the domain"),
  });

  const full = domains.length >= MAX_DOMAINS_PER_WORKSPACE;

  return (
    <div className="space-y-6">
      <ConfirmDialog confirmation={confirming} onClose={() => setConfirming(null)} />
      {canManage ? (
        <Card>
          <CardHeader>
            <CardTitle>Add a domain</CardTitle>
            <CardDescription>
              Use a name you control and do not use for a website, such as go.yourbrand.com. Up to{" "}
              {MAX_DOMAINS_PER_WORKSPACE} per workspace.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              className="flex flex-col gap-2 sm:flex-row"
              onSubmit={(event) => {
                event.preventDefault();
                if (hostname.trim()) add.execute({ hostname });
              }}
            >
              <Label htmlFor="domain-hostname" className="sr-only">
                Domain
              </Label>
              <Input
                id="domain-hostname"
                value={hostname}
                onChange={(event) => setHostname(event.target.value)}
                placeholder="go.yourbrand.com"
                autoComplete="off"
                spellCheck={false}
                disabled={full}
                className="h-10"
              />
              <Button type="submit" className="h-10" disabled={add.isPending || full || !hostname.trim()}>
                {add.isPending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
                Add domain
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {domains.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>No domains yet</CardTitle>
            <CardDescription>
              {canManage
                ? "Add one above. Links on it stay on this site too, so nothing breaks while you set it up."
                : "The owners and admins of this workspace can add one."}
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <ul className="space-y-4" data-testid="domain-list">
          {domains.map((domain) => (
            <DomainCard
              key={domain.id}
              domain={domain}
              target={target}
              siteHost={siteHost}
              canManage={canManage}
              busy={remove.isPending}
              onRemove={() =>
                setConfirming({
                  title: `Remove ${domain.hostname}?`,
                  description:
                    domain.linkCount > 0
                      ? `Its ${domain.linkCount} link${domain.linkCount === 1 ? "" : "s"} stay and move back to ${siteHost}. Addresses on ${domain.hostname} stop working.`
                      : `Addresses on ${domain.hostname} stop working. You can add it again later.`,
                  action: "Remove domain",
                  destructive: true,
                  onConfirm: () => remove.execute({ id: domain.id }),
                })
              }
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function DomainCard({
  domain,
  target,
  siteHost,
  canManage,
  busy,
  onRemove,
}: {
  domain: DomainRow;
  target: string;
  siteHost: string;
  canManage: boolean;
  busy: boolean;
  onRemove: () => void;
}) {
  const router = useRouter();
  const [root, setRoot] = useState(domain.rootRedirectUrl ?? "");
  const verify = useAction(verifyDomainAction, {
    onSuccess: ({ data }) => {
      if (!data) return;
      if (!data.verified) {
        toast.error(
          "The TXT record was not found yet. DNS changes can take a while; try again in a few minutes.",
        );
      } else if (data.pointsHere === false) {
        toast.warning(`Verified. Now point ${domain.hostname} at ${target} with the CNAME record.`);
      } else {
        toast.success(`${domain.hostname} is verified`);
      }
      router.refresh();
    },
    onError: onError("Could not check the domain"),
  });
  const saveRoot = useAction(setRootRedirectAction, {
    onSuccess: () => {
      toast.success("Saved");
      router.refresh();
    },
    onError: onError("Could not save"),
  });

  return (
    <li data-testid="domain-row" data-hostname={domain.hostname}>
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
          <div className="min-w-0 space-y-1">
            <CardTitle className="flex items-center gap-2 text-base">
              <Globe className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="truncate">{domain.hostname}</span>
            </CardTitle>
            <CardDescription>
              {domain.linkCount} link{domain.linkCount === 1 ? "" : "s"}
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            {domain.verified ? (
              <Badge variant="success">Verified</Badge>
            ) : (
              <Badge variant="warning">Waiting for DNS</Badge>
            )}
            {canManage ? (
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Remove ${domain.hostname}`}
                disabled={busy}
                onClick={onRemove}
              >
                <Trash2 className="size-4" />
              </Button>
            ) : null}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {!domain.verified || canManage ? (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                {domain.verified
                  ? "These records must stay in place for the domain to keep working."
                  : "Add these two records where the domain's DNS is managed, then check."}
              </p>
              <div className="divide-y rounded-lg border text-sm">
                <DnsRecord type="CNAME" name={domain.hostname} value={target} />
                <DnsRecord type="TXT" name={domain.txtName} value={domain.txtValue} />
              </div>
            </div>
          ) : null}
          {canManage ? (
            <div className="flex flex-wrap items-end gap-2">
              <Button
                variant="outline"
                onClick={() => verify.execute({ id: domain.id })}
                disabled={verify.isPending}
                data-testid="verify-domain"
              >
                {verify.isPending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <RefreshCw className="size-4" />
                )}
                {domain.verified ? "Check DNS" : "Verify"}
              </Button>
            </div>
          ) : null}
          {canManage && domain.verified ? (
            <form
              className="space-y-2"
              onSubmit={(event) => {
                event.preventDefault();
                saveRoot.execute({ id: domain.id, url: root });
              }}
            >
              <Label htmlFor={`root-${domain.id}`}>When someone opens {domain.hostname} itself</Label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id={`root-${domain.id}`}
                  type="url"
                  value={root}
                  onChange={(event) => setRoot(event.target.value)}
                  placeholder={`https://${siteHost}`}
                  className="h-10"
                />
                <Button type="submit" variant="outline" className="h-10" disabled={saveRoot.isPending}>
                  Save
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">Leave empty to send visitors to {siteHost}.</p>
            </form>
          ) : null}
        </CardContent>
      </Card>
    </li>
  );
}

function DnsRecord({ type, name, value }: { type: string; name: string; value: string }) {
  return (
    <div className="grid gap-2 p-3 sm:grid-cols-[4.5rem_1fr_1fr] sm:items-center">
      <span className="font-mono text-xs font-semibold text-muted-foreground">{type}</span>
      <RecordValue label="Name" value={name} />
      <RecordValue label="Value" value={value} />
    </div>
  );
}

function RecordValue({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-center gap-1.5">
      <div className="min-w-0 flex-1">
        <div className="text-xs text-muted-foreground">{label}</div>
        <code className="block truncate font-mono text-xs" title={value}>
          {value}
        </code>
      </div>
      <CopyButton
        value={value}
        label={`Copy ${label.toLowerCase()}`}
        size="icon"
        variant="ghost"
        showLabel={false}
      />
    </div>
  );
}
