import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3100);
const BASE_URL = `http://localhost:${PORT}`;
export const E2E_DATABASE_URL =
  process.env.E2E_DATABASE_URL ?? "postgres://vialb:vialb@localhost:5432/vialb_e2e";

/**
 * E2E tests run against the production build (`pnpm run build` first) with a
 * dedicated database that is migrated and wiped in global setup.
 */
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  globalSetup: "./tests/e2e/global-setup.ts",
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], storageState: "tests/e2e/.auth/admin.json" },
      dependencies: ["setup"],
    },
  ],
  webServer: {
    command: `pnpm exec next start -p ${PORT}`,
    // Liveness only: the web server starts before global setup creates the database.
    url: `${BASE_URL}/api/health?live`,
    // Opt-in only: silently reusing a stale server hides fresh build changes.
    reuseExistingServer: process.env.E2E_REUSE_SERVER === "1",
    timeout: 120_000,
    env: {
      DATABASE_URL: E2E_DATABASE_URL,
      SITE_URL: BASE_URL,
      BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET ?? "e2e-secret-e2e-secret-e2e-secret-e2e-secret",
      ALLOW_ANONYMOUS_LINKS: "false",
      // Lets the routing specs pick a country with a cf-ipcountry header.
      TRUST_PROXY_GEO_HEADERS: "true",
      ALLOW_SIGNUPS: "true",
      // Lets the pixel specs send visitors through the consent page.
      PIXELS_ENABLED: "true",
      // The destination health monitor, aimed at a throwaway server on 127.0.0.1 inside the specs. The
      // scheduler stays off so no background pass ever contacts the example.com destinations other specs use.
      HEALTH_MONITOR_ENABLED: "true",
      HEALTH_ALLOW_PRIVATE_TARGETS: "true",
      JOBS_ENABLED: "false",
      // Never send real email from a test run, whatever the developer's .env says.
      RESEND_API_KEY: "",
      EMAIL_FROM: "",
      // Specs sign people up through the form, which shows a Turnstile check when these are set.
      TURNSTILE_SITE_KEY: "",
      TURNSTILE_SECRET_KEY: "",
      // Custom domains on, so the domain spec can ask for links under another host name.
      CUSTOM_DOMAINS_TARGET: "domains.e2e.test",
      // Lets the webhook spec point an endpoint at a receiver on 127.0.0.1.
      WEBHOOKS_ALLOW_PRIVATE_TARGETS: "true",
      LOG_LEVEL: "warn",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
});
