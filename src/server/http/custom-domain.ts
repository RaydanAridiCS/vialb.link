import "server-only";
import { hostOfRequest, isOwnHost, siteHostsOf } from "@/lib/domains";
import { env } from "@/lib/env";
import { getContainer } from "@/server/container";
import type { Domain } from "@/server/domain/types";

/** Where a request came in: this site, or a custom domain (`domain` is `null` when nobody verified that name). */
export type RequestSite = { custom: false } | { custom: true; hostname: string; domain: Domain | null };

/** The same test the proxy makes (src/proxy.ts), with the domain looked up. */
export async function requestSite(headers: Headers): Promise<RequestSite> {
  if (!env.CUSTOM_DOMAINS_TARGET) return { custom: false };
  const hostname = hostOfRequest(headers.get("host"));
  if (hostname === null || isOwnHost(hostname, siteHostsOf(env.SITE_URL, env.BETTER_AUTH_URL))) {
    return { custom: false };
  }
  return { custom: true, hostname, domain: await getContainer().domains.forHost(hostname) };
}
