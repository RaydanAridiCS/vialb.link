"use client";

import { useId, useMemo } from "react";
import { ImageUpload, type UploadedImage } from "@/components/image-upload";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { InstanceBranding } from "@/lib/branding";
import {
  cleanPreviewPage,
  PREVIEW_PAGE_LIMITS,
  PREVIEW_WARNING_LABELS,
  PREVIEW_WARNINGS,
  type PreviewPageInput,
  type PreviewPageText,
  type PreviewWarning,
} from "@/lib/preview-page";
import { interstitialHtml } from "@/lib/static-pages";

/** What the editor holds while someone types. Empty strings mean "none". */
export interface PreviewPageDraft {
  heading: string;
  message: string;
  buttonText: string;
  warning: PreviewWarning;
  image: UploadedImage | null;
}

export const EMPTY_PREVIEW_PAGE: PreviewPageDraft = {
  heading: "",
  message: "",
  buttonText: "",
  warning: "none",
  image: null,
};

export function previewDraftFrom(
  page: (PreviewPageText & { imageId: string | null; imageUrl: string | null }) | null,
): PreviewPageDraft {
  if (!page) return EMPTY_PREVIEW_PAGE;
  return {
    heading: page.heading ?? "",
    message: page.message ?? "",
    buttonText: page.buttonText ?? "",
    warning: page.warning,
    image: page.imageId && page.imageUrl ? { id: page.imageId, url: page.imageUrl } : null,
  };
}

export function previewInputFrom(draft: PreviewPageDraft): PreviewPageInput {
  const { image, ...text } = draft;
  return { ...text, imageId: image?.id ?? null };
}

/** The owner's content for the preview page, next to the page itself as visitors will see it. */
export function PreviewPageFields({
  value,
  onChange,
  destination,
  code,
  branding,
  disabled = false,
}: {
  value: PreviewPageDraft;
  onChange: (value: PreviewPageDraft) => void;
  destination: string;
  code: string;
  branding: InstanceBranding;
  disabled?: boolean;
}) {
  const id = useId();
  const set = (patch: Partial<PreviewPageDraft>) => onChange({ ...value, ...patch });
  const html = useMemo(() => {
    const cleaned = cleanPreviewPage(value);
    const text = cleaned.ok ? cleaned.value : value;
    return interstitialHtml(destination || "https://example.com/", code, branding, undefined, {
      inert: true,
      page:
        text || value.image
          ? {
              heading: text?.heading || null,
              message: text?.message || null,
              buttonText: text?.buttonText || null,
              warning: value.warning,
              imageUrl: value.image?.url ?? null,
            }
          : null,
    });
  }, [value, destination, code, branding]);

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor={`${id}-heading`}>Heading (optional)</Label>
          <Input
            id={`${id}-heading`}
            dir="auto"
            maxLength={PREVIEW_PAGE_LIMITS.heading}
            value={value.heading}
            disabled={disabled}
            onChange={(e) => set({ heading: e.target.value })}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${id}-message`}>Message (optional)</Label>
          <Textarea
            id={`${id}-message`}
            dir="auto"
            rows={4}
            maxLength={PREVIEW_PAGE_LIMITS.message}
            value={value.message}
            disabled={disabled}
            onChange={(e) => set({ message: e.target.value })}
          />
        </div>
        <ImageUpload
          purpose="preview"
          label="Picture (optional)"
          value={value.image}
          disabled={disabled}
          onChange={(image) => set({ image })}
        />
        <div className="space-y-2">
          <Label htmlFor={`${id}-warning`}>Warning</Label>
          <Select
            value={value.warning}
            disabled={disabled}
            onValueChange={(warning) => set({ warning: warning as PreviewWarning })}
          >
            <SelectTrigger id={`${id}-warning`} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PREVIEW_WARNINGS.map((warning) => (
                <SelectItem key={warning} value={warning}>
                  {PREVIEW_WARNING_LABELS[warning]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${id}-button`}>Button text (optional)</Label>
          <Input
            id={`${id}-button`}
            dir="auto"
            maxLength={PREVIEW_PAGE_LIMITS.buttonText}
            placeholder="Continue"
            value={value.warning === "adult" ? "" : value.buttonText}
            disabled={disabled || value.warning === "adult"}
            onChange={(e) => set({ buttonText: e.target.value })}
          />
          <p className="text-xs text-muted-foreground">
            {value.warning === "adult"
              ? "With the 18+ warning the button always asks for the visitor's age."
              : "The site's name is always shown next to it."}
          </p>
        </div>
      </div>
      <div className="space-y-2">
        <p className="text-sm font-medium">What visitors see</p>
        {/* The real page, without scripts, links or access to this one. */}
        <iframe
          title="Preview of the page visitors see"
          sandbox=""
          srcDoc={html}
          className="h-[32rem] w-full rounded-lg border"
        />
      </div>
    </div>
  );
}
