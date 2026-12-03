"use client";

import { adminClient, twoFactorClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import { withReturnPath } from "@/lib/return-path";

/** Browser-side Better Auth client (same origin, cookie sessions). */
export const authClient = createAuthClient({
  plugins: [
    twoFactorClient({
      onTwoFactorRedirect() {
        // Called by Better Auth outside React, so no router is available here.
        const next = new URLSearchParams(window.location.search).get("next") ?? "";
        window.location.href = withReturnPath("/two-factor", next);
      },
    }),
    adminClient(),
  ],
});

export const { useSession, signOut } = authClient;
