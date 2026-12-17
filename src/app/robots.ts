import type { MetadataRoute } from "next";
import { env } from "@/lib/env";
import { robotsRules } from "@/lib/robots-rules";

// Rendered per request so the runtime SITE_URL is used (not the build-time one).
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  return { rules: robotsRules({ marketing: env.MARKETING_PAGES }), sitemap: `${env.SITE_URL}/sitemap.xml` };
}
