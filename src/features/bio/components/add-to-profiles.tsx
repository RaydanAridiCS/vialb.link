"use client";

import { ChevronDown, Plus } from "lucide-react";
import { CopyButton } from "@/components/copy-button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ShortAddress } from "@/features/showcase/short-address";
import { PROFILE_STEPS } from "@/lib/profile-steps";
import { SocialIcon } from "./social-icon";

/** What to do with a page once it is live: the address to copy, and where each app wants it pasted. */
export function AddToProfiles({
  handle,
  pageUrl,
  open,
  onOpenChange,
}: {
  handle: string;
  pageUrl: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          <Plus className="size-4" aria-hidden /> Add to profiles
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add it to your profiles</DialogTitle>
          <DialogDescription>
            Copy the address, then paste it where each app keeps the link on your profile.
          </DialogDescription>
        </DialogHeader>
        <div className="on-stage flex flex-wrap items-center justify-between gap-3 rounded-lg bg-stage p-4 text-foreground">
          <ShortAddress
            host={new URL(pageUrl).host}
            code={`@${handle}`}
            className="min-w-0 truncate text-lg leading-snug"
          />
          <CopyButton value={pageUrl} label="Copy address" />
        </div>
        <ul className="-mx-6 -mb-6 divide-y border-t">
          {PROFILE_STEPS.map((app) => (
            <li key={app.platform}>
              <details className="group" name="profile-steps">
                <summary className="flex cursor-pointer list-none items-center gap-3 px-6 py-3.5 text-sm font-medium outline-none hover:bg-muted/60 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset [&::-webkit-details-marker]:hidden">
                  <SocialIcon platform={app.platform} className="size-4.5 shrink-0" />
                  <span className="flex-1">{app.name}</span>
                  <ChevronDown
                    className="size-4 text-muted-foreground transition-transform group-open:rotate-180"
                    aria-hidden
                  />
                </summary>
                <ol className="list-decimal space-y-1.5 pr-6 pb-4 pl-[4.25rem] text-sm marker:text-muted-foreground">
                  {app.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
                {"note" in app ? (
                  <p className="pr-6 pb-4 pl-[3.25rem] text-sm text-muted-foreground">{app.note}</p>
                ) : null}
              </details>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
