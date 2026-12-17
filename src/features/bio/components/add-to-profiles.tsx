"use client";

import { Plus } from "lucide-react";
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
import { ProfileStepsList } from "./profile-steps-list";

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
        <ProfileStepsList className="-mx-6 -mb-6 border-t" />
      </DialogContent>
    </Dialog>
  );
}
