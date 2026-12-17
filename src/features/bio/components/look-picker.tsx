"use client";

import { useId } from "react";
import { BIO_LOOKS, type BioLookPreset } from "@/lib/bio-looks";
import { resolveLook, type BioStyle } from "@/lib/bio-style";
import type { PaletteKey } from "@/lib/palettes";
import { cn } from "@/lib/utils";
import { buttonStyle } from "./bio-blocks-view";

/** Whether a page still looks exactly like a ready-made look. How text sits on a background picture does not count. */
function isLook(preset: BioLookPreset, theme: PaletteKey, style: BioStyle): boolean {
  const { panel: _, ...wanted } = preset.style;
  const { panel: __, ...has } = style;
  return (
    preset.theme === theme &&
    (Object.keys(wanted) as (keyof typeof wanted)[]).every(
      (key) => JSON.stringify(wanted[key]) === JSON.stringify(has[key]),
    )
  );
}

/** Ready-made looks as tiny pages. Picking one is only a starting point: it fills in the same choices as below it. */
export function LookPicker({
  legend,
  theme,
  style,
  onPick,
  className,
}: {
  legend: string;
  theme: PaletteKey;
  style: BioStyle;
  onPick: (preset: BioLookPreset) => void;
  className?: string;
}) {
  const id = useId();
  return (
    <fieldset className={className}>
      <legend className="mb-3 text-sm leading-none font-medium">{legend}</legend>
      <div className="grid grid-cols-3 gap-x-3 gap-y-4 sm:grid-cols-4 xl:grid-cols-6">
        {BIO_LOOKS.map((preset) => (
          <label key={preset.id} className="group cursor-pointer">
            <input
              type="radio"
              name={id}
              value={preset.id}
              checked={isLook(preset, theme, style)}
              onChange={() => onPick(preset)}
              className="peer sr-only"
            />
            <LookThumbnail
              preset={preset}
              className="ring-offset-2 ring-offset-card transition-transform group-hover:-translate-y-0.5 peer-checked:ring-2 peer-checked:ring-primary peer-focus-visible:ring-3 peer-focus-visible:ring-ring"
            />
            <span className="mt-2 block text-center text-xs text-muted-foreground peer-checked:font-medium peer-checked:text-foreground">
              {preset.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function LookThumbnail({ preset, className }: { preset: BioLookPreset; className?: string }) {
  const look = resolveLook(preset.theme, preset.style, false);
  const button = buttonStyle(look);
  const radius = look.radius === "0px" ? 0 : look.radius === "0.5rem" ? 3 : 99;
  const hero = look.header === "hero";
  return (
    <span
      aria-hidden
      className={cn("flex aspect-[4/5] flex-col items-center rounded-md border px-[12%]", className)}
      style={{ background: look.bg, color: look.fg, fontFamily: look.fontFamily }}
    >
      {hero ? (
        <span
          className="-mx-[16%] h-[34%] w-[132%] rounded-t-[5px]"
          style={{ background: look.accent, opacity: 0.85 }}
        />
      ) : (
        <span
          className="mt-[14%] aspect-square w-[32%] shrink-0 rounded-full"
          style={{ background: look.accent }}
        />
      )}
      <span
        className={cn("mt-1.5 text-sm leading-none", look.displayFont ? "font-display" : "font-semibold")}
      >
        Aa
      </span>
      <span className="mt-2 grid w-full gap-1">
        {[0, 1, 2].map((row) => (
          <span
            key={row}
            className="block h-2"
            style={{
              ...button,
              borderWidth: look.buttons === "outline" ? 1 : undefined,
              boxShadow: look.buttons === "shadow" ? `1.5px 1.5px 0 0 ${look.shadow}` : undefined,
              borderRadius: radius,
            }}
          />
        ))}
      </span>
    </span>
  );
}
