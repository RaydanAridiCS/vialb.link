import {
  answerOf,
  FEATURES,
  OTHERS,
  otherTool,
  VIALB,
  type AnswerKind,
  type OtherTool,
} from "@/features/compare/data";
import { buildDemoAnalytics } from "@/features/demo/generate";
import { topSources } from "./top-sources";
import { YOUR_PAGE, SAMPLE_PAGES } from "@/features/showcase/sample-pages";
import { resolveLook } from "@/lib/bio-style";
import { BRAND_COLORS, LOGO_ON, wordmarkSvg } from "@/lib/brand";
import { formatNumber } from "@/lib/format";
import type { PublicPage, ShareArt } from "@/lib/public-pages";
import { slashBand } from "@/lib/share-card";
import { CARD_HEIGHT, CARD_WIDTH, escapeXml, fitLines } from "@/lib/social-card";
import type { BioPageDto } from "@/server/services/bio.service";
import { DISPLAY, drawText, measureText, TEXT } from "@/lib/outlined-text";
import {
  labelled,
  phone,
  place,
  qrCard,
  report,
  shortening,
  terminal,
  versus,
  type Mark,
} from "@/lib/share-art";

/**
 * The picture of a public page when its address is shared: what the page is about on the left, and the thing itself on
 * the right. Server only. Pure: no I/O, and the same page always gives the same picture.
 */

/** Turns the address of an example photo into the photo, as a `data:` address. Null leaves it out. */
export type PhotoOf = (address: string) => string | null;

const MARGIN = 72;
const TEXT_WIDTH = 530;

const phonePage = (page: BioPageDto, photoOf: PhotoOf) =>
  phone({
    name: page.displayName ?? `@${page.handle}`,
    handle: page.handle,
    bio: page.bio?.split("\n")[0] ?? "",
    picture: page.avatarUrl && photoOf(page.avatarUrl),
    links: page.blocks.map((block) => block.label),
    look: resolveLook(page.theme, page.style, false),
  });

const sample = (handle: string) => SAMPLE_PAGES.find((page) => page.handle === handle) ?? YOUR_PAGE;

const MARK_OF: Record<AnswerKind, Mark> = {
  yes: "yes",
  paid: "part",
  limited: "part",
  no: "no",
  unknown: "unknown",
};

/** Short enough for the picture. */
const ROW_NAMES: Record<(typeof FEATURES)[number]["id"], string> = {
  links: "New links",
  edit: "Change the target",
  history: "Click history",
  qr: "QR codes",
  bio: "Bio page",
  protect: "End date",
  routing: "By device, country",
  branding: "No branding",
  domain: "Own domain",
};

/** Only what the other tool's pages answer: in a picture without a legend, "not stated" would look like "no". */
function comparison(path: string): string {
  const id = path.replace("/compare/", "");
  const other: OtherTool = otherTool(id) ?? OTHERS[0];
  const rows = FEATURES.flatMap((feature) => {
    const { kind } = answerOf(other, feature.id);
    return kind === "unknown"
      ? []
      : [[ROW_NAMES[feature.id], MARK_OF[answerOf(VIALB, feature.id).kind], MARK_OF[kind]] as const];
  });
  // The last row stays: it is the domain, where the others are ahead.
  const shown = rows.length > 6 ? [...rows.slice(0, 5), ...rows.slice(-1)] : rows;
  return place(versus([VIALB.name, other.name], shown), 640, 92 + (6 - shown.length) * 29);
}

const ART: Record<ShareArt, (context: { host: string; path: string; photoOf: PhotoOf }) => string> = {
  stage: ({ host, photoOf }) =>
    place(phonePage(YOUR_PAGE, photoOf), 800, 74) +
    place(qrCard(`https://${host}/menu`, "Scan for the menu", 226).svg, 662, 318, -5),
  bio: ({ photoOf }) =>
    place(phonePage(sample("yourchannel"), photoOf), 640, 168, -6) +
    place(phonePage(sample("yourshop"), photoOf), 940, 136, 6) +
    place(phonePage(YOUR_PAGE, photoOf), 786, 70),
  qr: ({ host }) => place(qrCard(`https://${host}/menu`, "Scan for the menu", 370).svg, 738, 112, 4),
  report: () => {
    const data = buildDemoAnalytics("launch", "30d", { now: new Date("2026-06-16T18:00:00Z") });
    return place(
      report({
        title: "Last 30 days",
        total: formatNumber(data.summary.totalClicks),
        values: data.timeseries.map((point) => point.clicks).filter((_, i) => i % 2 === 0),
        sources: topSources(data, 4),
      }),
      700,
      92,
    );
  },
  shorten: ({ host }) =>
    place(
      shortening(
        ["shop.example/collections/spring/", "running-shoes-blue-42?ref=story", "&campaign=launch-week"],
        `${host}/blue-shoes`,
      ),
      640,
      146,
    ),
  utm: () =>
    place(
      labelled([
        ["Source", "instagram"],
        ["Medium", "story"],
        ["Campaign", "spring-launch"],
      ]),
      664,
      152,
    ),
  server: ({ host }) =>
    place(
      terminal([
        ["docker compose up -d", "plain"],
        ["Database ready", "quiet"],
        ["Vialb ready", "quiet"],
        [`https://${host}`, "good"],
      ]),
      640,
      196,
    ),
  api: ({ host }) =>
    place(
      terminal([
        ["POST /api/v1/links", "plain"],
        ["url: shop.example/blue-shoes", "quiet"],
        ["code: blue-shoes", "quiet"],
        ["201 Created", "good"],
        [`${host}/blue-shoes`, "good"],
      ]),
      640,
      174,
    ),
  compare: ({ path }) => comparison(path),
};

export function pageImageSvg(page: PublicPage, host: string, photoOf: PhotoOf = () => null): string {
  const { cream, forest, leaf } = BRAND_COLORS;
  const headline = page.share.headline ?? page.title;
  const fitted = fitLines(headline, TEXT_WIDTH, [78, 70, 62, 54], 5, (value, size) =>
    measureText(DISPLAY, value, size),
  );
  const line = fitted.size * 1.06;
  // Between the logo and the address, a little above the middle.
  const top = CARD_HEIGHT / 2 - (fitted.lines.length * line) / 2 + fitted.size * 0.8;
  const logo = wordmarkSvg(LOGO_ON.forest, `x="${MARGIN}" y="62" width="150" height="47"`);
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${CARD_HEIGHT}" viewBox="0 0 ${CARD_WIDTH} ${CARD_HEIGHT}" role="img" aria-label="${escapeXml(headline)}">`,
    `<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="${forest}"/>`,
    slashBand(930, 290),
    logo,
    ...fitted.lines.map((text, i) =>
      drawText(DISPLAY, text, { x: MARGIN, y: top + i * line, size: fitted.size, fill: cream }),
    ),
    drawText(TEXT, host + (page.path === "/" ? "" : page.path), {
      x: MARGIN,
      y: CARD_HEIGHT - 64,
      size: 30,
      fill: leaf,
    }),
    ART[page.share.art]({ host, path: page.path, photoOf }),
    "</svg>",
  ].join("");
}
