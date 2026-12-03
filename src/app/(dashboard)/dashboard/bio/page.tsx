import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { PageHeader } from "@/components/app-shell";
import { AnalyticsSkeleton, ListSkeleton } from "@/components/skeletons";
import { AudienceView } from "@/features/bio/components/audience-view";
import { BioEditor } from "@/features/bio/components/bio-editor";
import { BIO_TABS } from "@/features/bio/components/form-values";
import { InsightsView } from "@/features/bio/components/insights-view";
import { normalizeHandle } from "@/lib/bio";
import { BIO_INSIGHTS_RANGES, LIMITS } from "@/lib/constants";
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
  const [initial, params] = await Promise.all([getContainer().bio.getEditor(actor), searchParams]);
  const tab = BIO_TABS.find((key) => key === params.tab);
  const { profile, blocks } = initial;
  // The name someone picked on the front page before they had an account.
  const wanted = profile ? "" : normalizeHandle(first(params.handle) ?? "").slice(0, LIMITS.bioHandleMax);

  let content: ReactNode;
  if (profile && tab === "insights") {
    content = (
      <Suspense key={tab} fallback={<AnalyticsSkeleton />}>
        <Insights actor={actor} range={params.range} isPublished={profile.isPublished} />
      </Suspense>
    );
  } else if (profile && tab === "audience") {
    content = (
      <Suspense key={tab} fallback={<ListSkeleton />}>
        <Audience
          actor={actor}
          query={params.q}
          page={params.page}
          hasForm={blocks.some((block) => block.kind === "signup")}
        />
      </Suspense>
    );
  }

  return (
    <>
      <PageHeader
        title="Bio page"
        description="One link for all your profiles, with everything you want to show. Every click on it is counted."
      />
      <BioEditor
        initial={initial}
        initialTab={tab}
        panel={tab && content ? { tab, content } : undefined}
        siteUrl={env.SITE_URL}
        suggestion={{
          handle: wanted || suggestHandle(session.user.name, session.user.email),
          displayName: session.user.name,
        }}
        suggestionCheck={wanted ? await getContainer().bio.checkHandle(actor, wanted) : undefined}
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
  range: Param;
  isPublished: boolean;
}) {
  const range = BIO_INSIGHTS_RANGES.find((key) => key === asked) ?? "30d";
  const insights = await getContainer().bioInsights.get(actor, range);
  return insights ? <InsightsView insights={insights} range={range} isPublished={isPublished} /> : null;
}

type Param = string | string[] | undefined;
const first = (value: Param) => (Array.isArray(value) ? value[0] : value);

async function Audience({
  actor,
  query,
  page,
  hasForm,
}: {
  actor: Actor;
  query: Param;
  page: Param;
  hasForm: boolean;
}) {
  const audience = await getContainer().bioAudience.list(actor, {
    query: first(query),
    page: Number(first(page)) || 1,
  });
  return <AudienceView key={audience.query} audience={audience} hasForm={hasForm} />;
}
