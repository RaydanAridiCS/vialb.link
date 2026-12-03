import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/features/auth/components/auth-card";
import { getAuthPageConfig } from "@/features/auth/config";
import { Button } from "@/components/ui/button";
import { ResetPasswordForm } from "@/features/auth/components/auth-forms";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const params = await searchParams;
  const token = typeof params.token === "string" && params.token !== "" ? params.token : null;
  if (!token) {
    const { showForgot } = await getAuthPageConfig();
    return (
      <AuthCard
        title="This reset link does not work"
        description="It has expired, was already used, or the address was not copied completely. Links work for one hour."
      >
        {showForgot ? (
          <Button size="lg" className="w-full" asChild>
            <Link href="/forgot-password">Send me a new link</Link>
          </Button>
        ) : (
          <p className="text-sm text-muted-foreground">
            Ask the administrator of this instance to help you back in.
          </p>
        )}
        <Button size="lg" variant="outline" className="w-full" asChild>
          <Link href="/sign-in">Back to sign in</Link>
        </Button>
      </AuthCard>
    );
  }
  return (
    <AuthCard title="Choose a new password">
      <ResetPasswordForm token={token} />
    </AuthCard>
  );
}
