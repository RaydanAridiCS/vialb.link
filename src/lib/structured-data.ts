import { APP_NAME, GITHUB_URL } from "@/lib/constants";
import { publicPage, shareImagePath, type PublicPath } from "@/lib/public-pages";

/**
 * schema.org descriptions for search engines. Only what the page itself shows: no ratings, no user numbers.
 * Types: https://schema.org, and what Google reads: https://developers.google.com/search/docs/appearance/structured-data
 */
export type JsonLdNode = Record<string, unknown>;

/** The name Google prints above a result, the organisation behind it, and the app with its price. */
export function siteGraph(siteUrl: string): JsonLdNode {
  const { description } = publicPage("/");
  const organization = `${siteUrl}/#organization`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": organization,
        name: APP_NAME,
        url: `${siteUrl}/`,
        logo: `${siteUrl}/icon.svg`,
        sameAs: [GITHUB_URL],
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        name: APP_NAME,
        alternateName: new URL(siteUrl).host,
        url: `${siteUrl}/`,
        publisher: { "@id": organization },
      },
      {
        "@type": "SoftwareApplication",
        name: APP_NAME,
        url: `${siteUrl}/`,
        description,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Any (web browser)",
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        license: `${GITHUB_URL}/blob/main/LICENSE`,
      },
    ],
  };
}

/** "Home > Compare > Linktree" in place of the bare address. */
export function breadcrumbs(siteUrl: string, trail: readonly { name: string; path: string }[]): JsonLdNode {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map(({ name, path }, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name,
      item: `${siteUrl}${path}`,
    })),
  };
}

export interface ProfileFacts {
  handle: string;
  displayName: string | null;
  bio: string | null;
  avatarUrl: string | null;
  socials: readonly { url: string }[];
}

/** A bio page. Google accepts a person or an organisation here; the page does not say which, and most are people. */
export function profilePage(siteUrl: string, page: ProfileFacts): JsonLdNode {
  const url = `${siteUrl}/@${page.handle}`;
  const sameAs = page.socials.map((social) => social.url).filter((address) => /^https?:/i.test(address));
  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url,
    mainEntity: {
      "@type": "Person",
      "@id": `${url}#person`,
      name: page.displayName ?? `@${page.handle}`,
      alternateName: `@${page.handle}`,
      url,
      ...(page.bio ? { description: page.bio } : {}),
      ...(page.avatarUrl ? { image: new URL(page.avatarUrl, siteUrl).href } : {}),
      ...(sameAs.length > 0 ? { sameAs } : {}),
    },
  };
}

/** A guide: what it explains and when it was last checked. */
export function article(siteUrl: string, path: PublicPath): JsonLdNode {
  const { title, description, updated } = publicPage(path);
  const publisher = { "@type": "Organization", "@id": `${siteUrl}/#organization`, name: APP_NAME };
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: title,
    description,
    dateModified: updated,
    image: `${siteUrl}${shareImagePath(path)}`,
    mainEntityOfPage: `${siteUrl}${path}`,
    author: publisher,
    publisher,
  };
}

/** A tool that runs on the page itself. */
export function toolApp(siteUrl: string, path: PublicPath): JsonLdNode {
  const { title, description } = publicPage(path);
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: title,
    description,
    url: `${siteUrl}${path}`,
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Any (web browser)",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    publisher: { "@type": "Organization", "@id": `${siteUrl}/#organization`, name: APP_NAME },
  };
}
