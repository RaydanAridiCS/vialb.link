import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";
import { normalizeHostname } from "@/lib/domains";

const bool = (fallback: boolean) => z.stringbool().default(fallback);
const optionalString = z.string().min(1).optional();

/**
 * Validated environment. Importing this module throws on startup if any
 * variable is missing or malformed, so misconfiguration fails fast instead of
 * surfacing as a confusing runtime error. Every variable is documented in
 * `.env.example` and docs/configuration.md.
 */
export const env = createEnv({
  server: {
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    DATABASE_URL: z.url(),
    DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(200).default(10),
    // Prepared statements break PgBouncer in transaction pooling mode.
    DATABASE_PREPARE: bool(true),
    SITE_URL: z.url().transform((value) => value.replace(/\/+$/, "")),

    BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
    BETTER_AUTH_URL: z
      .url()
      .optional()
      .transform((value) => value?.replace(/\/+$/, "")),
    GITHUB_CLIENT_ID: optionalString,
    GITHUB_CLIENT_SECRET: optionalString,
    GOOGLE_CLIENT_ID: optionalString,
    GOOGLE_CLIENT_SECRET: optionalString,
    REQUIRE_EMAIL_VERIFICATION: bool(false),

    RESEND_API_KEY: optionalString,
    EMAIL_FROM: optionalString,
    /** Shown on the public pages, for questions and for reporting a link or page. */
    CONTACT_EMAIL: z.email().optional(),

    /**
     * Turns custom domains on: the host name workspaces point their own domain at with a CNAME record (for example
     * `domains.example.com`). Unset = no custom domains.
     */
    CUSTOM_DOMAINS_TARGET: z
      .string()
      .trim()
      .min(1)
      .optional()
      .transform((value, ctx) => {
        if (value === undefined) return undefined;
        const { hostname } = normalizeHostname(value);
        if (hostname === null) {
          ctx.addIssue({
            code: "custom",
            message: "CUSTOM_DOMAINS_TARGET must be a host name, such as domains.example.com",
          });
          return z.NEVER;
        }
        return hostname;
      }),

    ALLOW_ANONYMOUS_LINKS: bool(false),
    ALLOW_SIGNUPS: bool(true),
    ANON_LINK_TTL_HOURS: z.coerce.number().int().min(1).max(8760).default(720),
    /** Pages about the product itself: tools, comparisons and guides. */
    MARKETING_PAGES: bool(true),
    PIXELS_ENABLED: bool(false),
    /** Runs the in-process job scheduler. Turn off on all but one replica. */
    JOBS_ENABLED: bool(true),
    HEALTH_MONITOR_ENABLED: bool(false),
    WEEKLY_REPORT_ENABLED: bool(false),
    /** 0 = Sunday … 6 = Saturday, UTC. */
    REPORT_SEND_DAY: z.coerce.number().int().min(0).max(6).default(1),
    /** Days to keep individual clicks; 0 keeps them forever. */
    /** A conversion must be reported within this many days of the click. */
    CONVERSION_WINDOW_DAYS: z.coerce.number().int().min(1).max(365).default(30),
    /** Administrators must use two-factor authentication to open the admin area. */
    REQUIRE_ADMIN_2FA: bool(false),
    /** Break-glass: switches the admin 2FA requirement off whatever the saved setting says. */
    ADMIN_2FA_EMERGENCY_OFF: bool(false),
    CLICK_RETENTION_DAYS: z.coerce.number().int().min(0).max(3650).default(0),
    REPORT_SEND_HOUR_UTC: z.coerce.number().int().min(0).max(23).default(8),
    HEALTH_CHECK_INTERVAL_HOURS: z.coerce.number().int().min(1).max(168).default(24),
    HEALTH_FAILURE_THRESHOLD: z.coerce.number().int().min(1).max(20).default(3),
    /** Reads the pages behind links, so shared links show their title and picture. */
    DESTINATION_PREVIEWS: bool(true),
    /** Lets the health monitor and link previews reach private addresses (intranet deployments, local tests). */
    HEALTH_ALLOW_PRIVATE_TARGETS: bool(false),
    /** Lets webhook endpoints be on private networks or plain http (intranet deployments, local tests). */
    WEBHOOKS_ALLOW_PRIVATE_TARGETS: bool(false),
    ADMIN_EMAIL: z.email().optional(),

    REDIRECT_STATUS: z
      .enum(["302", "307"])
      .default("302")
      .transform((value) => Number(value) as 302 | 307),
    FORWARD_QUERY_PARAMS: bool(true),
    PUBLIC_QR_ENDPOINT: bool(false),
    REFERRER_POLICY: z
      .enum(["strict-origin-when-cross-origin", "unsafe-url", "origin", "no-referrer"])
      .default("strict-origin-when-cross-origin"),
    HSTS_MAX_AGE: z.coerce.number().int().min(0).default(15552000),

    TRUST_PROXY: bool(false),
    TRUSTED_PROXY_HOPS: z.coerce.number().int().min(1).max(10).default(1),
    TRUST_PROXY_GEO_HEADERS: bool(false),
    GEOLITE2_DB_PATH: optionalString,

    REDIS_URL: z.url().optional(),
    TURNSTILE_SITE_KEY: optionalString,
    TURNSTILE_SECRET_KEY: optionalString,
    SAFE_BROWSING_API_KEY: optionalString,
    SENTRY_DSN: z.url().optional(),

    LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  },
  client: {},
  experimental__runtimeEnv: {},
  emptyStringAsUndefined: true,
  // Escape hatch for tooling (lint, typegen) that imports modules without a
  // real environment. Never set this for a running server.
  skipValidation: process.env.SKIP_ENV_VALIDATION === "1",
});

export type Env = typeof env;
