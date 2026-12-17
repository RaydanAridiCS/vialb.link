import { BRAND_COLORS } from "@/lib/brand";
import { DISPLAY, drawableText, drawText, measureText, readsRightToLeft, TEXT } from "@/lib/outlined-text";
import { CARD_HEIGHT, CARD_WIDTH, escapeXml, fingerprint, fitLines } from "@/lib/social-card";

/**
 * The picture of a short link that has none: the green surface with the slash, the link's title and its address.
 * Drawn on the server only. Pure: no I/O.
 */

export interface LinkCardText {
  title: string;
  /** Small line under the title, such as the website behind the link; `null` when that is nobody's business. */
  note: string | null;
  /** The short link without `https://`. */
  address: string;
}

/** A short fingerprint for the picture's address, so a changed title gets a new picture. */
export function linkCardVersion({ title, note, address }: LinkCardText): string {
  return fingerprint(["link", title, note, address]);
}

const MARGIN = 84;

/** The slash of the logo across the whole height, with its middle at `centre`. */
export function slashBand(centre: number, width: number, height = CARD_HEIGHT): string {
  // The logo's slash moves 8.8 to the side over a height of 22.
  const lean = (height * 8.8) / 22 / 2;
  const points = [
    [centre + lean - width / 2, 0],
    [centre + lean + width / 2, 0],
    [centre - lean + width / 2, height],
    [centre - lean - width / 2, height],
  ];
  return `<polygon points="${points.map((point) => point.join(",")).join(" ")}" fill="#15533f"/>`;
}

export function linkCardSvg(card: LinkCardText): string {
  const { cream, forest, leaf } = BRAND_COLORS;
  const title = drawableText(card.title) || card.address;
  const note = card.note === null ? "" : drawableText(card.note);
  const address = card.address.length > 44 ? `${card.address.slice(0, 43)}…` : card.address;

  const fitted = fitLines(title, CARD_WIDTH - 2 * MARGIN, [104, 88, 76, 64], 3, (value, size) =>
    measureText(DISPLAY, value, size),
  );
  const line = fitted.size * 1.08;
  const rtl = readsRightToLeft(title);
  const at = rtl ? ({ x: CARD_WIDTH - MARGIN, align: "end" } as const) : ({ x: MARGIN } as const);
  const top = MARGIN + fitted.size * 0.74;
  const lines = fitted.lines.map((text, i) =>
    drawText(DISPLAY, text, { ...at, y: top + i * line, size: fitted.size, fill: cream }),
  );
  if (note) {
    const y = top + (fitted.lines.length - 1) * line + 74;
    lines.push(drawText(TEXT, note, { ...at, y, size: 36, fill: "#b9d3c6" }));
  }
  lines.push(drawText(TEXT, address, { x: MARGIN, y: CARD_HEIGHT - MARGIN + 8, size: 44, fill: leaf }));

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${CARD_HEIGHT}" viewBox="0 0 ${CARD_WIDTH} ${CARD_HEIGHT}" role="img" aria-label="${escapeXml(title)}"><rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="${forest}"/>${slashBand(930, 250)}${lines.join("")}</svg>`;
}
