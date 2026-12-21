"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog, type Confirmation } from "@/components/confirm-dialog";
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
import { actionMessage, type ActionError } from "@/lib/action-error";
import { banUserAction, setUserRoleAction, unbanUserAction } from "../actions";

/** Ban, unban and role buttons for one account's admin page. */
export function UserModeration({
  user,
  isSelf,
}: {
  user: { id: string; name: string; email: string; role: string | null; banned: boolean };
  isSelf: boolean;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState<Confirmation | null>(null);
  const [banning, setBanning] = useState(false);
  const [reason, setReason] = useState("");
  const callbacks = (done: string) => ({
    onSuccess: () => {
      toast.success(done);
      router.refresh();
    },
    onError: ({ error }: { error: { serverError?: ActionError } }) =>
      toast.error(actionMessage(error, "Action failed")),
  });
  const ban = useAction(banUserAction, {
    ...callbacks("Banned"),
    onSettled: () => {
      setBanning(false);
      setReason("");
    },
  });
  const unban = useAction(unbanUserAction, callbacks("Unbanned"));
  const setRole = useAction(setUserRoleAction, callbacks("Role changed"));
  const busy = ban.isPending || unban.isPending || setRole.isPending;

  if (isSelf) return <p className="text-sm text-muted-foreground">This is your own account.</p>;

  return (
    <>
      <ConfirmDialog confirmation={confirming} onClose={() => setConfirming(null)} />
      {user.role === "admin" ? (
        <Button
          variant="outline"
          disabled={busy}
          onClick={() =>
            setConfirming({
              title: `Make ${user.name} a regular user?`,
              description: `${user.email} keeps their links but can no longer open the admin area.`,
              action: "Make regular user",
              onConfirm: () => setRole.execute({ userId: user.id, role: "user" }),
            })
          }
        >
          Make regular user
        </Button>
      ) : (
        <Button
          variant="outline"
          disabled={busy}
          onClick={() =>
            setConfirming({
              title: `Make ${user.name} an administrator?`,
              description: `${user.email} will be able to see and delete every link, ban people and change this instance's settings.`,
              action: "Make admin",
              onConfirm: () => setRole.execute({ userId: user.id, role: "admin" }),
            })
          }
        >
          Make admin
        </Button>
      )}
      {user.banned ? (
        <Button variant="outline" disabled={busy} onClick={() => unban.execute({ userId: user.id })}>
          {unban.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
          Unban
        </Button>
      ) : (
        <Button variant="destructive" disabled={busy} onClick={() => setBanning(true)}>
          Ban user
        </Button>
      )}

      <AlertDialog open={banning} onOpenChange={(open) => !ban.isPending && setBanning(open)}>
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
                pictures go offline. Their short links keep working: disable them in the list on this page.
                You can unban them later.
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
    </>
  );
}
