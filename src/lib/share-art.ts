import type { BioLook } from "@/lib/bio-style";
import { BRAND_COLORS } from "@/lib/brand";
import { DISPLAY, drawText, measureText, TEXT } from "@/lib/outlined-text";
import type { QrDesign } from "@/lib/qr-options";
import { composeQrSvg } from "@/lib/qr-svg";
import { escapeXml } from "@/lib/social-card";

/**
 * The product as flat drawings, for pictures made on the server: the same phone, QR card, report and address as in the
 * showcase kit, as SVG. Every piece is drawn at its own origin; `place` puts it somewhere.
 */

export const place = (svg: string, x: number, y: number, rotate = 0) =>
  `<g transform="translate(${x} ${y})${rotate ? ` rotate(${rotate})` : ""}">${svg}</g>`;

export function cut(font: typeof TEXT, text: string, size: number, width: number): string {
  if (measureText(font, text, size) <= width) return text;
  let kept = text;
  while (kept && measureText(font, `${kept}…`, size) > width) kept = kept.slice(0, -1);
  return `${kept.trimEnd()}…`;
}

export function centred(
  font: typeof TEXT,
  text: string,
  at: { x: number; y: number; size: number; fill: string },
) {
  const width = measureText(font, text, at.size);
  return drawText(font, text, { ...at, x: at.x - width / 2 });
}

const rect = (x: number, y: number, w: number, h: number, r: number, fill: string, more = "") =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"${more}/>`;

/** A shadow with a hard edge: no blur, so pictures stay small and crisp. */
const shadow = (w: number, h: number, r: number) => rect(0, 10, w, h, r, "#062018", ` opacity="0.38"`);

export interface PhonePage {
  name: string;
  handle: string;
  bio: string;
  /** A `data:` address. */
  picture: string | null;
  links: string[];
  look: BioLook;
}

let clips = 0;

/** A picture cropped to a shape, with an id of its own. */
export function cropped(href: string, shape: string, box: { x: number; y: number; w: number; h: number }) {
  const id = `c${clips++ % 10_000}`;
  return `<clipPath id="${id}">${shape}</clipPath><image clip-path="url(#${id})" href="${escapeXml(href)}" x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" preserveAspectRatio="xMidYMid slice"/>`;
}

/** Corners of a button at `height`, from the look's own. */
export function buttonRadius(look: BioLook, height: number): number {
  return look.radius === "0px" ? 0 : look.radius === "0.5rem" ? height * 0.18 : height / 2;
}

/** A button of a bio page. Outlined ones show the page through. */
export function button(look: BioLook, w: number, h: number): { svg: string; text: string } {
  const r = buttonRadius(look, h);
  const line = Math.max(2, h * 0.04);
  if (look.buttons === "outline") {
    return {
      svg: rect(
        line / 2,
        line / 2,
        w - line,
        h - line,
        r,
        "none",
        ` stroke="${look.fg}" stroke-width="${line}"`,
      ),
      text: look.fg,
    };
  }
  const under = look.buttons === "shadow" ? rect(h * 0.08, h * 0.08, w, h, r, look.shadow) : "";
  return { svg: under + rect(0, 0, w, h, r, look.button), text: look.buttonFg };
}

/** A phone showing a bio page, 300 wide and 610 high. */
export function phone({ name, handle, bio, picture, links, look }: PhonePage): string {
  const W = 300;
  const H = 610;
  const middle = W / 2;
  const font = look.displayFont ? DISPLAY : TEXT;
  const parts = [
    shadow(W, H, 46),
    rect(0, 0, W, H, 46, "#111312"),
    rect(1, 1, W - 2, H - 2, 45, "none", ` stroke="#3a3f3c" stroke-width="2"`),
    rect(10, 10, W - 20, H - 20, 37, look.bg),
    rect(middle - 40, 20, 80, 22, 11, "#000000"),
  ];
  if (picture) {
    parts.push(
      cropped(picture, `<circle cx="${middle}" cy="104" r="42"/>`, { x: middle - 42, y: 62, w: 84, h: 84 }),
    );
  }
  parts.push(
    centred(font, cut(font, name, 25, 250), { x: middle, y: 180, size: 25, fill: look.fg }),
    centred(TEXT, `@${handle}`, { x: middle, y: 203, size: 14, fill: look.muted }),
    centred(TEXT, cut(TEXT, bio, 13.5, 250), { x: middle, y: 232, size: 13.5, fill: look.fg }),
  );
  links.slice(0, 6).forEach((label, i) => {
    const face = button(look, 248, 48);
    const text = centred(TEXT, cut(TEXT, label, 15.5, 220), { x: 124, y: 29.5, size: 15.5, fill: face.text });
    parts.push(place(face.svg + text, 26, 256 + i * 58));
  });
  return parts.join("");
}

/** A printed card with a QR code that really scans, `width` wide. */
export function qrCard(
  value: string,
  title: string,
  width: number,
  design: Partial<QrDesign> = {},
): { svg: string; height: number } {
  const pad = width * 0.08;
  const height = width * 1.2;
  const code = composeQrSvg(value, {
    fg: "#12201B",
    bg: "#FFFFFF",
    ecc: "M",
    frame: "none",
    frameText: null,
    ...design,
  }).replace("<svg ", `<svg x="${pad}" y="${pad}" width="${width - pad * 2}" height="${width - pad * 2}" `);
  const size = width * 0.095;
  return {
    height,
    svg:
      shadow(width, height, width * 0.06) +
      rect(0, 0, width, height, width * 0.06, "#ffffff") +
      code +
      drawText(DISPLAY, cut(DISPLAY, title, size, width - pad * 2), {
        x: pad * 1.25,
        y: width * 1.08,
        size,
        fill: "#12201b",
      }),
  };
}

export interface Report {
  title: string;
  total: string;
  values: readonly number[];
  sources: readonly { name: string; clicks: number }[];
}

/** The first lines of a link's report, 430 wide and 452 high. */
export function report({ title, total, values, sources }: Report): string {
  const W = 430;
  const H = 452;
  const pad = 30;
  const chart = { x: pad, y: 148, w: W - pad * 2, h: 110 };
  const max = Math.max(1, ...values);
  const step = chart.w / Math.max(1, values.length - 1);
  const point = (i: number) =>
    [chart.x + i * step, chart.y + chart.h - ((values[i] ?? 0) / max) * chart.h] as const;
  let line = `M${point(0).map(Math.round).join(" ")}`;
  for (let i = 1; i < values.length; i++) {
    const [x0, y0] = point(i - 1);
    const [x1, y1] = point(i);
    const half = Math.round((x0 + x1) / 2);
    line += `C${half} ${Math.round(y0)} ${half} ${Math.round(y1)} ${Math.round(x1)} ${Math.round(y1)}`;
  }
  const most = Math.max(1, ...sources.map((source) => source.clicks));
  const rows = sources.slice(0, 4).map((source, i) => {
    const y = 306 + i * 38;
    return (
      drawText(TEXT, source.name, { x: pad, y, size: 19, fill: BRAND_COLORS.ink }) +
      rect(170, y - 13, W - pad - 170, 13, 3, "#e9e4da") +
      rect(170, y - 13, Math.round((W - pad - 170) * (source.clicks / most)), 13, 3, BRAND_COLORS.green)
    );
  });
  return [
    shadow(W, H, 20),
    rect(0, 0, W, H, 20, "#fffdf8"),
    drawText(TEXT, title, { x: pad, y: 50, size: 19, fill: "#5e574d" }),
    drawText(DISPLAY, total, { x: pad, y: 116, size: 62, fill: BRAND_COLORS.ink }),
    drawText(TEXT, "clicks", {
      x: pad + measureText(DISPLAY, total, 62) + 14,
      y: 116,
      size: 23,
      fill: "#5e574d",
    }),
    `<path d="${line}L${chart.x + chart.w} ${chart.y + chart.h}L${chart.x} ${chart.y + chart.h}z" fill="${BRAND_COLORS.green}" opacity="0.14"/>`,
    `<path d="${line}" fill="none" stroke="${BRAND_COLORS.green}" stroke-width="5" stroke-linecap="round"/>`,
    ...rows,
  ].join("");
}

/** A long address on one card and the short one that replaces it on another, 500 wide and 310 high. */
export function shortening(long: readonly string[], short: string): string {
  const size = 46;
  const fit = Math.min(size, (size * 436) / measureText(DISPLAY, short, size));
  return [
    shadow(500, 150, 18),
    rect(0, 0, 500, 150, 18, "#fffdf8"),
    ...long
      .slice(0, 3)
      .map((line, i) => drawText(TEXT, line, { x: 32, y: 50 + i * 34, size: 23, fill: "#6b655a" })),
    `<path d="M250 168v44m-19-19l19 19 19-19" fill="none" stroke="${BRAND_COLORS.leaf}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`,
    place(
      shadow(500, 112, 18) +
        rect(0, 0, 500, 112, 18, BRAND_COLORS.leaf) +
        drawText(DISPLAY, short, { x: 32, y: 56 + fit * 0.34, size: fit, fill: BRAND_COLORS.forest }),
      0,
      230,
    ),
  ].join("");
}

/** Labels with a value each, as the parts of a campaign address. 470 wide. */
export function labelled(rows: readonly (readonly [string, string])[]): string {
  return rows
    .map(([label, value], i) =>
      place(
        shadow(470, 92, 16) +
          rect(0, 0, 470, 92, 16, "#fffdf8") +
          drawText(TEXT, label, { x: 28, y: 36, size: 19, fill: "#6b655a" }) +
          drawText(DISPLAY, value, { x: 28, y: 71, size: 32, fill: BRAND_COLORS.ink }),
        0,
        i * 112,
      ),
    )
    .join("");
}

/** Lines of a terminal or a request. 500 wide. */
export function terminal(lines: readonly (readonly [string, "plain" | "quiet" | "good"])[]): string {
  const height = 62 + lines.length * 52;
  const fill = { plain: BRAND_COLORS.cream, quiet: "#9aa69f", good: BRAND_COLORS.leaf };
  return (
    shadow(500, height, 18) +
    rect(0, 0, 500, height, 18, "#14110f") +
    lines
      .map(([text, tone], i) =>
        drawText(TEXT, cut(TEXT, text, 29, 440), { x: 32, y: 68 + i * 52, size: 29, fill: fill[tone] }),
      )
      .join("")
  );
}

export type Mark = "yes" | "part" | "no" | "unknown";

const MARKS: Record<Mark, string> = {
  yes: `<path d="M-12 1l8 9 16-18" fill="none" stroke="${BRAND_COLORS.green}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`,
  part: `<circle r="10" fill="none" stroke="#8a6a12" stroke-width="5"/><path d="M0-10a10 10 0 0 0 0 20z" fill="#8a6a12"/>`,
  no: `<path d="M-10-10l20 20m0-20l-20 20" fill="none" stroke="#a3262a" stroke-width="6" stroke-linecap="round"/>`,
  unknown: `<path d="M-10 0h20" stroke="#a39c8f" stroke-width="5" stroke-linecap="round"/>`,
};

/** Two tools side by side, 520 wide. */
export function versus(
  names: readonly [string, string],
  rows: readonly (readonly [string, Mark, Mark])[],
): string {
  const height = 92 + rows.length * 58;
  const columns = [342, 452] as const;
  return [
    shadow(520, height, 20),
    rect(0, 0, 520, height, 20, "#fffdf8"),
    rect(columns[0] - 55, 12, 110, height - 24, 12, "#e2efe6"),
    ...names.map((name, i) =>
      centred(DISPLAY, cut(DISPLAY, name, 23, 112), {
        x: columns[i] ?? 0,
        y: 54,
        size: 23,
        fill: BRAND_COLORS.ink,
      }),
    ),
    ...rows.map(([label, ours, theirs], i) => {
      const y = 106 + i * 58;
      return [
        `<path d="M26 ${y - 22}h468" stroke="#e6e0d5" stroke-width="2"/>`,
        drawText(TEXT, label, { x: 28, y: y + 14, size: 21, fill: BRAND_COLORS.ink }),
        place(MARKS[ours], columns[0], y + 7),
        place(MARKS[theirs], columns[1], y + 7),
      ].join("");
    }),
  ].join("");
}
