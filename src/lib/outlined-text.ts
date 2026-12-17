import { textWidth } from "@/lib/font-metrics";
import { escapeXml } from "@/lib/social-card";
import bricolage from "./type/bricolage-700.json";
import figtree from "./type/figtree-600.json";

/**
 * Text as shapes, for pictures drawn on a server that does not have the brand fonts. Letters outside the two faces
 * (Arabic, Chinese, …) are drawn as ordinary text in the server's own font instead. Server only: the shapes are
 * large. Pure: no I/O.
 */

interface Face {
  /** Advance width and outline of each character, on a 1000-unit em, baseline at zero. */
  glyphs: Record<string, [number, string]>;
  kerning: Record<string, number>;
  bold: boolean;
}

const face = (data: unknown, bold: boolean) =>
  ({ ...(data as Omit<Face, "bold">), bold }) as const satisfies Face;

/** Bricolage Grotesque Bold, for headlines. */
export const DISPLAY: Face = face(bricolage, true);
/** Figtree SemiBold, for small text. */
export const TEXT: Face = face(figtree, false);

/** Pictures cannot show emoji in the brand's colours, and most servers have no font for them. */
const PICTOGRAPHS =
  /[\p{Extended_Pictographic}\p{Regional_Indicator}\u{1f3fb}-\u{1f3ff}\u200d\ufe0e\ufe0f\u20e3]/gu;

/** The text as a picture can show it: one line, no emoji. */
export function drawableText(text: string): string {
  return text.normalize("NFC").replace(PICTOGRAPHS, " ").replace(/\s+/g, " ").trim();
}

function covers({ glyphs }: Face, text: string): boolean {
  return [...text].every((char) => Object.hasOwn(glyphs, char));
}

/** Width in pixels of one line. */
export function measureText(font: Face, text: string, size: number): number {
  if (!covers(font, text)) return textWidth(text, size, font.bold);
  const chars = [...text];
  const units = chars.reduce(
    (sum, char, i) => sum + (font.glyphs[char]?.[0] ?? 0) + (font.kerning[char + (chars[i + 1] ?? "")] ?? 0),
    0,
  );
  return (units * size) / 1000;
}

const RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/;

export function readsRightToLeft(text: string): boolean {
  const first = /\p{L}/u.exec(text)?.[0];
  return first !== undefined && RTL.test(first);
}

/** One line of text as SVG. `y` is the baseline; `x` is where it starts, or ends with `align: "end"`. */
export function drawText(
  font: Face,
  text: string,
  {
    x,
    y,
    size,
    fill,
    align = "start",
  }: { x: number; y: number; size: number; fill: string; align?: "start" | "end" },
): string {
  if (!covers(font, text)) {
    const weight = font.bold ? ` font-weight="700"` : "";
    // Right-to-left text starts at its right end, and needs saying so or a full stop lands on the wrong side.
    const rtl = readsRightToLeft(text);
    const anchor = `${rtl ? ` direction="rtl"` : ""}${(align === "end") === rtl ? "" : ` text-anchor="end"`}`;
    return `<text x="${round(x)}" y="${round(y)}" font-family="'DejaVu Sans', 'Segoe UI', Arial, sans-serif" font-size="${size}"${weight}${anchor} fill="${fill}">${escapeXml(text)}</text>`;
  }
  const start = align === "end" ? x - measureText(font, text, size) : x;
  const chars = [...text];
  let at = 0;
  const shapes = chars.map((char, i) => {
    const [advance, outline] = font.glyphs[char] ?? [0, ""];
    const shape = outline ? `<path transform="translate(${at} 0)" d="${outline}"/>` : "";
    at += advance + (font.kerning[char + (chars[i + 1] ?? "")] ?? 0);
    return shape;
  });
  return `<g transform="translate(${round(start)} ${round(y)}) scale(${size / 1000})" fill="${fill}">${shapes.join("")}</g>`;
}

const round = (value: number) => Math.round(value * 10) / 10;
