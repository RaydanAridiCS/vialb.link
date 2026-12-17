"use client";

import { Download, Share2, Wand2 } from "lucide-react";
import { useState } from "react";
import { useWatch, type UseFormReturn } from "react-hook-form";
import { PalettePicker } from "@/components/palette-picker";
import { Button } from "@/components/ui/button";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { APP_NAME, LIMITS } from "@/lib/constants";
import {
  CARD_HEADLINE_MAX,
  CARD_SUBLINE_MAX,
  CARD_TEMPLATE_LABELS,
  CARD_TEMPLATES,
  DEFAULT_CARD_DESIGN,
  type CardDesign,
} from "@/lib/social-card";
import { cn } from "@/lib/utils";
import type { LinkDto } from "@/server/services/dto";
import type { Discretion, SharedLook } from "../share-picture";
import type { DestinationPreview } from "../use-destination-preview";
import type { LinkFormValues } from "./link-form";
import { OptionGroup } from "./option-group";
import { SocialPreviews } from "./social-previews";
import { WebsitePreview } from "./website-preview";

type ImageMode = "none" | "card" | "url";

const MODES: { value: ImageMode; label: string; hint: string }[] = [
  { value: "none", label: "Automatic", hint: "The website's own picture, or a card with the title" },
  { value: "card", label: "Designed card", hint: "Made here, no upload needed" },
  { value: "url", label: "Image link", hint: "An image that is already online" },
];

/**
 * The link's social preview: what the website behind it says about itself, the owner's own words and picture instead
 * (a designed card, drawn by Vialb, or an image link), and mock-ups of how the result looks in WhatsApp, iMessage,
 * Slack and X. Lives inside the link form and edits its `ogTitle`, `ogDescription`, `ogImageUrl`
 * and `cardDesign` values.
 */
export function SocialCardStudio({
  form,
  siteUrl,
  link,
  look,
  destination,
  discretion,
}: {
  form: UseFormReturn<LinkFormValues>;
  siteUrl: string;
  link?: LinkDto;
  look: SharedLook;
  /** What the website says; `null` on an instance that does not read websites. */
  destination: DestinationPreview | null;
  discretion: Discretion;
}) {
  const [ogTitle, ogDescription, ogImageUrl, cardDesign, title, destinationUrl, customCode] = useWatch({
    control: form.control,
    name: ["ogTitle", "ogDescription", "ogImageUrl", "cardDesign", "title", "destinationUrl", "customCode"],
  });
  const [mode, setMode] = useState<ImageMode>(cardDesign ? "card" : ogImageUrl ? "url" : "none");
  const [dark, setDark] = useState(false);

  const siteHost = new URL(siteUrl).host;
  const found = discretion ? null : destination?.preview;
  const headlineSeed = (ogTitle.trim() || title.trim() || found?.title || "").slice(0, CARD_HEADLINE_MAX);

  function chooseMode(next: ImageMode) {
    setMode(next);
    // No `shouldDirty`: react-hook-form throws when it diffs a saved card object against `null`, and
    // nothing in this form reads the dirty state anyway.
    const touch = { shouldValidate: true } as const;
    if (next === "card") {
      form.setValue("cardDesign", cardDesign ?? { ...DEFAULT_CARD_DESIGN, headline: headlineSeed }, touch);
      form.setValue("ogImageUrl", "", touch);
    } else {
      form.setValue("cardDesign", null, touch);
      if (next === "none") form.setValue("ogImageUrl", "", touch);
    }
  }

  function updateCard(patch: Partial<CardDesign>) {
    form.setValue(
      "cardDesign",
      { ...(cardDesign ?? DEFAULT_CARD_DESIGN), ...patch },
      { shouldValidate: true },
    );
  }

  const { errors } = form.formState;
  const cardErrors = errors.cardDesign;
  const set = [
    ogTitle.trim() && "Own title",
    ogDescription.trim() && "own text",
    cardDesign ? "designed card" : ogImageUrl ? "own picture" : null,
  ]
    .filter(Boolean)
    .join(", ")
    .replace(/^./, (first) => first.toUpperCase());

  return (
    <OptionGroup
      icon={Share2}
      title="Social preview"
      hint="Title, text and picture when the link is shared"
      summary={set}
      invalid={Boolean(errors.ogTitle ?? errors.ogDescription ?? errors.ogImageUrl ?? errors.cardDesign)}
    >
      <p className="text-sm text-muted-foreground">
        What people see when this link is shared in WhatsApp, iMessage, Slack, X and other apps.
      </p>

      <div className="grid items-start gap-4 sm:grid-cols-2">
        <FormField
          control={form.control}
          name="ogTitle"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Preview title</FormLabel>
              <FormControl>
                <Input
                  maxLength={LIMITS.ogTitleMax}
                  placeholder={title || found?.title || "Defaults to the link title"}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="ogDescription"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Preview description</FormLabel>
              <FormControl>
                <Textarea
                  rows={2}
                  maxLength={LIMITS.ogDescriptionMax}
                  placeholder={found?.description ?? undefined}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      <fieldset className="space-y-3">
        <legend className="text-sm leading-none font-medium">Preview image</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {MODES.map((option) => (
            <label key={option.value} className="relative cursor-pointer">
              <input
                type="radio"
                name="social-image-mode"
                value={option.value}
                checked={mode === option.value}
                onChange={() => chooseMode(option.value)}
                className="peer sr-only"
              />
              <span className="block rounded-lg border bg-background px-3 py-2.5 peer-checked:border-primary peer-checked:ring-1 peer-checked:ring-primary peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
                <span className="block text-sm font-medium">{option.label}</span>
                <span className="block text-xs text-muted-foreground">{option.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {mode === "none" && destination ? (
        <WebsitePreview destination={destination} url={destinationUrl} discretion={discretion} />
      ) : null}

      {mode === "card" && cardDesign ? (
        <div className="space-y-5 rounded-xl border bg-background/60 p-4" data-testid="card-controls">
          <fieldset>
            <legend className="mb-2 text-sm leading-none font-medium">Layout</legend>
            <div className="grid grid-cols-3 gap-2">
              {CARD_TEMPLATES.map((template) => (
                <label key={template} className="relative cursor-pointer">
                  <input
                    type="radio"
                    name="card-template"
                    value={template}
                    checked={cardDesign.template === template}
                    onChange={() => updateCard({ template })}
                    className="peer sr-only"
                  />
                  <span className="block rounded-lg border bg-card py-2 text-center text-sm peer-checked:border-primary peer-checked:ring-1 peer-checked:ring-primary peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
                    {CARD_TEMPLATE_LABELS[template]}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <PalettePicker
            name="card-palette"
            legend="Colours"
            value={cardDesign.palette}
            onChange={(palette) => updateCard({ palette })}
          />

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="card-headline">Headline</Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={!headlineSeed || headlineSeed === cardDesign.headline}
                onClick={() => updateCard({ headline: headlineSeed })}
              >
                <Wand2 className="size-3.5" aria-hidden /> Use the title
              </Button>
            </div>
            <Input
              id="card-headline"
              value={cardDesign.headline}
              placeholder="The big text on the card"
              autoComplete="off"
              aria-invalid={Boolean(cardErrors?.headline)}
              onChange={(event) => updateCard({ headline: event.target.value })}
            />
            <p className="flex justify-between text-xs text-muted-foreground">
              <span
                role={cardErrors?.headline ? "alert" : undefined}
                className={cn(cardErrors?.headline && "text-destructive")}
              >
                {cardErrors?.headline?.message}
              </span>
              <span>
                {[...cardDesign.headline].length}/{CARD_HEADLINE_MAX}
              </span>
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="card-subline">Subtitle (optional)</Label>
            <Input
              id="card-subline"
              value={cardDesign.subline}
              placeholder="A line of detail underneath"
              autoComplete="off"
              aria-invalid={Boolean(cardErrors?.subline)}
              onChange={(event) => updateCard({ subline: event.target.value })}
            />
            <p className="flex justify-between text-xs text-muted-foreground">
              <span
                role={cardErrors?.subline ? "alert" : undefined}
                className={cn(cardErrors?.subline && "text-destructive")}
              >
                {cardErrors?.subline?.message}
              </span>
              <span>
                {[...cardDesign.subline].length}/{CARD_SUBLINE_MAX}
              </span>
            </p>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <Label htmlFor="card-host">Show the link&apos;s address</Label>
              <p className="text-xs text-muted-foreground">{siteHost} in the corner of the card.</p>
            </div>
            <Switch
              id="card-host"
              checked={cardDesign.showHost}
              onCheckedChange={(showHost) => updateCard({ showHost })}
            />
          </div>

          {link?.cardDesign ? (
            <Button variant="outline" size="sm" asChild>
              <a href={`/${encodeURIComponent(link.code)}/card?download=1`} download>
                <Download className="size-4" aria-hidden /> Download the saved card (PNG)
              </a>
            </Button>
          ) : null}
        </div>
      ) : null}

      {mode === "url" ? (
        <FormField
          control={form.control}
          name="ogImageUrl"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Image link</FormLabel>
              <FormControl>
                <Input type="url" placeholder="https://…/cover.png" {...field} />
              </FormControl>
              <FormDescription>Must be an https:// link to an image (1200×630 works best).</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
      ) : null}

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-display text-lg">How it will look</h3>
          <div className="flex items-center gap-2">
            <Label htmlFor="preview-dark" className="text-xs text-muted-foreground">
              Dark mode
            </Label>
            <Switch id="preview-dark" checked={dark} onCheckedChange={setDark} />
          </div>
        </div>
        <SocialPreviews
          title={look.title}
          description={look.description}
          host={siteHost}
          shortUrl={link?.shortUrl ?? `${siteUrl}/${customCode || "your-code"}`}
          siteName={APP_NAME}
          imageSrc={look.imageUrl}
          note={look.card.note}
          dark={dark}
        />
        <p className="text-xs text-muted-foreground">
          Approximate: each app changes its look from time to time, and some cache a link&apos;s preview for a
          while.
        </p>
      </div>
    </OptionGroup>
  );
}
