"use client";

import { ImagePlus, Loader2, X } from "lucide-react";
import { useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { LIMITS } from "@/lib/constants";
import { MEDIA_ACCEPT, type MediaPurpose } from "@/lib/media";

export interface UploadedImage {
  id: string;
  url: string;
}

/** Picks and uploads one picture right away; the form around it only stores the returned id. */
export function ImageUpload({
  purpose,
  value,
  onChange,
  label,
  hint,
  disabled = false,
}: {
  purpose: MediaPurpose;
  value: UploadedImage | null;
  onChange: (value: UploadedImage | null) => void;
  label: string;
  hint?: string;
  disabled?: boolean;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    setError(null);
    if (file.size > LIMITS.mediaUploadMaxBytes) {
      setError(`Pictures can be at most ${LIMITS.mediaUploadMaxBytes / 1024 / 1024} MB`);
      return;
    }
    setBusy(true);
    try {
      const response = await fetch(`/api/app/media?purpose=${purpose}`, {
        method: "POST",
        headers: { "Content-Type": file.type || "application/octet-stream" },
        body: file,
      });
      const body = (await response.json().catch(() => null)) as
        (UploadedImage & { error?: undefined }) | { error: { message: string } } | null;
      if (response.ok && body && !body.error) onChange({ id: body.id, url: body.url });
      else setError(body?.error?.message ?? "The picture could not be uploaded. Try again.");
    } catch {
      setError("The picture could not be uploaded. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <p id={`${id}-label`} className="text-sm font-medium">
        {label}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        {value ? (
          // A plain <img>: the file is already small and comes from this site.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value.url} alt="" className="h-16 max-w-32 rounded-md border object-cover" />
        ) : null}
        <input
          ref={input}
          type="file"
          accept={MEDIA_ACCEPT}
          className="sr-only"
          aria-labelledby={`${id}-label`}
          aria-describedby={`${id}-hint`}
          tabIndex={-1}
          disabled={disabled || busy}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void upload(file);
          }}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || busy}
          onClick={() => input.current?.click()}
        >
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ImagePlus aria-hidden />}
          {busy ? "Uploading" : value ? "Replace" : "Upload a picture"}
        </Button>
        {value ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={disabled || busy}
            onClick={() => onChange(null)}
          >
            <X aria-hidden /> Remove
          </Button>
        ) : null}
      </div>
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        {hint ?? "PNG, JPEG, WebP, GIF or AVIF, up to 5 MB. Location data is removed."}
      </p>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
