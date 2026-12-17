import { NextResponse, type NextRequest } from "next/server";
import { RESERVED_CODES } from "@/lib/constants";
import { currentDatabaseProblem, DATABASE_RETRY_AFTER_SECONDS, needsDatabase } from "@/lib/db-status";
import { EMBED_FRAME_HOSTS } from "@/lib/embeds";
import { RETURN_PATH_HEADER } from "@/lib/return-path";
import { staticPageCsp, unavailableHtml } from "@/lib/static-pages";

/**
 * Per-request CSP nonce + security headers (Next 16 "proxy", formerly
 * middleware). Reads process.env directly to stay lightweight; the same
 * variables are validated at startup by src/lib/env.ts.
 */
export function proxy(request: NextRequest) {
  // Bio pages live at /@handle (rewritten to /u/handle, see next.config.ts). Send the
  // internal path and the percent-encoded form to the canonical URL.
  const handle =
    /^\/u\/([A-Za-z0-9_]{1,50})\/?$/.exec(request.nextUrl.pathname)?.[1] ??
    /^\/%40([A-Za-z0-9_]{1,50})\/?$/.exec(request.nextUrl.pathname)?.[1];
  if (handle) return NextResponse.redirect(new URL(`/@${handle}`, process.env.SITE_URL ?? request.url), 308);

  const isDev = process.env.NODE_ENV === "development";
  const siteUrl = process.env.SITE_URL ?? "";

  // A single path segment that is not a reserved page name can only be a short code, which the
  // redirect route answers with its own bodies (404, bot preview, pixel page) and its own CSP. If the
  // proxy set one here it would replace theirs, so those responses get the other headers only.
  const segment = /^\/([A-Za-z0-9_-]{1,50})$/.exec(request.nextUrl.pathname)?.[1];
  const isShortCode = segment !== undefined && !RESERVED_CODES.has(segment.toLowerCase());

  // A server action answers for itself, in the form it was sent from; a page in its place would lose that form.
  if (
    currentDatabaseProblem() !== null &&
    !request.headers.has("next-action") &&
    needsDatabase(request.nextUrl.pathname, isShortCode)
  ) {
    return withSecurityHeaders(unavailable(request.nextUrl.pathname), { isDev, siteUrl });
  }

  if (isShortCode) {
    return withSecurityHeaders(NextResponse.next(), { isDev, siteUrl });
  }

  // Uploaded pictures set their own, much stricter CSP, for the same reason.
  if (request.nextUrl.pathname.startsWith("/api/media/")) {
    return withSecurityHeaders(NextResponse.next(), { isDev, siteUrl });
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const turnstile = process.env.TURNSTILE_SITE_KEY ? " https://challenges.cloudflare.com" : "";
  // Only bio pages may show players, and only from the providers the app builds addresses for.
  const players = /^\/@[A-Za-z0-9_]{1,50}\/?$/.test(request.nextUrl.pathname)
    ? ` ${Object.values(EMBED_FRAME_HOSTS).join(" ")}`
    : "";

  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    // Inline style attributes are used by Radix/Recharts; scripts stay nonce-only.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    `connect-src 'self'${turnstile}`,
    `frame-src 'self'${turnstile}${players}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(siteUrl.startsWith("https://") ? ["upgrade-insecure-requests"] : []),
  ].join("; ");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  // So a page that needs a session can come back here after signing in.
  const search = new URLSearchParams(request.nextUrl.search);
  search.delete("_rsc");
  requestHeaders.set(RETURN_PATH_HEADER, `${request.nextUrl.pathname}${search.size > 0 ? `?${search}` : ""}`);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  // Public stats pages are for whoever holds the address: no indexing, and the address must not leak in Referer.
  if (request.nextUrl.pathname.startsWith("/stats/")) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    response.headers.set("Referrer-Policy", "no-referrer");
  }
  return withSecurityHeaders(response, { isDev, siteUrl });
}

/** 503 asks browsers and search engines to come back, instead of treating the page as broken or gone. */
function unavailable(pathname: string): NextResponse {
  const headers = { "Cache-Control": "no-store", "Retry-After": String(DATABASE_RETRY_AFTER_SECONDS) };
  if (pathname.startsWith("/api/")) {
    return NextResponse.json(
      { error: { code: "UNAVAILABLE", message: "Temporarily unavailable. Please try again in a moment." } },
      { status: 503, headers },
    );
  }
  return new NextResponse(unavailableHtml(), {
    status: 503,
    headers: {
      ...headers,
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": staticPageCsp(),
    },
  });
}

function withSecurityHeaders(
  response: NextResponse,
  { isDev, siteUrl }: { isDev: boolean; siteUrl: string },
) {
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), interest-cohort=()");
  response.headers.set("Cross-Origin-Opener-Policy", "same-origin");
  if (!response.headers.has("Referrer-Policy")) {
    response.headers.set("Referrer-Policy", process.env.REFERRER_POLICY ?? "strict-origin-when-cross-origin");
  }
  const hstsMaxAge = Number(process.env.HSTS_MAX_AGE ?? 15552000);
  if (!isDev && siteUrl.startsWith("https://") && hstsMaxAge > 0) {
    response.headers.set("Strict-Transport-Security", `max-age=${hstsMaxAge}; includeSubDomains`);
  }
  return response;
}

export const config = {
  matcher: [
    {
      // Skip static assets, the Scalar docs page (sets its own CSP) and prefetches.
      source: "/((?!_next/static|_next/image|favicon.ico|docs/api|api/health).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
