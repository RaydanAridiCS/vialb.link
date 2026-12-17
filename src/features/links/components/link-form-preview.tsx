"use client";

import { LinkPreviewCard } from "@/features/showcase/link-preview-card";
import type { SharedLook } from "../share-picture";
import type { LinkFormValues } from "./link-form";
import { QrPreview } from "./qr-preview";

/** Beside the form: the link as people will meet it, in a chat and as a QR code. Follows every keystroke. */
export function LinkFormPreview({
  values,
  shortUrl,
  look,
}: {
  values: LinkFormValues;
  shortUrl: string;
  look: SharedLook;
}) {
  const url = new URL(shortUrl);
  const typed = values.destinationUrl;
  return (
    <aside
      aria-label="Live preview"
      className="relative isolate overflow-hidden rounded-xl bg-stage p-5 text-stage-foreground lg:sticky lg:top-8 lg:self-start"
    >
      <span
        aria-hidden
        className="absolute inset-y-0 left-[62%] -z-10 w-28 -translate-x-1/2 -skew-x-[21.8deg] bg-stage-band"
      />
      <h2 className="font-display text-lg leading-tight">When you share it</h2>
      <LinkPreviewCard
        className="mt-3"
        title={look.title}
        host={url.host}
        code={url.pathname.slice(1)}
        imageUrl={look.imageUrl}
        note={look.card.note}
      />
      <h2 className="mt-6 font-display text-lg leading-tight">When you print it</h2>
      <div className="mt-3 flex justify-center rounded-xl bg-white p-4 text-ink">
        <QrPreview
          value={shortUrl}
          fg={values.qrFgColor}
          bg={values.qrBgColor}
          ecc={values.qrEcc}
          frame={values.qrFrame}
          frameText={values.qrFrameText}
          shape={values.qrShape}
          logoUrl={values.qrLogo?.url}
          size={168}
          className="border-0"
        />
      </div>
      <p className="mt-3 truncate text-sm text-stage-foreground/75">
        {typed ? `Opens ${typed.replace(/^https?:\/\/(www\.)?/, "")}` : null}
      </p>
    </aside>
  );
}
