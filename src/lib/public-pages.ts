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
  /** Where the footer links to it; pages without one are linked from elsewhere. */
  footer?: { column: FooterColumn; label: string };
  /** What other apps show when the page is shared. The headline is the page's title unless given. */
  share: { art: ShareArt; headline?: string };
}

/** What is drawn beside the headline of a share image; see `src/features/marketing/page-image.ts`. */
export type ShareArt = "stage" | "bio" | "qr" | "report" | "shorten" | "utm" | "server" | "api" | "compare";

export type FooterColumn = "Product" | "About";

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
    path: "/terms",
    title: "Terms of use",
    description: `The rules for using this ${APP_NAME} instance: honest links, your account, and what happens to your data.`,
    updated: "2026-12-03",
    priority: 0.2,
    footer: { column: "About", label: "Terms of use" },
    share: { art: "shorten" },
  },
  {
    path: "/privacy",
    title: "Privacy policy",
    description: `What this ${APP_NAME} instance stores about you and the people who open your links, and for how long.`,
    updated: "2026-12-03",
    priority: 0.2,
    footer: { column: "About", label: "Privacy policy" },
    share: { art: "shorten" },
  },
] as const satisfies readonly PublicPage[];

export type PublicPath = (typeof PUBLIC_PAGES)[number]["path"];

/** The page's share image: `/og/home.png`, `/og/docs-api.png`. */
export function shareImagePath(path: string): string {
  return `/og/${path === "/" ? "home" : path.slice(1).replaceAll("/", "-")}.png`;
}

export function publicPage(path: PublicPath): PublicPage {
  // The type only allows paths from the list above.
  return PUBLIC_PAGES.find((page) => page.path === path) as PublicPage;
}
