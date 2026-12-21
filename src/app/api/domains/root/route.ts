import { env } from "@/lib/env";
import { requestSite } from "@/server/http/custom-domain";

/**
 * The bare address of a custom domain (`https://go.example.com/`), rewritten here by the proxy: it goes where the
 * workspace chose, or to this site's front page. Never permanent, so the choice can change.
 */
async function answer(request: Request): Promise<Response> {
  const site = await requestSite(request.headers);
  const target = (site.custom && site.domain?.rootRedirectUrl) || `${env.SITE_URL}/`;
  return new Response(null, {
    status: 302,
    headers: { Location: target, "Cache-Control": "private, no-store" },
  });
}

export const GET = answer;
export const HEAD = answer;
