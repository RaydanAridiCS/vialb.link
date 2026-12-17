"use client";

import { LinkPreviewCard } from "@/features/showcase/link-preview-card";
import { hostOf } from "@/lib/typed-url";
import { sharePicture } from "../share-picture";
import type { LinkFormValues } from "./link-form";
import { QrPreview } from "./qr-preview";

/** Beside the form: the link as people will meet it, in a chat and as a QR code. Follows every keystroke. */
export function LinkFormPreview({
  values,
  shortUrl,
  hasPassword,
}: {
  values: LinkFormValues;
  shortUrl: string;
  /** Link previews never give away what is behind a password. */
  hasPassword: boolean;
}) {
  const url = new URL(shortUrl);
  const code = url.pathname.slice(1);
  const typed = values.destinationUrl;
  const title =
    values.ogTitle.trim() ||
    values.title.trim() ||
    (hasPassword ? "Password-protected link" : URL.canParse(typed) ? hostOf(typed) : "") ||
    "Your page title";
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
        title={title}
        host={url.host}
        code={code}
        imageUrl={sharePicture(values, url.host)}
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
