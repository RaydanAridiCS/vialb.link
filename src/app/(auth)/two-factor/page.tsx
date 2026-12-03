import type { Metadata } from "next";
import { AuthCard } from "@/features/auth/components/auth-card";
import { TwoFactorForm } from "@/features/auth/components/auth-forms";
import { safeReturnPath } from "@/lib/return-path";

export const metadata: Metadata = { title: "Two-factor authentication" };

export default async function TwoFactorPage({ searchParams }: PageProps<"/two-factor">) {
  const next = safeReturnPath((await searchParams).next);
  return (
    <AuthCard
      title="Two-factor authentication"
      description="Enter the 6-digit code from your authenticator app."
    >
      <TwoFactorForm next={next} />
    </AuthCard>
  );
}
