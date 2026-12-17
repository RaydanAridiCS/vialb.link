import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { hostOf } from "@/lib/typed-url";
import { cn } from "@/lib/utils";
import type { Discretion } from "../share-picture";
import type { DestinationPreview } from "../use-destination-preview";

/** Under "Automatic": what was found on the website behind the link, and a way to look again. */
export function WebsitePreview({
  destination: { preview, isReading, refresh },
  url,
  discretion,
}: {
  destination: DestinationPreview;
  url: string;
  discretion: Discretion;
}) {
  if (discretion) {
    return (
      <p className="rounded-lg border bg-background px-3.5 py-3 text-sm text-muted-foreground">
        {discretion === "password"
          ? "This link has a password, so its preview never shows what is behind it. It gets a card with your title."
          : "This link has a content warning, so its preview does not show the page. It gets a card with your title."}
      </p>
    );
  }
  if (!URL.canParse(url)) return null;
  const host = hostOf(url);
  const said = preview?.title ?? preview?.description;
  return (
    <div
      className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-lg border bg-background p-3"
      data-testid="website-preview"
      aria-busy={isReading}
    >
      {preview?.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- the website's own picture, shown as apps will show it
        <img
          src={preview.imageUrl}
          alt="The website's share picture"
          className="aspect-[1.91] w-28 shrink-0 rounded-md bg-muted object-cover"
        />
      ) : null}
      <div className="min-w-0 grow basis-52">
        <p className="truncate text-sm font-medium">
          {isReading && !preview ? `Reading ${host}…` : (preview?.title ?? host)}
        </p>
        <p className="line-clamp-2 text-xs text-muted-foreground">
          {!preview
            ? "Its own title and picture are used."
            : !preview.reached && !said
              ? "The website did not answer. Until it does, the link gets a card with its title."
              : preview.imageUrl
                ? (preview.description ?? "Found on the website.")
                : "The website has no share picture, so the link gets a card with its title."}
        </p>
      </div>
      <Button type="button" variant="outline" size="sm" onClick={refresh} disabled={isReading}>
        <RefreshCw className={cn("size-3.5", isReading && "motion-safe:animate-spin")} aria-hidden />
        Refresh from website
      </Button>
    </div>
  );
}
