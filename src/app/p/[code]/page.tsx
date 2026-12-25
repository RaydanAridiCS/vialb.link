import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CenteredPage } from "@/components/centered-page";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { UnlockForm } from "@/features/links/components/unlock-form";
import { reportPath } from "@/lib/abuse-reports";
import { getContainer } from "@/server/container";

export const metadata: Metadata = { title: "Password required", robots: { index: false, follow: false } };

export default async function PasswordPage({ params, searchParams }: PageProps<"/p/[code]">) {
  const [{ code }, query] = await Promise.all([params, searchParams]);
  const state = await getContainer().redirect.describeProtected(code);
  if (state === "missing") notFound();
  if (state === "unprotected") redirect(`/${encodeURIComponent(code)}`);

  const forwarded = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    for (const v of Array.isArray(value) ? value : [value])
      if (typeof v === "string") forwarded.append(key, v);
  }

  return (
    <CenteredPage>
      <Card className="gap-5 py-8">
        <CardHeader>
          <CardTitle>
            <h1 className="font-display text-xl">This link is password protected</h1>
          </CardTitle>
          <CardDescription>
            Enter the password you were given to continue to{" "}
            <span className="font-mono text-foreground">/{code}</span>.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <UnlockForm code={code} query={forwarded.toString()} />
        </CardContent>
      </Card>
      <p className="mt-5 text-center text-sm">
        <Link
          href={reportPath(code)}
          prefetch={false}
          rel="nofollow"
          className="text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          Report this link
        </Link>
      </p>
    </CenteredPage>
  );
}
