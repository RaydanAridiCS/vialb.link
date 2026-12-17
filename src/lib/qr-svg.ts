import QRCode from "qrcode";
import { frameLabel, QR_LOGO_ECC, type QrDesign } from "./qr-options";
import { escapeXml } from "./social-card";

/** Quiet zone around the code, in modules. */
const MARGIN = 2;
/** Average width of the badge font (bold sans-serif), as a share of the font size. */
const CHAR_WIDTH_EM = 0.62;
/** Smaller codes have too few spare parts to lose their middle to a logo. */
const LOGO_MIN_VERSION = 4;
/** The three large squares in the corners, which scanners look for first. */
const FINDER = 7;

interface Matrix {
  size: number;
  dark: (x: number, y: number) => boolean;
}

function matrixOf(text: string, design: QrDesign): Matrix {
  const errorCorrectionLevel = design.logo ? QR_LOGO_ECC : design.ecc;
  let code = QRCode.create(text, { errorCorrectionLevel });
  if (design.logo && code.version < LOGO_MIN_VERSION) {
    code = QRCode.create(text, { errorCorrectionLevel, version: LOGO_MIN_VERSION });
  }
  const { modules } = code;
  return {
    size: modules.size,
    dark: (x, y) => x >= 0 && y >= 0 && x < modules.size && y < modules.size && Boolean(modules.get(y, x)),
  };
}

/** Width of the clear square behind a logo: about a quarter of the code, odd so that it sits in the exact middle. */
export function logoModules(size: number): number {
  return 2 * Math.round((size * 0.25 - 1) / 2) + 1;
}

const inFinder = (size: number, x: number, y: number) =>
  (y < FINDER && (x < FINDER || x >= size - FINDER)) || (y >= size - FINDER && x < FINDER);

/** Middle of every smaller square that larger codes carry, as [column, row]. Fixed by the QR standard. */
export function alignmentCentres(size: number): [number, number][] {
  const version = (size - 17) / 4;
  if (version < 2) return [];
  const count = Math.floor(version / 7) + 2;
  const step = version === 32 ? 26 : Math.ceil((version * 4 + 4) / (count * 2 - 2)) * 2;
  const lines = [6];
  for (let at = size - 7; lines.length < count; at -= step) lines.splice(1, 0, at);
  return lines
    .flatMap((x) => lines.map((y): [number, number] => [x, y]))
    .filter(([x, y]) => !inFinder(size, x, y));
}

/** Dark modules as one path: a horizontal run of modules per `M…h…v1h…z` segment. */
function squares({ size, dark }: Matrix): string {
  let path = "";
  for (let y = 0; y < size; y++) {
    let x = 0;
    while (x < size) {
      if (!dark(x, y)) {
        x += 1;
        continue;
      }
      const start = x;
      while (x < size && dark(x, y)) x += 1;
      path += `M${start + MARGIN} ${y + MARGIN}h${x - start}v1h-${x - start}z`;
    }
  }
  return path;
}

/** Neighbours melt into one shape; every corner that touches nothing is round. */
function rounded({ size, dark }: Matrix): string {
  const r = 0.5;
  let path = "";
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!dark(x, y)) continue;
      const [up, right, down, left] = [dark(x, y - 1), dark(x + 1, y), dark(x, y + 1), dark(x - 1, y)];
      const corner = (round: boolean, dx: number, dy: number, square: string) =>
        round ? `a${r} ${r} 0 0 1 ${dx} ${dy}` : square;
      path +=
        `M${x + MARGIN} ${y + MARGIN + r}` +
        corner(!up && !left, r, -r, `v-${r}h${r}`) +
        corner(!up && !right, r, r, `h${r}v${r}`) +
        corner(!down && !right, -r, r, `v${r}h-${r}`) +
        corner(!down && !left, -r, -r, `h-${r}v-${r}`) +
        "z";
    }
  }
  return path;
}

function dots({ size, dark }: Matrix): string {
  const r = 0.48;
  let path = "";
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!dark(x, y)) continue;
      path += `M${round(x + MARGIN + 0.5 - r)} ${y + MARGIN + 0.5}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 -${r * 2} 0z`;
    }
  }
  return path;
}

const round = (value: number) => Math.round(value * 100) / 100;

/** A rounded square as a path. */
function box(x: number, y: number, side: number, r: number): string {
  const line = side - 2 * r;
  return `M${x + r} ${y}h${line}a${r} ${r} 0 0 1 ${r} ${r}v${line}a${r} ${r} 0 0 1 -${r} ${r}h-${line}a${r} ${r} 0 0 1 -${r} -${r}v-${line}a${r} ${r} 0 0 1 ${r} -${r}z`;
}

/**
 * The corner squares and the smaller ones inside, whole and softly rounded, whatever the rest is made of. Scanners look
 * for them first; made of loose dots, they are missed in large pictures.
 */
function landmarks(size: number, centres: [number, number][]): string {
  const corners = [
    [0, 0],
    [size - FINDER, 0],
    [0, size - FINDER],
  ]
    .map(([x = 0, y = 0]) => {
      const [left, top] = [x + MARGIN, y + MARGIN];
      return box(left, top, 7, 2) + box(left + 1, top + 1, 5, 1.2) + box(left + 2, top + 2, 3, 0.9);
    })
    .join("");
  const inside = centres
    .map(([x, y]) => {
      const [left, top] = [x - 2 + MARGIN, y - 2 + MARGIN];
      return box(left, top, 5, 1.4) + box(left + 1, top + 1, 3, 0.7) + box(left + 2, top + 2, 1, 0.4);
    })
    .join("");
  return corners + inside;
}

/**
 * The single place a QR code is drawn as SVG. The server (downloads, API, PNG rasterisation) and the
 * browser preview both call this, so what you see in the dialog is exactly what you download.
 * `pixelWidth` adds an intrinsic size, which the PNG rasteriser needs; plain SVG stays scalable.
 */
export function composeQrSvg(text: string, design: QrDesign, options: { pixelWidth?: number } = {}): string {
  const matrix = matrixOf(text, design);
  const { size: modules } = matrix;
  const side = modules + MARGIN * 2;
  const badge = design.frame === "badge";
  const shape = design.shape ?? "square";

  const badgeHeight = modules * 0.16;
  const width = side;
  const height = badge ? side + badgeHeight + MARGIN : side;
  const pixelHeight = options.pixelWidth ? Math.round((options.pixelWidth * height) / width) : 0;
  const sizeAttrs = options.pixelWidth ? ` width="${options.pixelWidth}" height="${pixelHeight}"` : "";

  const clear = design.logo ? logoModules(modules) : 0;
  const from = (modules - clear) / 2;
  const behindLogo = (x: number, y: number) => x >= from && x < from + clear && y >= from && y < from + clear;
  // One that a logo partly covers is drawn like the rest.
  const centres =
    shape === "square"
      ? []
      : alignmentCentres(modules).filter(
          ([x, y]) => ![-2, 0, 2].some((dx) => [-2, 0, 2].some((dy) => behindLogo(x + dx, y + dy))),
        );
  const inLandmark = (x: number, y: number) =>
    inFinder(modules, x, y) || centres.some(([cx, cy]) => Math.abs(cx - x) <= 2 && Math.abs(cy - y) <= 2);
  const drawn: Matrix = {
    size: modules,
    dark: (x, y) =>
      matrix.dark(x, y) && !(clear > 0 && behindLogo(x, y)) && !(shape !== "square" && inLandmark(x, y)),
  };
  const path = shape === "rounded" ? rounded(drawn) : shape === "dots" ? dots(drawn) : squares(drawn);

  let body =
    `<rect width="${width}" height="${height}" fill="${design.bg}"/>` +
    `<path fill="${design.fg}" d="${path}"/>`;
  if (shape !== "square") {
    body += `<path fill="${design.fg}" fill-rule="evenodd" d="${landmarks(modules, centres)}"/>`;
  }

  if (design.logo) {
    const at = from + MARGIN + 0.5;
    body += `<image href="${escapeXml(design.logo)}" x="${at}" y="${at}" width="${clear - 1}" height="${clear - 1}" preserveAspectRatio="xMidYMid meet"/>`;
  }

  if (badge) {
    const label = frameLabel(design.frameText);
    const chars = Array.from(label).length;
    const maxTextWidth = modules * 0.86;
    const fontSize = Math.min(badgeHeight * 0.5, maxTextWidth / (chars * CHAR_WIDTH_EM));
    const top = side;
    const baseline = top + badgeHeight / 2 + fontSize * 0.35;
    body +=
      `<rect x="${MARGIN}" y="${top}" width="${modules}" height="${badgeHeight}" rx="${badgeHeight / 2}" fill="${design.fg}" shape-rendering="auto"/>` +
      `<text x="${side / 2}" y="${baseline}" text-anchor="middle" font-family="Helvetica, Arial, DejaVu Sans, sans-serif" font-weight="700" font-size="${fontSize}" fill="${design.bg}">${escapeXml(label)}</text>`;
  }

  const rendering = shape === "square" ? "crispEdges" : "geometricPrecision";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"${sizeAttrs} shape-rendering="${rendering}">${body}</svg>`;
}
