/**
 * The Vialb logo, drawn once. The header, the script-free pages, the icons, the share images and the videos all use
 * these shapes. `pnpm run brand` writes the icon files again after a change here.
 *
 * The mark is a V made of two strokes, `\` and `/`. The second one is the slash in every short link, so it stands
 * whole and in green, and the first is cut where they meet. In the wordmark the mark is the V.
 */

/** On a 32 x 32 grid. */
export const MARK = {
  viewBox: "0 0 32 32",
  stroke: "M2 5h7.6l5 12.5-3.8 9.5z",
  slash: "M22.4 5H30l-8.8 22h-7.6z",
} as const;

/** The mark followed by "ialb", from Bricolage Grotesque Bold (SIL Open Font License), on the same grid. */
export const WORDMARK = {
  viewBox: "2 4 76.5 24",
  width: 76.5,
  height: 24,
  letters:
    "M32.82 27V10.38H37.39V27ZM35.08 8.97Q33.76 8.97 33.06 8.4Q32.36 7.84 32.36 6.78Q32.36 5.69 33.06 5.13Q33.76 4.57 35.08 4.57Q36.43 4.57 37.13 5.14Q37.83 5.71 37.83 6.78Q37.83 7.82 37.13 8.39Q36.43 8.97 35.08 8.97ZM43.8 27.44Q42.53 27.44 41.41 26.99Q40.28 26.54 39.57 25.55Q38.86 24.55 38.86 22.9Q38.86 21.38 39.45 20.43Q40.03 19.48 41.03 18.89Q42.03 18.31 43.24 18Q44.46 17.7 45.69 17.48Q47.37 17.17 48.2 16.98Q49.04 16.79 49.33 16.53Q49.62 16.27 49.62 15.8Q49.62 14.73 48.85 14.16Q48.09 13.6 46.87 13.6Q46.12 13.6 45.37 13.88Q44.62 14.16 44.13 14.85Q43.64 15.54 43.64 16.78L39.56 16.44Q39.54 14.54 40.2 13.28Q40.85 12.01 41.96 11.29Q43.07 10.56 44.39 10.25Q45.71 9.94 47.02 9.94Q49.36 9.94 50.93 10.81Q52.5 11.69 53.29 13.36Q54.08 15.04 54.08 17.47V20.47Q54.09 21.56 54.09 22.65Q54.09 23.75 54.09 24.83Q54.1 25.92 54.1 27H50.1Q50.12 25.79 50.14 24.57Q50.17 23.34 50.19 21.99H49.98Q49.83 23.49 49.01 24.73Q48.19 25.97 46.86 26.7Q45.53 27.44 43.8 27.44ZM45.59 24.04Q46.24 24.04 46.94 23.78Q47.64 23.53 48.25 22.97Q48.85 22.42 49.23 21.51Q49.61 20.6 49.62 19.32L49.63 18.57L50.48 18.43Q50.2 18.86 49.56 19.12Q48.93 19.38 48.13 19.52Q47.33 19.67 46.51 19.82Q45.7 19.97 45 20.23Q44.3 20.49 43.87 20.94Q43.44 21.39 43.44 22.18Q43.44 23.07 44.05 23.55Q44.66 24.04 45.59 24.04ZM55.96 27V5H60.53V27ZM72.21 27.44Q70.76 27.44 69.66 26.79Q68.56 26.15 67.84 24.87Q67.11 23.6 66.77 21.73H66.54L66.63 27H62.6L62.61 20.71L62.6 5H67.18V9.74Q67.18 10.6 67.1 11.61Q67.03 12.61 66.88 13.71Q66.74 14.81 66.55 15.98H66.84Q67.12 13.91 67.84 12.57Q68.57 11.24 69.74 10.59Q70.9 9.94 72.41 9.94Q74.28 9.94 75.66 10.89Q77.05 11.85 77.82 13.75Q78.59 15.65 78.59 18.51Q78.59 21.57 77.74 23.54Q76.89 25.52 75.44 26.48Q74 27.44 72.21 27.44ZM70.68 23.75Q71.73 23.75 72.46 23.1Q73.19 22.45 73.58 21.34Q73.96 20.23 73.96 18.85Q73.96 17.45 73.6 16.3Q73.23 15.15 72.5 14.47Q71.76 13.79 70.68 13.79Q70.08 13.79 69.54 14.02Q69 14.24 68.57 14.67Q68.14 15.09 67.82 15.69Q67.5 16.28 67.32 17.03Q67.14 17.78 67.14 18.63V18.86Q67.14 19.95 67.41 20.85Q67.68 21.74 68.15 22.4Q68.63 23.05 69.27 23.4Q69.92 23.75 70.68 23.75Z",
} as const;

export const BRAND_COLORS = {
  paper: "#faf8f5",
  ink: "#1a1814",
  green: "#0f7a55",
  /** The green on dark surfaces. */
  mint: "#3dbf8a",
  /** The large solid surface: app icons, share images, the stage on the home page. */
  forest: "#0e3b2e",
  cream: "#f2ede6",
  /** The green on forest. */
  leaf: "#8fe0bb",
} as const;

export interface LogoColors {
  /** The first stroke and the letters. */
  ink: string;
  slash: string;
}

export const LOGO_ON: Record<"light" | "dark" | "forest", LogoColors> = {
  light: { ink: BRAND_COLORS.ink, slash: BRAND_COLORS.green },
  dark: { ink: BRAND_COLORS.cream, slash: BRAND_COLORS.mint },
  forest: { ink: BRAND_COLORS.cream, slash: BRAND_COLORS.leaf },
};

const open = (viewBox: string, attributes: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}"${attributes ? ` ${attributes}` : ""}>`;

/** The mark as an SVG document or element. `attributes` is trusted markup: sizes, a class, a label. */
export function markSvg({ ink, slash }: LogoColors, attributes = ""): string {
  return `${open(MARK.viewBox, attributes)}<path fill="${ink}" d="${MARK.stroke}"/><path fill="${slash}" d="${MARK.slash}"/></svg>`;
}

export function wordmarkSvg({ ink, slash }: LogoColors, attributes = ""): string {
  return `${open(WORDMARK.viewBox, attributes)}<path fill="${ink}" d="${MARK.stroke}${WORDMARK.letters}"/><path fill="${slash}" d="${MARK.slash}"/></svg>`;
}

/**
 * The browser tab: follows the light or dark look of the browser, and is cropped close because it is shown at 16
 * pixels.
 */
export function faviconSvg(): string {
  const { light, dark } = LOGO_ON;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="1 1 30 30"><style>.a{fill:${light.ink}}.b{fill:${light.slash}}@media (prefers-color-scheme:dark){.a{fill:${dark.ink}}.b{fill:${dark.slash}}}</style><path class="a" d="${MARK.stroke}"/><path class="b" d="${MARK.slash}"/></svg>\n`;
}

/** A square with the mark in the middle, for home screens and profile pictures. `share` is the mark's width. */
export function tileSvg(
  size: number,
  share = 0.62,
  surface: string = BRAND_COLORS.forest,
  colors = LOGO_ON.forest,
): string {
  // The mark is 28 of the grid's 32 units wide.
  const scale = (size * share) / 28;
  const offset = (size - 32 * scale) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"><rect width="100%" height="100%" fill="${surface}"/><g transform="translate(${offset} ${offset}) scale(${scale})"><path fill="${colors.ink}" d="${MARK.stroke}"/><path fill="${colors.slash}" d="${MARK.slash}"/></g></svg>`;
}
