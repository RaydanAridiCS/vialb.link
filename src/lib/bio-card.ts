import type { BioLook, BioStyle } from "@/lib/bio-style";
import { CARD_HEIGHT, CARD_WIDTH, escapeXml, fitLines, fingerprint } from "@/lib/social-card";
import { DISPLAY, drawableText, drawText, measureText, readsRightToLeft, TEXT } from "@/lib/outlined-text";
import { button, centred, cropped, cut } from "@/lib/share-art";

/**
 * The picture of a bio page when its address is shared: the page's own colours, corners and picture, with the name
 * large enough to read in a chat. Server only. Pure: no I/O.
 */
export interface BioCard {
  name: string;
  bio: string | null;
  /** The page's address without `https://`. */
  address: string;
  look: BioLook;
  /** `data:` addresses of pictures an SVG can show. */
  picture: string | null;
  background: string | null;
}

/** Changes whenever the picture would, so a changed page gets a new address for it. */
export function bioCardVersion(page: {
  displayName: string | null;
  bio: string | null;
  avatarUrl: string | null;
  backgroundUrl: string | null;
  theme: string;
  style: BioStyle;
}): string {
  const { displayName, bio, avatarUrl, backgroundUrl, theme, style } = page;
  return fingerprint(["bio", 2, displayName, bio, avatarUrl, backgroundUrl, theme, JSON.stringify(style)]);
}

const PAD = 84;
const AVATAR = 270;
const HERO = 500;
const GAP = 64;

export function bioCardSvg({ name, bio, address, look, picture, background }: BioCard): string {
  const font = look.displayFont ? DISPLAY : TEXT;
  const title = drawableText(name) || address;
  const note = drawableText(bio ?? "");
  const hero = look.header === "hero" && picture !== null;
  const rtl = readsRightToLeft(title);

  // Everything is laid out from the left; a name written from the right mirrors the whole picture.
  const textFrom = hero ? HERO + GAP : PAD + AVATAR + GAP;
  const width = CARD_WIDTH - textFrom - PAD;
  const textX = rtl ? CARD_WIDTH - textFrom : textFrom;
  const align = rtl ? ("end" as const) : ("start" as const);

  const heading = fitLines(title, width, [96, 84, 72, 60, 50], 2, (value, size) =>
    measureText(font, value, size),
  );
  const about = note
    ? fitLines(note, width, [32], 3, (value, size) => measureText(TEXT, value, size))
    : { size: 32, lines: [] };
  const line = heading.size * 1.06;
  const noteLine = about.size * 1.35;
  const buttonHeight = 76;
  const gaps = { note: about.lines.length ? 26 : 0, button: 40 };
  const height =
    heading.lines.length * line + gaps.note + about.lines.length * noteLine + gaps.button + buttonHeight;

  let y = (CARD_HEIGHT - height) / 2;
  const text = heading.lines.map((value, i) =>
    drawText(font, value, {
      x: textX,
      y: y + i * line + heading.size * 0.8,
      size: heading.size,
      fill: look.fg,
      align,
    }),
  );
  y += heading.lines.length * line + gaps.note;
  about.lines.forEach((value, i) => {
    text.push(
      drawText(TEXT, value, {
        x: textX,
        y: y + i * noteLine + about.size * 0.82,
        size: about.size,
        fill: look.muted,
        align,
      }),
    );
  });
  y += about.lines.length * noteLine + gaps.button;

  const label = cut(TEXT, address, 32, width - 72);
  const buttonWidth = Math.min(width, measureText(TEXT, label, 32) + 72);
  const face = button(look, buttonWidth, buttonHeight);
  const buttonX = rtl ? textX - buttonWidth : textX;
  text.push(
    `<g transform="translate(${Math.round(buttonX)} ${Math.round(y)})">${face.svg}${centred(TEXT, label, {
      x: buttonWidth / 2,
      y: buttonHeight / 2 + 11,
      size: 32,
      fill: face.text,
    })}</g>`,
  );

  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${CARD_HEIGHT}" viewBox="0 0 ${CARD_WIDTH} ${CARD_HEIGHT}" role="img" aria-label="${escapeXml(title)}">`,
    `<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="${look.bg}"/>`,
  ];
  if (background) {
    parts.push(
      `<image href="${background}" width="${CARD_WIDTH}" height="${CARD_HEIGHT}" preserveAspectRatio="xMidYMid slice"/>`,
    );
    // The page either covers its picture with a veil or puts the text on a card.
    if (look.veil !== null) {
      parts.push(
        `<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="${look.bg}" opacity="${look.veil}"/>`,
      );
    } else {
      parts.push(
        `<rect x="40" y="40" width="${CARD_WIDTH - 80}" height="${CARD_HEIGHT - 80}" rx="${look.radius === "0px" ? 0 : 28}" fill="${look.bg}"/>`,
      );
    }
  }

  if (hero && picture) {
    const inset = background && look.veil === null ? 40 : 0;
    const box = { x: rtl ? CARD_WIDTH - HERO : inset, y: inset, w: HERO - inset, h: CARD_HEIGHT - inset * 2 };
    parts.push(cropped(picture, `<rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}"/>`, box));
  } else {
    const centre = { x: rtl ? CARD_WIDTH - PAD - AVATAR / 2 : PAD + AVATAR / 2, y: CARD_HEIGHT / 2 };
    const radius = AVATAR / 2;
    if (picture) {
      const box = { x: centre.x - radius, y: centre.y - radius, w: AVATAR, h: AVATAR };
      parts.push(cropped(picture, `<circle cx="${centre.x}" cy="${centre.y}" r="${radius}"/>`, box));
    } else {
      const initial = ([...title.replace(/^@/, "")][0] ?? "").toUpperCase();
      parts.push(
        `<circle cx="${centre.x}" cy="${centre.y}" r="${radius}" fill="${look.button}"/>`,
        centred(font, initial, { x: centre.x, y: centre.y + 46, size: 130, fill: look.buttonFg }),
      );
    }
  }
  return `${parts.join("")}${text.join("")}</svg>`;
}
