"use client";

import { CheckCircle2, ChevronRight, MailCheck, RefreshCw, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { APP_NAME } from "@/lib/constants";

interface EmailVerificationCardProps {
  email: string;
  onBack?: () => void;
  callbackURL?: string;
}

export function EmailVerificationCard({
  email,
  onBack,
  callbackURL = "/verify-email",
}: EmailVerificationCardProps) {
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  // This card replaces the form that had the focus; without this, screen readers would not notice.
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const interval = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [cooldown]);

  async function handleResend() {
    if (cooldown > 0 || resending) return;
    setResending(true);
    try {
      const { error } = await authClient.sendVerificationEmail({
        email,
        callbackURL,
      });

      if (error) {
        toast.error(error.message ?? "Could not resend verification email. Please try again.");
      } else {
        toast.success("Verification email resent! Check your inbox.");
        setCooldown(60);
      }
    } catch {
      toast.error("Failed to send verification email. Please check your connection.");
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <MailCheck className="size-7 text-primary" aria-hidden />
        <h2 ref={heading} tabIndex={-1} className="font-display text-2xl outline-none">
          Check your inbox
        </h2>
        <p className="text-sm text-muted-foreground">
          We sent an activation link to{" "}
          <strong className="font-medium break-all text-foreground">{email}</strong>
        </p>
      </div>

      <ol className="list-decimal space-y-2 pl-5 text-sm text-foreground/85 marker:text-muted-foreground">
        <li>
          Open the verification email sent from <strong>{APP_NAME}</strong>.
        </li>
        <li>
          Click <strong>Verify email address</strong> to activate your account.
        </li>
        <li>Then continue to your dashboard.</li>
      </ol>

      {/* Resend Action */}
      <div className="space-y-3 pt-1">
        <Button
          type="button"
          variant="outline"
          className="h-11 w-full text-sm font-medium transition-all"
          disabled={resending || cooldown > 0}
          onClick={handleResend}
        >
          {resending ? (
            <>
              <RefreshCw className="mr-2 size-4 animate-spin" />
              Sending verification email...
            </>
          ) : cooldown > 0 ? (
            <>
              <RotateCcw className="mr-2 size-4 opacity-50" />
              Resend email in {cooldown}s
            </>
          ) : (
            <>
              <RefreshCw className="mr-2 size-4" />
              Resend verification email
            </>
          )}
        </Button>

        <p className="text-center text-xs text-muted-foreground">
          Can&apos;t find it? Check your spam folder or wait up to 1 minute.
        </p>
      </div>

      {/* Footer Navigation */}
      <div className="flex items-center justify-between border-t pt-4 text-xs text-muted-foreground">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="underline-offset-4 transition-colors hover:text-foreground hover:underline"
          >
            &larr; Use another email
          </button>
        ) : (
          <Link
            href="/sign-up"
            className="underline-offset-4 transition-colors hover:text-foreground hover:underline"
          >
            &larr; Back to sign up
          </Link>
        )}
        <Link
          href="/sign-in"
          className="inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline"
        >
          <span>Sign in</span>
          <ChevronRight className="size-3" />
        </Link>
      </div>
    </div>
  );
}

export function VerificationSuccessCard({ redirectTo = "/dashboard" }: { redirectTo?: string }) {
  return (
    <div className="space-y-6 text-center">
      <div className="flex flex-col items-center space-y-3">
        <CheckCircle2 className="size-9 text-success" aria-hidden />
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">Email verified!</h2>
          <p className="max-w-xs text-sm text-muted-foreground">
            Your email address has been verified successfully. Your {APP_NAME} account is now active.
          </p>
        </div>
      </div>

      <div className="pt-2">
        <Button asChild size="lg" className="w-full">
          <Link href={redirectTo}>
            {redirectTo === "/dashboard" ? "Go to dashboard" : "Continue"}
            <ChevronRight className="ml-2 size-4" />
          </Link>
        </Button>
      </div>
    </div>
  );
}
