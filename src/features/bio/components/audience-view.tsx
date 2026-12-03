"use client";

import { Download, Loader2, Search, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ConfirmDialog, type Confirmation } from "@/components/confirm-dialog";
import { EmptyState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { actionMessage } from "@/lib/action-error";
import { formatDateTime, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AudienceDto } from "@/server/services/bio-audience.service";
import { removeBioSubscriberAction } from "../actions";

/** Who signed up on the page: look someone up, remove them, take the list elsewhere. */
export function AudienceView({ audience, hasForm }: { audience: AudienceDto; hasForm: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState(audience.query);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const remove = useAction(removeBioSubscriberAction, {
    onSuccess: () => {
      toast.success("Removed from your list");
      router.refresh();
    },
    onError: ({ error }) => toast.error(actionMessage(error, "Could not remove this address")),
  });

  function show(page: number, search: string) {
    const params = new URLSearchParams({ tab: "audience" });
    if (search) params.set("q", search);
    if (page > 1) params.set("page", String(page));
    startTransition(() => router.replace(`?${params}`, { scroll: false }));
  }

  if (audience.all === 0) {
    return (
      <EmptyState
        title="Nobody has signed up yet"
        description={
          hasForm
            ? "Addresses people leave on your page show up here."
            : "In the Content tab, choose “Add something else”, then “Email sign-up”."
        }
      />
    );
  }

  return (
    <div className="space-y-5" data-testid="bio-audience">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm">
          <span className="font-medium">{formatNumber(audience.all)}</span>{" "}
          {audience.all === 1 ? "address" : "addresses"}
        </p>
        <Button asChild variant="outline" size="sm">
          <a href="/api/app/bio/subscribers.csv" download>
            <Download className="size-4" aria-hidden /> Export CSV
          </a>
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        These addresses are not confirmed, and Vialb sends them nothing. Take them to your newsletter tool,
        ask people to confirm there, and remove anyone who asks you to.
      </p>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          show(1, query.trim());
        }}
      >
        <Input
          type="search"
          aria-label="Find an address"
          placeholder="Find an address"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <Button type="submit" variant="outline" disabled={pending}>
          {pending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : (
            <Search className="size-4" aria-hidden />
          )}
          Find
        </Button>
      </form>

      {audience.items.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          No address matches “{audience.query}”.
        </p>
      ) : (
        <ul className={cn("divide-y rounded-lg border bg-card transition-opacity", pending && "opacity-60")}>
          {audience.items.map((subscriber) => (
            <li key={subscriber.id} className="flex items-center gap-3 py-2 pr-2 pl-4">
              <div className="min-w-0 flex-1 sm:flex sm:items-baseline sm:justify-between sm:gap-4">
                <p className="truncate text-sm">{subscriber.email}</p>
                <p className="shrink-0 text-xs text-muted-foreground">
                  {formatDateTime(subscriber.createdAt)} UTC
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Remove ${subscriber.email}`}
                className="text-destructive hover:text-destructive"
                onClick={() =>
                  setConfirmation({
                    title: "Remove this address?",
                    description: `${subscriber.email} is deleted from your list for good. Copies you exported are not changed.`,
                    action: "Remove",
                    destructive: true,
                    onConfirm: () => remove.execute({ id: subscriber.id }),
                  })
                }
              >
                <Trash2 className="size-4" aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      )}

      {audience.pages > 1 ? (
        <nav className="flex items-center justify-between gap-3" aria-label="Pages of addresses">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pending || audience.page <= 1}
            onClick={() => show(audience.page - 1, audience.query)}
          >
            Previous
          </Button>
          <p className="text-sm text-muted-foreground">
            Page {audience.page} of {audience.pages}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pending || audience.page >= audience.pages}
            onClick={() => show(audience.page + 1, audience.query)}
          >
            Next
          </Button>
        </nav>
      ) : null}
      <ConfirmDialog confirmation={confirmation} onClose={() => setConfirmation(null)} />
    </div>
  );
}
