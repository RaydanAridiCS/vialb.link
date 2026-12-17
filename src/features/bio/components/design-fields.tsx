"use client";

import { useId } from "react";
import { get, useWatch, type UseFormReturn } from "react-hook-form";
import { ChoiceGroup } from "@/components/choice-group";
import { ColorField } from "@/components/color-field";
import { ImageUpload } from "@/components/image-upload";
import { PalettePicker } from "@/components/palette-picker";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  BIO_BUTTON_STYLE_LABELS,
  BIO_BUTTON_STYLES,
  BIO_CORNER_LABELS,
  BIO_CORNERS,
  BIO_FONT_OPTIONS,
  BIO_FONTS,
  bioColorsSchema,
  colorsOfPalette,
  resolveLook,
  type BioColors,
  type BioStyle,
} from "@/lib/bio-style";
import type { BioFormValues } from "./form-values";
import { LookPicker } from "./look-picker";

const COLOR_LABELS: Record<keyof BioColors, string> = {
  background: "Background",
  text: "Text",
  button: "Buttons",
  buttonText: "Text on buttons",
  accent: "Links that stand out",
};

export function DesignFields({ form }: { form: UseFormReturn<BioFormValues> }) {
  const id = useId();
  const [theme, style, background] = useWatch({
    control: form.control,
    name: ["theme", "style", "background"],
  });
  const patch = (change: Partial<BioStyle>) =>
    form.setValue("style", { ...form.getValues("style"), ...change }, { shouldDirty: true });

  // Checked while choosing, so a colour that cannot be read is clear before saving.
  const problems: Partial<Record<keyof BioColors, string>> = {};
  if (style.colors) {
    for (const issue of bioColorsSchema.safeParse(style.colors).error?.issues ?? []) {
      problems[issue.path[0] as keyof BioColors] ??= issue.message;
    }
  }
  const serverProblem = get(form.formState.errors, "style.message") as string | undefined;
  const veil =
    Object.keys(problems).length === 0 ? resolveLook(theme, style, background !== null).veil : null;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Ready-made looks</CardTitle>
          <CardDescription>
            Pick one to start from. It sets the colours, buttons, corners and font below, and you can change
            each.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <LookPicker
            legend="Start from"
            theme={theme}
            style={style}
            onPick={(preset) => {
              form.setValue("theme", preset.theme, { shouldDirty: true });
              // How text sits on a background picture belongs to the picture, not to the look.
              form.setValue("style", { ...preset.style, panel: style.panel }, { shouldDirty: true });
            }}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Colours</CardTitle>
          <CardDescription>
            The palettes are always easy to read. Your own colours are checked.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-center justify-between gap-4">
            <Label htmlFor={`${id}-own`} className="font-normal">
              Use my own colours
            </Label>
            <Switch
              id={`${id}-own`}
              checked={style.colors !== null}
              onCheckedChange={(own) => patch({ colors: own ? colorsOfPalette(theme) : null })}
            />
          </div>
          {style.colors ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {(Object.keys(COLOR_LABELS) as (keyof BioColors)[]).map((key) => (
                <ColorField
                  key={key}
                  label={COLOR_LABELS[key]}
                  value={style.colors?.[key] ?? ""}
                  error={problems[key]}
                  onChange={(value) => style.colors && patch({ colors: { ...style.colors, [key]: value } })}
                />
              ))}
            </div>
          ) : (
            <PalettePicker
              name="theme"
              legend="Palette"
              value={theme}
              onChange={(key) => form.setValue("theme", key, { shouldDirty: true })}
            />
          )}
          {serverProblem ? (
            <p role="alert" className="text-sm text-destructive">
              {serverProblem}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Background picture</CardTitle>
          <CardDescription>Optional. It stays in place while your page scrolls over it.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <ImageUpload
            purpose="background"
            label="Picture behind the page"
            value={background}
            onChange={(value) => form.setValue("background", value, { shouldDirty: true })}
          />
          {background ? (
            <ChoiceGroup
              legend="Keep the text readable with"
              options={[
                { value: "veil", label: "A veil over the picture" },
                { value: "card", label: "A card under the text" },
              ]}
              value={style.panel}
              onChange={(panel) => patch({ panel })}
              hint={
                veil !== null && veil > 0.85
                  ? "Your text and background colours are close to each other, so the veil hides most of the picture. Use a card, or colours further apart."
                  : "The veil is as light as your colours allow on any picture."
              }
            />
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Shape and layout</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <ChoiceGroup
            legend="Buttons"
            options={BIO_BUTTON_STYLES.map((value) => ({ value, label: BIO_BUTTON_STYLE_LABELS[value] }))}
            value={style.buttons}
            onChange={(buttons) => patch({ buttons })}
          />
          <ChoiceGroup
            legend="Corners"
            options={BIO_CORNERS.map((value) => ({ value, label: BIO_CORNER_LABELS[value] }))}
            value={style.corners}
            onChange={(corners) => patch({ corners })}
          />
          <ChoiceGroup
            legend="Font"
            options={BIO_FONTS.map((value) => ({
              value,
              label: BIO_FONT_OPTIONS[value].label,
              style: { fontFamily: BIO_FONT_OPTIONS[value].family },
            }))}
            value={style.font}
            onChange={(font) => patch({ font })}
          />
          <ChoiceGroup
            legend="Your picture"
            options={[
              { value: "avatar", label: "Round, above your name" },
              { value: "hero", label: "Large, across the top" },
            ]}
            value={style.header}
            onChange={(header) => patch({ header })}
            hint="Large needs a picture. Without one, the round initial stays."
          />
          <ChoiceGroup
            legend="Social icons"
            options={[
              { value: "top", label: "Under the bio" },
              { value: "bottom", label: "At the end" },
            ]}
            value={style.socials}
            onChange={(socials) => patch({ socials })}
          />
        </CardContent>
      </Card>
    </div>
  );
}
