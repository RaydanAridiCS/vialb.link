import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { LinkCard } from "./link-card";

/** A shared link in a chat, with the picture and title of the page it leads to. */
export function LinkPreviewCard({
  title,
  host,
  code,
  imageUrl,
  note = null,
  message,
  className,
  style,
}: {
  title: string;
  host: string;
  code: string;
  /** Any picture; it is cropped to the 1.91:1 that chat apps use. `null` shows the automatic card. */
  imageUrl: string | null;
  /** Small line on the automatic card. */
  note?: string | null;
  message?: string;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div
      className={cn("rounded-xl rounded-br-sm bg-card p-1.5 text-card-foreground", className)}
      style={style}
    >
      <div className="overflow-hidden rounded-lg bg-muted">
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- a data address or a small remote picture
          <img src={imageUrl} alt="" className="block aspect-[1.91] w-full object-cover" />
        ) : (
          <LinkCard title={title} note={note} address={`${host}/${code}`} />
        )}
        <div className="px-3 py-2.5">
          <p className="truncate text-sm font-semibold">{title}</p>
          <p className="truncate text-xs text-muted-foreground">{host}</p>
        </div>
      </div>
      <p className="px-2 pt-2 pb-1 text-sm">
        {message ? `${message} ` : null}
        <span className="text-primary">
          {host}/{code}
        </span>
      </p>
    </div>
  );
}
