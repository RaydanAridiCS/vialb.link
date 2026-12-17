import { headers } from "next/headers";
import type { QuickShortenProps } from "@/features/links/components/quick-shorten";
import { env } from "@/lib/env";
import { getSession } from "@/server/auth/session";
import { getContainer } from "@/server/container";

export interface Visitor {
  signedIn: boolean;
  allowSignups: boolean;
  /** How long a link made without an account lasts, in words; `null` when that is not possible here. */
  anonymousLifetime: string | null;
  siteUrl: string;
  host: string;
  shortener: Pick<QuickShortenProps, "signedIn" | "anonymousAllowed" | "turnstileSiteKey" | "nonce">;
}

/** "24 hours", "7 days". */
function lifetime(hours: number): string {
  return hours % 24 === 0 && hours > 24 ? `${hours / 24} days` : `${hours} hours`;
}

/** What a public page needs to know about who is looking. Works without a database: everyone then looks signed out. */
export async function visitor(): Promise<Visitor> {
  const { settings: stored, abuse } = getContainer();
  const [session, settings, nonce] = await Promise.all([
    getSession().catch(() => null),
    stored.get().catch(() => ({
      allowAnonymousLinks: env.ALLOW_ANONYMOUS_LINKS,
      allowSignups: env.ALLOW_SIGNUPS,
      anonLinkTtlHours: env.ANON_LINK_TTL_HOURS,
    })),
    headers()
      .then((h) => h.get("x-nonce") ?? undefined)
      .catch(() => undefined),
  ]);
  const siteUrl = env.SITE_URL.replace(/\/$/, "");
  const signedIn = session !== null;
  return {
    signedIn,
    allowSignups: settings.allowSignups,
    anonymousLifetime: settings.allowAnonymousLinks ? lifetime(settings.anonLinkTtlHours) : null,
    siteUrl,
    host: new URL(siteUrl).host,
    shortener: {
      signedIn,
      anonymousAllowed: settings.allowAnonymousLinks,
      turnstileSiteKey: abuse.captchaSiteKey,
      nonce,
    },
  };
}
