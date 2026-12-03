"use client";

import { Play } from "lucide-react";
import { useState } from "react";
import { EMBED_PROVIDER_LABELS, type Embed } from "@/lib/embeds";
import { cn } from "@/lib/utils";

/**
 * A video or song. Nothing is loaded from the provider until the visitor asks for it, so just opening the page tells
 * YouTube and the others nothing.
 */
export function EmbedBlock({
  embed,
  label,
  inert = false,
  className,
  radius,
  style,
}: {
  embed: Embed;
  label: string;
  inert?: boolean;
  className?: string;
  radius?: string;
  /** Only for the button; a player brings its own colours. */
  style?: React.CSSProperties;
}) {
  const [open, setOpen] = useState(false);
  const provider = EMBED_PROVIDER_LABELS[embed.provider];
  const name = label || `${embed.ratio ? "Video" : "Music"} on ${provider}`;

  if (open && !inert) {
    return (
      <iframe
        src={embed.src}
        title={name}
        className={cn("block w-full border-0", className)}
        style={{
          borderRadius: radius,
          ...(embed.ratio ? { aspectRatio: String(embed.ratio) } : { height: embed.height ?? 152 }),
        }}
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
        // The player may not move the page itself somewhere else.
        sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation allow-forms"
        // YouTube refuses to play when it is not told which site is showing it.
        referrerPolicy="strict-origin-when-cross-origin"
      />
    );
  }
  const content = (
    <>
      <Play className="size-5 shrink-0 fill-current" aria-hidden />
      <span className="min-w-0 text-left">
        <span className="block font-medium" dir="auto">
          {name}
        </span>
        <span className="block text-xs">Loads the {provider} player here</span>
      </span>
    </>
  );
  const box = cn("flex w-full items-center gap-3 px-5 py-4", className);
  return inert ? (
    <span className={box} style={{ ...style, borderRadius: radius }}>
      {content}
    </span>
  ) : (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className={cn("cursor-pointer", box)}
      style={{ ...style, borderRadius: radius }}
    >
      {content}
    </button>
  );
}
