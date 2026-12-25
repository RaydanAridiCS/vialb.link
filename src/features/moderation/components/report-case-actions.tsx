"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog, type Confirmation } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { BanDialog } from "@/features/admin/components/ban-dialog";
import { actionMessage, type ActionError } from "@/lib/action-error";
import type { ReportCaseDto } from "@/server/services/abuse-report.service";
import { deleteReportedLinkAction, dismissReportsAction } from "../actions";

/** What an administrator can do about one reported link or page. */
export function ReportCaseActions({
  entry,
  isSelf,
}: {
  entry: Pick<ReportCaseDto, "target" | "label" | "state" | "owner">;
  /** The reported thing is their own. Nobody can ban themselves. */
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
  const dismiss = useAction(dismissReportsAction, callbacks("Reports closed"));
  const remove = useAction(deleteReportedLinkAction, callbacks("Link deleted"));
  const busy = dismiss.isPending || remove.isPending;
  const { target, owner, label, state } = entry;
  const canBan = target.type === "bio_page" && owner !== null && !owner.banned && !isSelf;

  return (
    <div className="flex flex-wrap gap-2">
      <ConfirmDialog confirmation={confirming} onClose={() => setConfirming(null)} />
      {target.type === "link" && state !== "deleted" ? (
        <Button
          variant="destructive"
          disabled={busy}
          onClick={() =>
            setConfirming({
              title: `Delete /${label}?`,
              description:
                "The link stops working for everyone and its owner can't bring it back. Nobody can use this short code again. This can't be undone.",
              action: "Delete link",
              destructive: true,
              onConfirm: () => remove.execute({ linkId: target.id }),
            })
          }
        >
          Delete link
        </Button>
      ) : null}
      {canBan ? (
        <Button variant="destructive" disabled={busy} onClick={() => setBanning(true)}>
          Ban owner
        </Button>
      ) : null}
      <Button variant="outline" disabled={busy} onClick={() => dismiss.execute(target)}>
        {state === "online" ? "Nothing wrong" : "Close"}
      </Button>
      {owner ? (
        <Button asChild variant="ghost">
          <Link href={`/admin/users/${encodeURIComponent(owner.id)}`}>Open account</Link>
        </Button>
      ) : null}
      {owner ? <BanDialog user={owner} open={banning} onClose={() => setBanning(false)} /> : null}
    </div>
  );
}
