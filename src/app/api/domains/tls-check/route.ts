import { normalizeHostname } from "@/lib/domains";
import { getContainer } from "@/server/container";

/**
 * Asked by a web server that issues certificates on demand (Caddy's `on_demand_tls ask`, see
 * docs/custom-domains.md): 200 when `?domain=` is a verified custom domain, else 404. Only verified names get a
 * certificate, so nobody can make the server request certificates for names that are not in use here.
 */
export async function GET(request: Request): Promise<Response> {
  const headers = { "Cache-Control": "no-store" };
  const { hostname } = normalizeHostname(new URL(request.url).searchParams.get("domain") ?? "");
  const domain = hostname ? await getContainer().domains.forHost(hostname) : null;
  return new Response(null, { status: domain ? 200 : 404, headers });
}
