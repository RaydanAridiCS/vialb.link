import "server-only";
import { headers } from "next/headers";
import { env } from "@/lib/env";
import { enabledSocialProviders } from "@/server/auth/auth";
import { getContainer } from "@/server/container";

/** What the auth pages should offer on this instance. */
export async function getAuthPageConfig() {
  const { settings, mailer, repos, abuse } = getContainer();
  const [effective, userCount, nonce] = await Promise.all([
    settings.get().catch(() => ({
      allowAnonymousLinks: env.ALLOW_ANONYMOUS_LINKS,
      allowSignups: env.ALLOW_SIGNUPS,
      anonLinkTtlHours: env.ANON_LINK_TTL_HOURS,
      blockedDomains: [],
    })),
    repos.users.count().catch(() => 1),
    headers()
      .then((h) => h.get("x-nonce") ?? undefined)
      .catch(() => undefined),
  ]);
  return {
    providers: enabledSocialProviders,
    // Without email delivery, reset links only reach the server log, which is useful in development only.
    showForgot: mailer.isConfigured || env.NODE_ENV !== "production",
    allowSignups: effective.allowSignups || userCount === 0,
    requireVerification: env.REQUIRE_EMAIL_VERIFICATION,
    /** Turnstile on the sign-up form; `null` when the instance has no captcha keys. */
    captcha: abuse.captchaSiteKey ? { siteKey: abuse.captchaSiteKey, nonce } : null,
  };
}
