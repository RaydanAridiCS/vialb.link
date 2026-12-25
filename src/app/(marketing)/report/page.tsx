import type { Metadata } from "next";
import Link from "next/link";
import { ContactDetails } from "@/features/marketing/components/contact-details";
import { visitor } from "@/features/marketing/visitor";
import { ReportForm } from "@/features/moderation/components/report-form";
import { REPORT_ADDRESS_MAX } from "@/lib/abuse-reports";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata: Metadata = pageMetadata("/report");

export default async function ReportPage({ searchParams }: PageProps<"/report">) {
  const [{ about }, { host, signedIn, shortener }] = await Promise.all([searchParams, visitor()]);
  const siteKey = shortener.turnstileSiteKey;
  // A short code or a handle becomes the address people know; anything longer is left as it came.
  const name = typeof about === "string" ? about.slice(0, REPORT_ADDRESS_MAX).trim() : "";
  const address = /^@?[A-Za-z0-9_-]{1,50}$/.test(name) ? `${host}/${name}` : name;
  return (
    <div className="mx-auto max-w-2xl space-y-8 px-4 py-14 sm:px-6 sm:py-20">
      <header className="space-y-4">
        <h1 className="font-display text-4xl leading-tight sm:text-5xl">Report a link or page</h1>
        <p className="text-lg text-muted-foreground">
          Something here that is a scam, harmful or pretends to be someone else? Tell us, and an administrator
          will look at it.
        </p>
      </header>
      <ReportForm
        about={address}
        host={host}
        captcha={siteKey && !signedIn ? { siteKey, nonce: shortener.nonce } : null}
      />
      <p className="text-sm text-muted-foreground">
        We don&apos;t ask who you are, and your IP address is not stored with the report. The{" "}
        <Link href="/privacy#reports" className="underline underline-offset-4">
          privacy policy
        </Link>{" "}
        says what is. For anything else, contact <ContactDetails />.
      </p>
    </div>
  );
}
