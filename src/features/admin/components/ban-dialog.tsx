"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { actionMessage } from "@/lib/action-error";
import { banUserAction } from "../actions";

/** Says what a ban does, asks for a reason, and bans. */
export function BanDialog({
  user,
  open,
  onClose,
}: {
  user: { id: string; name: string; email: string };
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const ban = useAction(banUserAction, {
    onSuccess: () => {
      toast.success("Banned");
      router.refresh();
    },
    onError: ({ error }) => toast.error(actionMessage(error, "Action failed")),
    onSettled: () => {
      setReason("");
      onClose();
    },
  });

  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && !ban.isPending && onClose()}>
      <AlertDialogContent>
        <form
          className="contents"
          onSubmit={(e) => {
            e.preventDefault();
            ban.execute({ userId: user.id, reason: reason.trim() || undefined });
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>Ban {user.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              {user.email} is signed out everywhere, their API keys stop working, and their bio page and
              pictures go offline. Their short links keep working: disable them in the list on their account
              page. You can unban them later.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2">
            <Label htmlFor="ban-reason">Reason (optional, kept in the admin log)</Label>
            <Textarea
              id="ban-reason"
              value={reason}
              maxLength={200}
              rows={2}
              placeholder="For example: phishing links"
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel type="button" disabled={ban.isPending}>
              Cancel
            </AlertDialogCancel>
            <Button type="submit" variant="destructive" disabled={ban.isPending}>
              {ban.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              Ban user
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
