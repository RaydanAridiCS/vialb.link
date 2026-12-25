import { APP_NAME } from "@/lib/constants";

/**
 * Every page that search engines should know. The sitemap, robots.txt, the footer and each page's own title and
 * description come from here, so a new page cannot be forgotten in one of them.
 */
export interface PublicPage {
  path: string;
  /** Under about 60 characters, or search results cut it off. The app name is added, except on the home page. */
  title: string;
  /** Under about 160 characters. What the reader gets, not what the page is. */
  description: string;
  /** The day its content last changed. Search engines stop trusting dates that move without a change. */
  updated: string;
  priority: number;
  /** Explains this site's own product. Left out everywhere when `MARKETING_PAGES` is off. */
  marketing?: true;
  /** Where the footer links to it; pages without one are linked from elsewhere. */
  footer?: { column: FooterColumn; label: string };
  /** What other apps show when the page is shared. The headline is the page's title unless given. */
  share: { art: ShareArt; headline?: string };
}

/** What is drawn beside the headline of a share image; see `src/features/marketing/page-image.ts`. */
export type ShareArt = "stage" | "bio" | "qr" | "report" | "shorten" | "utm" | "server" | "api" | "compare";

export type FooterColumn = "Product" | "Free tools" | "Compare" | "Guides" | "About";

export const HOME_TITLE = `${APP_NAME}: free URL shortener, QR codes and link in bio`;

export const PUBLIC_PAGES = [
  {
    path: "/",
    title: HOME_TITLE,
    description:
      "Shorten links, make QR codes and build a bio page for free. See which clicks came from where, and change a link's destination at any time. Open source.",
    updated: "2026-12-17",
    priority: 1,
    share: { art: "stage", headline: "Short links, QR codes and a bio page. All of it free." },
  },
  {
    path: "/demo",
    title: "Live demo: a full click report",
    description:
      "Open a complete link report with sample data: clicks by day, hour, country, device and source. No account needed.",
    updated: "2026-12-17",
    priority: 0.7,
    footer: { column: "Product", label: "Live demo" },
    share: { art: "report", headline: "See what a single link can tell you" },
  },
  {
    path: "/url-shortener",
    title: "Free URL shortener with your own names",
    description:
      "Paste a long address and get a short one. Pick the name yourself, change where it goes later, and see who opened it. Free, without ads.",
    updated: "2026-12-17",
    priority: 0.9,
    marketing: true,
    footer: { column: "Free tools", label: "URL shortener" },
    share: { art: "shorten", headline: "A free URL shortener without ads" },
  },
  {
    path: "/qr-code-generator",
    title: "Free QR code generator with logo",
    description:
      "Make a QR code for a link, Wi-Fi or text. Your colours, your logo, rounded or dotted shapes. SVG and PNG, no account, no watermark.",
    updated: "2026-12-17",
    priority: 0.9,
    marketing: true,
    footer: { column: "Free tools", label: "QR code generator" },
    share: { art: "qr", headline: "QR codes with your logo, free to download" },
  },
  {
    path: "/link-in-bio",
    title: "Free link in bio page for Instagram and TikTok",
    description:
      "One address for all your links. Twelve ready-made looks, videos, music and email sign-up, with clicks for every link. Free, and the branding can go.",
    updated: "2026-12-17",
    priority: 0.9,
    marketing: true,
    footer: { column: "Free tools", label: "Link in bio" },
    share: { art: "bio", headline: "A link in bio page that looks like you" },
  },
  {
    path: "/utm-builder",
    title: "UTM builder: campaign links for Google Analytics",
    description:
      "Add source, medium and campaign to a link so your analytics show where visits came from. Keeps names consistent and shortens the result.",
    updated: "2026-12-17",
    priority: 0.8,
    marketing: true,
    footer: { column: "Free tools", label: "UTM builder" },
    share: { art: "utm", headline: "Know which post brought the visit" },
  },
  {
    path: "/self-hosted-url-shortener",
    title: "Self-hosted URL shortener, open source",
    description:
      "Run your own link shortener with Docker and PostgreSQL. QR codes, bio pages, click reports, teams and a REST API under the MIT licence.",
    updated: "2026-12-17",
    priority: 0.8,
    marketing: true,
    footer: { column: "Free tools", label: "Self-hosting" },
    share: { art: "server", headline: "Your own link shortener, on your own server" },
  },
  {
    path: "/compare",
    title: "Compare URL shorteners and link in bio tools",
    description:
      "Linktree, Bitly, TinyURL, Short.io, Dub and Rebrandly next to Vialb: what their free plans hold, and what each of them does better.",
    updated: "2026-12-17",
    priority: 0.8,
    marketing: true,
    footer: { column: "Compare", label: "All comparisons" },
    share: { art: "stage", headline: "Six link tools and Vialb, side by side" },
  },
  {
    path: "/compare/linktree",
    title: "Free Linktree alternative, side by side",
    description:
      "Vialb next to Linktree's free plan: clicks kept for good, your own colours and no logo, all free. And what Linktree does better.",
    updated: "2026-12-17",
    priority: 0.8,
    marketing: true,
    footer: { column: "Compare", label: "Linktree" },
    share: { art: "compare", headline: "Vialb or Linktree?" },
  },
  {
    path: "/compare/bitly",
    title: "Free Bitly alternative, side by side",
    description:
      "Vialb next to Bitly's free plan: more than 5 links a month, no ads, and links you can change later. And what Bitly does better.",
    updated: "2026-12-17",
    priority: 0.8,
    marketing: true,
    footer: { column: "Compare", label: "Bitly" },
    share: { art: "compare", headline: "Vialb or Bitly?" },
  },
  {
    path: "/compare/tinyurl",
    title: "Free TinyURL alternative, side by side",
    description:
      "Vialb next to TinyURL's free plan: change where a link goes, see who clicked, add a password. And what TinyURL does better.",
    updated: "2026-12-17",
    priority: 0.8,
    marketing: true,
    footer: { column: "Compare", label: "TinyURL" },
    share: { art: "compare", headline: "Vialb or TinyURL?" },
  },
  {
    path: "/compare/dub",
    title: "Free Dub alternative, side by side",
    description:
      "Vialb next to Dub's free plan: more than 25 links a month, and clicks older than 30 days. And what Dub does better.",
    updated: "2026-12-17",
    priority: 0.6,
    marketing: true,
    footer: { column: "Compare", label: "Dub" },
    share: { art: "compare", headline: "Vialb or Dub?" },
  },
  {
    path: "/compare/rebrandly",
    title: "Free Rebrandly alternative, side by side",
    description:
      "Vialb next to Rebrandly's free plan: more than 10 links a month, QR codes without a watermark. And what Rebrandly does better.",
    updated: "2026-12-17",
    priority: 0.6,
    marketing: true,
    footer: { column: "Compare", label: "Rebrandly" },
    share: { art: "compare", headline: "Vialb or Rebrandly?" },
  },
  {
    path: "/compare/short-io",
    title: "Free Short.io alternative, side by side",
    description:
      "Vialb next to Short.io's free plan: passwords, end dates, teams and bio pages without paying. And what Short.io does better.",
    updated: "2026-12-17",
    priority: 0.6,
    marketing: true,
    footer: { column: "Compare", label: "Short.io" },
    share: { art: "compare", headline: "Vialb or Short.io?" },
  },
  {
    path: "/guides",
    title: "Guides for links, bio pages and QR codes",
    description:
      "Step by step: a link in your Instagram or TikTok bio, moving a page over from Linktree, and a QR code for a menu that can change.",
    updated: "2026-12-17",
    priority: 0.6,
    marketing: true,
    footer: { column: "Guides", label: "All guides" },
    share: { art: "stage", headline: "Small jobs, explained step by step" },
  },
  {
    path: "/guides/instagram-bio-link",
    title: "How to add a link to your Instagram bio",
    description:
      "Where Instagram keeps the link on your profile, how many you can add, and when one page with all your links is the better choice.",
    updated: "2026-12-17",
    priority: 0.7,
    marketing: true,
    footer: { column: "Guides", label: "Link in Instagram bio" },
    share: { art: "bio", headline: "Put a link in your Instagram bio" },
  },
  {
    path: "/guides/tiktok-bio-link",
    title: "How to add a link to your TikTok bio",
    description:
      "Who can add a link to a TikTok profile, where to find the button, and what to do while TikTok does not show it to you yet.",
    updated: "2026-12-17",
    priority: 0.7,
    marketing: true,
    footer: { column: "Guides", label: "Link in TikTok bio" },
    share: { art: "bio", headline: "Put a link in your TikTok bio" },
  },
  {
    path: "/guides/move-from-linktree",
    title: "How to move your page from Linktree",
    description:
      "Bring your links over in one go, pick a new look, and change the address in your profiles. What comes along, and what does not.",
    updated: "2026-12-17",
    priority: 0.7,
    marketing: true,
    footer: { column: "Guides", label: "Move from Linktree" },
    share: { art: "bio", headline: "Move your Linktree page over" },
  },
  {
    path: "/guides/qr-code-menu",
    title: "How to make a QR code for a menu",
    description:
      "A QR code for restaurant tables that stays right when the menu changes: the page, the code, the size to print and how to test it.",
    updated: "2026-12-17",
    priority: 0.7,
    marketing: true,
    footer: { column: "Guides", label: "QR code for a menu" },
    share: { art: "qr", headline: "A QR code for your menu, printed only once" },
  },
  {
    path: "/docs/api",
    title: "API reference",
    description: "Create and manage short links from your own code with the REST API.",
    updated: "2026-12-17",
    priority: 0.5,
    footer: { column: "Product", label: "API reference" },
    share: { art: "api", headline: "Make short links from your own code" },
  },
  {
    path: "/sign-up",
    title: "Create a free account",
    description: `Create a free ${APP_NAME} account to make short links, QR codes and a bio page, and to see who clicks.`,
    updated: "2026-12-17",
    priority: 0.6,
    footer: { column: "Product", label: "Create an account" },
    share: { art: "stage" },
  },
  {
    path: "/sign-in",
    title: "Sign in",
    description: `Sign in to ${APP_NAME} to manage your short links, QR codes and bio page.`,
    updated: "2026-12-17",
    priority: 0.3,
    share: { art: "stage" },
  },
  {
    path: "/report",
    title: "Report a link or page",
    description: `Seen a short link or bio page on ${APP_NAME} that is a scam, harmful or pretends to be someone else? Report it here. No account needed.`,
    updated: "2026-12-25",
    priority: 0.3,
    footer: { column: "About", label: "Report a link or page" },
    share: { art: "shorten" },
  },
  {
    path: "/terms",
    title: "Terms of use",
    description: `The rules for using this ${APP_NAME} instance: honest links, your account, and what happens to your data.`,
    updated: "2026-12-25",
    priority: 0.2,
    footer: { column: "About", label: "Terms of use" },
    share: { art: "shorten" },
  },
  {
    path: "/privacy",
    title: "Privacy policy",
    description: `What this ${APP_NAME} instance stores about you and the people who open your links, and for how long.`,
    updated: "2026-12-25",
    priority: 0.2,
    footer: { column: "About", label: "Privacy policy" },
    share: { art: "shorten" },
  },
] as const satisfies readonly PublicPage[];

export type PublicPath = (typeof PUBLIC_PAGES)[number]["path"];

/** The pages this site shows. Someone running their own copy may not want pages about the product. */
export function listedPages(marketing: boolean): readonly PublicPage[] {
  const pages: readonly PublicPage[] = PUBLIC_PAGES;
  return marketing ? pages : pages.filter((page) => !page.marketing);
}

/** The page's share image: `/og/home.png`, `/og/docs-api.png`. */
export function shareImagePath(path: string): string {
  return `/og/${path === "/" ? "home" : path.slice(1).replaceAll("/", "-")}.png`;
}

export function publicPage(path: PublicPath): PublicPage {
  // The type only allows paths from the list above.
  return PUBLIC_PAGES.find((page) => page.path === path) as PublicPage;
}
