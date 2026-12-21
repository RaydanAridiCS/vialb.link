import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { admin, captcha, twoFactor } from "better-auth/plugins";
import { APP_NAME } from "@/lib/constants";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import { DomainError } from "@/server/errors";
import { getContainer } from "@/server/container";
import { db } from "@/server/db/client";
import * as schema from "@/server/db/schema";

import { renderPasswordResetEmail, renderVerificationEmail } from "@/server/auth/email-templates";

const socialProviders: Parameters<typeof betterAuth>[0]["socialProviders"] = {};
if (env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET) {
  socialProviders.github = { clientId: env.GITHUB_CLIENT_ID, clientSecret: env.GITHUB_CLIENT_SECRET };
}
if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) {
  socialProviders.google = { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET };
}

export const enabledSocialProviders = Object.keys(socialProviders) as ("github" | "google")[];

/**
 * Cloudflare Turnstile on account sign-up with email and password, when both keys are set (the same switch as
 * for anonymous links). Social sign-ups go through Google or GitHub, which do their own checks.
 */
const signUpCaptcha =
  env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET_KEY
    ? [
        captcha({
          provider: "cloudflare-turnstile",
          secretKey: env.TURNSTILE_SECRET_KEY,
          endpoints: ["/sign-up/email"],
        }),
      ]
    : [];

async function sendMail(to: string, subject: string, text: string, html?: string) {
  try {
    await getContainer().mailer.send({ to, subject, text, html });
  } catch (error) {
    logger.error({ err: error, subject }, "Failed to send email");
  }
}

/**
 * The admin plugin's own HTTP endpoints. The app calls the few it needs on the server (`auth.api.*`, which this list
 * does not affect), so the admin log sees every ban and role change. Closing them over HTTP also means nobody can
 * sign in as another person or read where people sign in from (sessions hold IP addresses). See docs/admin.md.
 */
export const CLOSED_ADMIN_PATHS = [
  "/admin/get-user",
  "/admin/create-user",
  "/admin/update-user",
  "/admin/list-users",
  "/admin/list-user-sessions",
  "/admin/ban-user",
  "/admin/unban-user",
  "/admin/set-role",
  "/admin/impersonate-user",
  "/admin/stop-impersonating",
  "/admin/revoke-user-session",
  "/admin/revoke-user-sessions",
  "/admin/remove-user",
  "/admin/set-user-password",
  "/admin/has-permission",
];

export const auth = betterAuth({
  appName: APP_NAME,
  disabledPaths: CLOSED_ADMIN_PATHS,
  baseURL: env.BETTER_AUTH_URL ?? env.SITE_URL,
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins: [env.SITE_URL, ...(env.BETTER_AUTH_URL ? [env.BETTER_AUTH_URL] : [])],
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
      twoFactor: schema.twoFactor,
    },
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    requireEmailVerification: env.REQUIRE_EMAIL_VERIFICATION,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      const { text, html } = renderPasswordResetEmail({
        appName: APP_NAME,
        siteUrl: env.SITE_URL,
        resetUrl: url,
        userEmail: user.email,
        userName: user.name,
      });
      await sendMail(user.email, `Reset your ${APP_NAME} password`, text, html);
    },
  },
  emailVerification: {
    sendOnSignUp: env.REQUIRE_EMAIL_VERIFICATION,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      const { text, html } = renderVerificationEmail({
        appName: APP_NAME,
        siteUrl: env.SITE_URL,
        verificationUrl: url,
        userEmail: user.email,
        userName: user.name,
      });
      await sendMail(user.email, `Verify your ${APP_NAME} email`, text, html);
    },
  },
  socialProviders,
  user: {
    deleteUser: {
      enabled: true,
      // Refuses while the person is the only owner of a team that has other members.
      beforeDelete: async (user) => {
        try {
          await getContainer().workspaces.prepareAccountDeletion(user.id);
        } catch (error) {
          if (error instanceof DomainError) throw new APIError("BAD_REQUEST", { message: error.message });
          throw error;
        }
      },
    },
  },
  advanced: {
    ipAddress: { ipAddressHeaders: ["x-forwarded-for"] },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          const { repos, settings } = getContainer();
          const isFirstUser = (await repos.users.count()) === 0;
          const isConfiguredAdmin =
            !!env.ADMIN_EMAIL && user.email.toLowerCase() === env.ADMIN_EMAIL.toLowerCase();
          if (!isFirstUser && !isConfiguredAdmin && !(await settings.get()).allowSignups) {
            throw new APIError("FORBIDDEN", { message: "Sign-ups are disabled on this instance" });
          }
          // The very first account (or ADMIN_EMAIL) becomes the instance admin.
          return { data: { ...user, role: isFirstUser || isConfiguredAdmin ? "admin" : "user" } };
        },
      },
    },
  },
  plugins: [
    twoFactor({ issuer: APP_NAME }),
    admin({ defaultRole: "user", adminRoles: ["admin"] }),
    ...signUpCaptcha,
    // Must be last: lets server actions set auth cookies.
    nextCookies(),
  ],
});

export type Session = typeof auth.$Infer.Session;
