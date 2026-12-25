"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog, type Confirmation } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { actionMessage, type ActionError } from "@/lib/action-error";
import { setUserRoleAction, unbanUserAction } from "../actions";
import { BanDialog } from "./ban-dialog";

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
  const callbacks = (done: string) => ({
    onSuccess: () => {
      toast.success(done);
      router.refresh();
    },
    onError: ({ error }: { error: { serverError?: ActionError } }) =>
      toast.error(actionMessage(error, "Action failed")),
  });
  const unban = useAction(unbanUserAction, callbacks("Unbanned"));
  const setRole = useAction(setUserRoleAction, callbacks("Role changed"));
  const busy = unban.isPending || setRole.isPending;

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

      <BanDialog user={user} open={banning} onClose={() => setBanning(false)} />
    </>
  );
}
