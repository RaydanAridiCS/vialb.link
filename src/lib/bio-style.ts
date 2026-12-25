import { z } from "zod";
import { HEX_COLOR_PATTERN } from "@/lib/constants";
import { PALETTES, type PaletteKey } from "@/lib/palettes";
import { contrastRatio } from "@/lib/qr-options";
import { mixHex } from "@/lib/social-card";

/**
 * How a bio page looks: either a fixed palette or the owner's own colours, plus shape, font and layout. Whatever the
 * owner picks, text stays readable: own colours are refused below 4.5:1, and a background picture is covered exactly
 * as much as its worst pixel requires.
 */
export const BIO_MIN_CONTRAST = 4.5;

const hex = z
  .string()
  .trim()
  .regex(HEX_COLOR_PATTERN, "Use a colour like #1F1B16")
  .transform((value) => value.toUpperCase());

export const bioColorsSchema = z
  .object({ background: hex, text: hex, button: hex, buttonText: hex, accent: hex })
  .strict()
  .superRefine((colors, ctx) => {
    if (contrastRatio(colors.text, colors.background) < BIO_MIN_CONTRAST) {
      ctx.addIssue({
        code: "custom",
        path: ["text"],
        message: "This text is hard to read on the background. Pick a darker or lighter one.",
      });
    }
    if (contrastRatio(colors.buttonText, colors.button) < BIO_MIN_CONTRAST) {
      ctx.addIssue({
        code: "custom",
        path: ["buttonText"],
        message: "This text is hard to read on the buttons. Pick a darker or lighter one.",
      });
    }
  });
export type BioColors = z.output<typeof bioColorsSchema>;

export const BIO_BUTTON_STYLES = ["filled", "outline", "shadow"] as const;
export type BioButtonStyle = (typeof BIO_BUTTON_STYLES)[number];
export const BIO_BUTTON_STYLE_LABELS: Record<BioButtonStyle, string> = {
  filled: "Filled",
  outline: "Outline",
  shadow: "Hard shadow",
};

export const BIO_CORNERS = ["square", "rounded", "round"] as const;
export type BioCorners = (typeof BIO_CORNERS)[number];
export const BIO_CORNER_LABELS: Record<BioCorners, string> = {
  square: "Square",
  rounded: "Rounded",
  round: "Round",
};

export const BIO_FONTS = ["default", "clean", "serif", "mono", "system"] as const;
export type BioFont = (typeof BIO_FONTS)[number];
/** Only fonts the site already loads or every device has, so a choice never costs visitors a download. */
export const BIO_FONT_OPTIONS: Record<BioFont, { label: string; family: string }> = {
  default: { label: "Default", family: "var(--font-figtree), sans-serif" },
  clean: { label: "Clean", family: "var(--font-figtree), sans-serif" },
  serif: { label: "Serif", family: "Georgia, 'Times New Roman', serif" },
  mono: { label: "Typewriter", family: "var(--font-geist-mono), monospace" },
  system: { label: "Device font", family: "system-ui, sans-serif" },
};

export const bioStyleSchema = z
  .object({
    /** `null` uses the palette's colours. */
    colors: bioColorsSchema.nullable(),
    buttons: z.enum(BIO_BUTTON_STYLES),
    corners: z.enum(BIO_CORNERS),
    font: z.enum(BIO_FONTS),
    /** A round picture above the name, or a large one across the top. */
    header: z.enum(["avatar", "hero"]),
    socials: z.enum(["top", "bottom"]),
    /** What keeps text readable on a background picture: a veil over all of it, or a card under the text. */
    panel: z.enum(["veil", "card"]),
  })
  .strict();
export type BioStyle = z.output<typeof bioStyleSchema>;

/** How every page looked before there was a choice. */
export const DEFAULT_BIO_STYLE: BioStyle = {
  colors: null,
  buttons: "filled",
  corners: "rounded",
  font: "default",
  header: "avatar",
  socials: "top",
  panel: "veil",
};

/** A stored style; anything this version does not understand falls back to the default. */
export function readBioStyle(value: unknown): BioStyle {
  if (value === null || value === undefined) return DEFAULT_BIO_STYLE;
  const result = bioStyleSchema.safeParse(value);
  return result.success ? result.data : DEFAULT_BIO_STYLE;
}

/** The palette's colours as a starting point for the owner's own. */
export function colorsOfPalette(key: PaletteKey): BioColors {
  const palette = PALETTES[key];
  return {
    background: palette.bg,
    text: palette.fg,
    button: palette.button,
    buttonText: palette.buttonFg,
    accent: palette.accent,
  };
}

/** Everything the page needs to draw itself. */
export interface BioLook {
  bg: string;
  /** Around the page on a wide screen, where it is a panel in the middle: `bg`, a step towards the text. */
  surround: string;
  fg: string;
  muted: string;
  button: string;
  buttonFg: string;
  accent: string;
  accentFg: string;
  buttons: BioButtonStyle;
  /** For the hard shadow: whichever colour can be told apart from the buttons. */
  shadow: string;
  radius: string;
  fontFamily: string;
  /** Whether names and headings use the site's display font. */
  displayFont: boolean;
  header: BioStyle["header"];
  socials: BioStyle["socials"];
  /** With a background picture: how opaque the veil of `bg` over it is, or `null` for the card. */
  veil: number | null;
}

/** The first of these that is readable on `color`. Black or white always is. */
function readableOn(color: string, ...candidates: string[]): string {
  return (
    [...candidates, "#FFFFFF", "#000000"].find((c) => contrastRatio(c, color) >= BIO_MIN_CONTRAST) ??
    "#000000"
  );
}

/** Quieter than the text, but never below the limit. */
function mutedOf(text: string, background: string): string {
  for (const share of [0.35, 0.25, 0.15]) {
    const color = mixHex(text, background, share);
    if (contrastRatio(color, background) >= BIO_MIN_CONTRAST) return color;
  }
  return text;
}

/** How opaque a veil of `background` must be for `text` to be readable over any picture at all. */
export function veilFor(text: string, background: string): number {
  for (let opacity = 55; opacity < 100; opacity += 5) {
    const worst = ["#000000", "#FFFFFF"].map((pixel) => mixHex(background, pixel, 1 - opacity / 100));
    if (worst.every((color) => contrastRatio(text, color) >= BIO_MIN_CONTRAST)) return opacity / 100;
  }
  return 1;
}

const RADIUS: Record<BioCorners, string> = { square: "0px", rounded: "0.5rem", round: "1.75rem" };

export function resolveLook(theme: PaletteKey, style: BioStyle, hasPicture: boolean): BioLook {
  const palette = PALETTES[theme];
  const own = style.colors;
  const bg = own?.background ?? palette.bg;
  const fg = own?.text ?? palette.fg;
  const accent = own?.accent ?? palette.accent;
  const button = own?.button ?? palette.button;
  const veiled = hasPicture && style.panel === "veil";
  return {
    bg,
    surround: mixHex(bg, fg, 0.1),
    fg,
    // Over a picture only the main text colour is checked, so everything uses it.
    muted: veiled ? fg : own ? mutedOf(fg, bg) : palette.muted,
    button,
    buttonFg: own?.buttonText ?? palette.buttonFg,
    accent,
    accentFg: readableOn(accent, bg, fg),
    buttons: style.buttons,
    shadow: contrastRatio(fg, button) >= 1.5 ? fg : accent,
    radius: RADIUS[style.corners],
    fontFamily: BIO_FONT_OPTIONS[style.font].family,
    displayFont: style.font === "default",
    header: style.header,
    socials: style.socials,
    veil: veiled ? veilFor(fg, bg) : null,
  };
}
