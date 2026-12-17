import { DEFAULT_BIO_STYLE, type BioColors, type BioStyle } from "@/lib/bio-style";
import type { PaletteKey } from "@/lib/palettes";

/**
 * Ready-made looks for bio pages. Each is only a palette and a style, the same two values the editor saves, so picking
 * one is a starting point and everything can still be changed. A test checks that every one is readable.
 */
export interface BioLookPreset {
  id: string;
  label: string;
  theme: PaletteKey;
  style: BioStyle;
}

const look = <Id extends string>(
  id: Id,
  label: string,
  theme: PaletteKey,
  style: Partial<Omit<BioStyle, "colors">> = {},
  colors: BioColors | null = null,
) => ({ id, label, theme, style: { ...DEFAULT_BIO_STYLE, ...style, colors } });

export const BIO_LOOKS = [
  look("paper", "Paper", "paper"),
  look("forest", "Forest", "forest"),
  look("ink", "Ink", "ink"),
  look(
    "shopfront",
    "Shopfront",
    "paper",
    { font: "serif", corners: "square", buttons: "outline" },
    { background: "#F3EEE3", text: "#1C2B45", button: "#1C2B45", buttonText: "#F3EEE3", accent: "#A3262A" },
  ),
  look(
    "lime",
    "Lime",
    "paper",
    { corners: "round", font: "clean" },
    { background: "#DDF45B", text: "#16210A", button: "#16210A", buttonText: "#DDF45B", accent: "#16210A" },
  ),
  look(
    "newsprint",
    "Newsprint",
    "paper",
    { font: "mono", corners: "square", buttons: "outline", socials: "bottom" },
    { background: "#FFFFFF", text: "#111111", button: "#111111", buttonText: "#FFFFFF", accent: "#111111" },
  ),
  look(
    "sky",
    "Sky",
    "ocean",
    { buttons: "shadow" },
    { background: "#C9E3F5", text: "#0B2A4A", button: "#FFFFFF", buttonText: "#0B2A4A", accent: "#0B2A4A" },
  ),
  look(
    "petal",
    "Petal",
    "rose",
    { corners: "round", font: "serif" },
    { background: "#F8D9E0", text: "#4A1F33", button: "#4A1F33", buttonText: "#FCEEF4", accent: "#8C1D4A" },
  ),
  look(
    "afterhours",
    "After hours",
    "ink",
    { corners: "square", font: "mono" },
    { background: "#0B0B0D", text: "#F5F5F2", button: "#D6FF3D", buttonText: "#0B0B0D", accent: "#F5F5F2" },
  ),
  look(
    "cobalt",
    "Cobalt",
    "ocean",
    { corners: "square", font: "clean" },
    { background: "#0052CC", text: "#FFFFFF", button: "#FFFFFF", buttonText: "#0B2A4A", accent: "#CFE6FF" },
  ),
  look(
    "brick",
    "Brick",
    "rose",
    { buttons: "shadow", socials: "bottom" },
    { background: "#7A2530", text: "#FBEFE6", button: "#FBEFE6", buttonText: "#4D121B", accent: "#F3C6C0" },
  ),
  look(
    "terrace",
    "Terrace",
    "forest",
    { corners: "round", header: "hero", font: "clean" },
    { background: "#E3EFE6", text: "#12382A", button: "#12382A", buttonText: "#E3EFE6", accent: "#0F7A55" },
  ),
] as const satisfies readonly BioLookPreset[];

export type BioLookId = (typeof BIO_LOOKS)[number]["id"];

export function bioLook(id: string): BioLookPreset | null {
  return BIO_LOOKS.find((preset) => preset.id === id) ?? null;
}
