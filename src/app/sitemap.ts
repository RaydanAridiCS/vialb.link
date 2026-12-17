import type { MetadataRoute } from "next";
import { currentDatabaseProblem } from "@/lib/db-status";
import { env } from "@/lib/env";
import { listedPages } from "@/lib/public-pages";
import { getContainer } from "@/server/container";

// Rendered per request so the runtime SITE_URL is used (not the build-time one).
export const dynamic = "force-dynamic";

/** The public pages, and the bio pages whose owners let search engines in. Short links are never listed. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const bios =
    currentDatabaseProblem() === null
      ? await getContainer()
          .bio.listForSearch()
          .catch(() => [])
      : [];
  return [
    ...listedPages(env.MARKETING_PAGES).map(({ path, updated, priority }) => ({
      url: `${env.SITE_URL}${path}`,
      lastModified: updated,
      priority,
    })),
    ...bios.map(({ handle, updatedAt }) => ({
      url: `${env.SITE_URL}/@${handle}`,
      lastModified: updatedAt,
      priority: 0.4,
    })),
  ];
}
