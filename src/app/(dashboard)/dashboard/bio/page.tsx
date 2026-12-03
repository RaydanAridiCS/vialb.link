import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/app-shell";
import { AnalyticsSkeleton } from "@/components/skeletons";
import { BioEditor } from "@/features/bio/components/bio-editor";
import { BIO_TABS } from "@/features/bio/components/form-values";
import { InsightsView } from "@/features/bio/components/insights-view";
import { normalizeHandle } from "@/lib/bio";
import { BIO_INSIGHTS_RANGES } from "@/lib/constants";
import { env } from "@/lib/env";
import { requireSession } from "@/server/auth/session";
import { getContainer } from "@/server/container";
import type { Actor } from "@/server/domain/types";

export const metadata: Metadata = { title: "Bio page" };

/** A starting point for the handle field: the name or email prefix, cleaned up. */
function suggestHandle(name: string, email: string): string {
  const source = name.includes(" ") ? name : (email.split("@")[0] ?? name);
  return normalizeHandle(source.replace(/[^A-Za-z0-9_]+/g, "_"))
    .replace(/^_+|_+$/g, "")
    .slice(0, 30);
}

export default async function BioPage({ searchParams }: PageProps<"/dashboard/bio">) {
  const { session, actor } = await requireSession();
  const [initial, { tab, range }] = await Promise.all([getContainer().bio.getEditor(actor), searchParams]);
  return (
    <>
      <PageHeader
        title="Bio page"
        description="One link for all your profiles, with everything you want to show. Every click on it is counted."
      />
      <BioEditor
        initial={initial}
        initialTab={BIO_TABS.find((key) => key === tab)}
        insights={
          tab === "insights" && initial.profile ? (
            <Suspense fallback={<AnalyticsSkeleton />}>
              <Insights actor={actor} range={range} isPublished={initial.profile.isPublished} />
            </Suspense>
          ) : undefined
        }
        siteUrl={env.SITE_URL}
        suggestion={{
          handle: suggestHandle(session.user.name, session.user.email),
          displayName: session.user.name,
        }}
      />
    </>
  );
}

async function Insights({
  actor,
  range: asked,
  isPublished,
}: {
  actor: Actor;
  range: string | string[] | undefined;
  isPublished: boolean;
}) {
  const range = BIO_INSIGHTS_RANGES.find((key) => key === asked) ?? "30d";
  const insights = await getContainer().bioInsights.get(actor, range);
  return insights ? <InsightsView insights={insights} range={range} isPublished={isPublished} /> : null;
}
