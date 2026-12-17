import type { Metadata } from "next";
import { APP_NAME } from "@/lib/constants";
import { publicPage, shareImagePath, type PublicPath } from "@/lib/public-pages";

/**
 * The head of a public page: its title and description, one canonical address whatever the query says, and the card
 * other apps show. Next replaces a parent's `openGraph` as a whole, so the picture has to be named here.
 */
export function pageMetadata(path: PublicPath): Metadata {
  const { title, description, updated } = publicPage(path);
  const isHome = path === "/";
  const shared = isHome ? title : `${title} · ${APP_NAME}`;
  // Apps keep a picture for as long as its address stays the same.
  const url = `${shareImagePath(path)}?v=${updated}`;
  const images = [{ url, width: 1200, height: 630, alt: shared }];
  return {
    title: isHome ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    robots: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
    openGraph: { type: "website", siteName: APP_NAME, url: path, title: shared, description, images },
    twitter: { card: "summary_large_image", title: shared, description, images },
  };
}
