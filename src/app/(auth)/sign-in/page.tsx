import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard } from "@/features/auth/components/auth-card";
import { SignInForm, SocialButtons } from "@/features/auth/components/auth-forms";
import { getAuthPageConfig } from "@/features/auth/config";
import { safeReturnPath, withReturnPath } from "@/lib/return-path";
import { pageMetadata } from "@/lib/page-metadata";
import { getSession } from "@/server/auth/session";

export const metadata: Metadata = pageMetadata("/sign-in");

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  const params = await searchParams;
  const next = safeReturnPath(params.next);
  if (await getSession()) redirect(next);
  const config = await getAuthPageConfig();
  return (
    <AuthCard
      title="Welcome back"
      description="Sign in to manage your links."
      footer={
        config.allowSignups ? (
          <span>
            No account?{" "}
            <Link
              href={withReturnPath("/sign-up", next)}
              className="text-foreground underline underline-offset-4"
            >
              Sign up
            </Link>
          </span>
        ) : undefined
      }
    >
      {params.reset ? (
        <p
          role="status"
          className="rounded-lg border border-success/20 bg-success/10 px-3 py-2 text-sm text-success"
        >
          Password updated. Sign in with your new password.
        </p>
      ) : null}
      {params.verified ? (
        <p
          role="status"
          className="rounded-lg border border-success/20 bg-success/10 px-3 py-2 text-sm text-success"
        >
          Email verified successfully. Sign in with your credentials.
        </p>
      ) : null}
      <SocialButtons providers={config.providers} next={next} />
      <SignInForm showForgot={config.showForgot} next={next} />
    </AuthCard>
  );
}
