"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { actionMessage } from "@/lib/action-error";
import type { InstanceBranding } from "@/lib/branding";
import type { LinkDto } from "@/server/services/dto";
import { savePreviewPageAction, setPreviewPageAction } from "../actions";
import { PreviewPageFields, previewDraftFrom, previewInputFrom } from "./preview-page-fields";

/** Optional "you are about to leave" page for one link: the visitor sees the destination and chooses to continue. */
export function PreviewPageCard({
  link,
  pixelsEnabled,
  branding = {},
}: {
  link: LinkDto;
  pixelsEnabled: boolean;
  branding?: InstanceBranding;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState(() => previewDraftFrom(link.previewPage));
  const toggle = useAction(setPreviewPageAction, {
    onSuccess: ({ data }) => {
      toast.success(data.enabled ? "Preview page is on" : "Preview page is off");
      router.refresh();
    },
    onError: ({ error }) => toast.error(actionMessage(error, "Could not change the preview page")),
  });
  const save = useAction(savePreviewPageAction, {
    onSuccess: () => {
      toast.success("Preview page saved");
      router.refresh();
    },
    onError: ({ error }) => toast.error(actionMessage(error, "Could not save the preview page")),
  });
  const hasPixels = pixelsEnabled && link.pixels !== null;
  return (
    <Card data-testid="preview-page-card">
      <CardHeader>
        <CardTitle className="font-display text-xl">Preview page</CardTitle>
        <CardDescription>
          Show visitors where the link goes, with a Continue button, instead of redirecting at once. Useful
          for links shared in public places, and for adding a word of your own first.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-4">
            <Label htmlFor="preview-page-switch">Show a preview before redirecting</Label>
            <Switch
              id="preview-page-switch"
              checked={link.previewInterstitial}
              disabled={toggle.isPending}
              onCheckedChange={(checked) => toggle.execute({ id: link.id, enabled: checked })}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            A visit is counted when the preview is shown, even if the visitor does not continue. Retargeting
            pixels cannot be used together with it
            {hasPixels ? " (remove this link's pixels first)" : ""}. With a password, the preview comes after
            it.
          </p>
        </div>
        {link.previewInterstitial ? (
          <form
            className="space-y-6"
            onSubmit={(event) => {
              event.preventDefault();
              save.execute({ id: link.id, page: previewInputFrom(draft) });
            }}
          >
            <PreviewPageFields
              value={draft}
              onChange={setDraft}
              destination={link.destinationUrl}
              code={link.code}
              branding={branding}
              disabled={save.isPending}
            />
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              Save preview page
            </Button>
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}
