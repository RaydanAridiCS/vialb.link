import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard } from "@/features/auth/components/auth-card";
import { SignUpView } from "@/features/auth/components/sign-up-view";
import { getAuthPageConfig } from "@/features/auth/config";
import { safeReturnPath, withReturnPath } from "@/lib/return-path";
import { pageMetadata } from "@/lib/page-metadata";
import { getSession } from "@/server/auth/session";

export const metadata: Metadata = pageMetadata("/sign-up");

export default async function SignUpPage({ searchParams }: PageProps<"/sign-up">) {
  const next = safeReturnPath((await searchParams).next);
  if (await getSession()) redirect(next);
  const config = await getAuthPageConfig();
  const footer = (
    <span>
      Already have an account?{" "}
      <Link href={withReturnPath("/sign-in", next)} className="text-foreground underline underline-offset-4">
        Sign in
      </Link>
    </span>
  );
  if (!config.allowSignups) {
    return (
      <AuthCard
        title="Sign-ups are closed"
        description="This instance is not accepting new accounts."
        footer={footer}
      >
        <p className="text-sm text-muted-foreground">
          Ask the administrator of this instance for an invitation.
        </p>
      </AuthCard>
    );
  }
  return (
    <SignUpView
      providers={config.providers}
      requireVerification={config.requireVerification}
      captcha={config.captcha}
      footer={footer}
      next={next}
    />
  );
}
