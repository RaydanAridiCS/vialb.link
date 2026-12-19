import { listedPages } from "@/lib/public-pages";

/**
 * Short links live at the root, next to the pages, so the rules start from "nothing" and name what is open.
 * Listing every short link in a search engine would bury the site itself and make the domain look like spam.
 */

/** Files a page needs before a search engine can see it the way people do, and the pictures it shows. */
const ASSETS = [
  "/_next/static/",
  "/favicon.ico",
  "/icon.svg",
  "/apple-icon",
  "/icons/",
  "/examples/",
  "/manifest.webmanifest",
  "/opengraph-image",
  "/og/",
  "/api/media/",
  "/api/bio/*/card.png",
  "/api/v1/openapi.json",
  // Google obeys these rules for the sitemap too, even though the last line of robots.txt points to it.
  "/sitemap.xml",
];

/**
 * Apps that fetch an address somebody shared, to show its title and picture. X and LinkedIn obey robots.txt, so
 * without their own group a short link would be shared as bare text. Applebot is missing on purpose: it also
 * feeds Apple's search.
 */
export const PREVIEW_AGENTS = [
  "Twitterbot",
  "LinkedInBot",
  "facebookexternalhit",
  "Facebot",
  "Slackbot",
  "Slackbot-LinkExpanding",
  "Discordbot",
  "TelegramBot",
  "WhatsApp",
  "SkypeUriPreview",
  "Pinterestbot",
  "redditbot",
  "Embedly",
  "Mastodon",
];

export interface RobotsRule {
  userAgent: string | string[];
  allow: string[];
  disallow: string[];
}

export function robotsRules({ marketing }: { marketing: boolean }): RobotsRule[] {
  return [
    {
      userAgent: "*",
      allow: [
        // "$" ends the address, so that "/demo" does not open a short link called "/demolition". "?" is the same page
        // with a query, such as a campaign tag.
        ...listedPages(marketing).flatMap(({ path }) => [`${path}$`, `${path}?`]),
        "/@",
        ...ASSETS,
      ],
      disallow: ["/"],
    },
    {
      userAgent: PREVIEW_AGENTS,
      allow: ["/", "/api/media/", "/api/bio/*/card.png"],
      disallow: ["/api/", "/dashboard", "/admin", "/invite/", "/stats/"],
    },
  ];
}
