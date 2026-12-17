import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/app-shell";
import { EmptyState } from "@/components/states";
import { ClicksChart } from "@/features/analytics/components/charts";
import { BioPanel } from "@/features/links/components/bio-panel";
import { FirstSteps, showFirstSteps } from "@/features/links/components/first-steps";
import { QuickShorten } from "@/features/links/components/quick-shorten";
import { env } from "@/lib/env";
import { formatNumber } from "@/lib/format";
import { can } from "@/lib/permissions";
import { requireSession } from "@/server/auth/session";
import { getContainer } from "@/server/container";

export const metadata: Metadata = { title: "Overview" };

function Figure({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-display text-2xl leading-none tabular-nums">{formatNumber(value)}</dd>
    </div>
  );
}

export default async function OverviewPage() {
  const { session, actor } = await requireSession();
  const { links, bio, clock } = getContainer();
  const writer = can(actor.workspace.role, "link:write");
  const [stats, editor] = await Promise.all([links.overview(actor), writer ? bio.getEditor(actor) : null]);
  const page = editor?.profile ?? null;
  const steps = { hasLinks: stats.totalLinks > 0, bio: page, hasClicks: stats.clicks30d > 0 };
  const first = showFirstSteps(steps, new Date(session.user.createdAt), clock.now()) ? steps : null;
  const daily = stats.daily.map((p) => ({ bucket: p.bucket.toISOString(), clicks: p.clicks }));
  const firstName = session.user.name.split(" ")[0] || "there";
  const topMax = Math.max(1, ...stats.topLinks.map((l) => l.clicks));

  return (
    <>
      <PageHeader title={`Hi, ${firstName}`} />

      {writer ? (
        <div className="mb-6 space-y-4">
          <QuickShorten signedIn anonymousAllowed turnstileSiteKey={null} />
          {first ? <FirstSteps state={first} /> : null}
        </div>
      ) : stats.totalLinks === 0 ? (
        <EmptyState
          className="mb-6"
          title="No links in this team yet"
          description="Your role is read-only. Links that an owner or editor adds show up here with their clicks."
        />
      ) : null}

      <div className={editor ? "grid gap-4 xl:grid-cols-[minmax(0,1fr)_18.5rem] [&>*]:min-w-0" : undefined}>
        <section
          aria-labelledby="clicks-title"
          className="overflow-hidden rounded-xl border bg-card shadow-paper"
        >
          <div className="p-5 sm:p-7">
            <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
              <div>
                <h2 id="clicks-title" className="text-sm text-muted-foreground">
                  Clicks in the last 30 days
                </h2>
                <p className="mt-1.5 font-display text-6xl leading-none tabular-nums">
                  {formatNumber(stats.clicks30d)}
                </p>
              </div>
              <dl className="flex gap-10">
                <Figure label="Last 7 days" value={stats.clicks7d} />
                <Figure label="Links" value={stats.totalLinks} />
              </dl>
            </div>
            <ClicksChart data={daily} bucket="day" className="mt-7 h-52" />
            <p className="mt-2 text-xs text-muted-foreground">
              All your links, per day in UTC. Known bots are left out.
            </p>
          </div>
          <div className="border-t p-5 sm:p-7">
            <div className="mb-3 flex items-center justify-between gap-4">
              <h2 className="font-semibold">Most clicked</h2>
              <Link
                href="/dashboard/links"
                className="inline-flex items-center gap-1 text-sm font-medium underline-offset-4 hover:underline"
              >
                All links <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
            {stats.topLinks.length === 0 ? (
              <p className="text-sm text-muted-foreground">No clicks yet. Share a link to see it here.</p>
            ) : (
              <ol className="-mx-2">
                {stats.topLinks.map((link) => (
                  <li key={link.id}>
                    <Link
                      href={`/dashboard/links/${link.id}`}
                      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 rounded-lg px-2 py-2.5 transition-colors outline-none hover:bg-muted/70 focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_3.5rem]"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{link.title ?? `/${link.code}`}</span>
                        {link.title ? (
                          <span className="block truncate text-sm text-muted-foreground">/{link.code}</span>
                        ) : null}
                      </span>
                      <span aria-hidden className="h-2 overflow-hidden rounded-sm bg-muted max-sm:hidden">
                        <span
                          className="block h-full rounded-sm bg-chart-1"
                          style={{ width: `${Math.max((link.clicks / topMax) * 100, 2)}%` }}
                        />
                      </span>
                      <span className="text-right font-medium tabular-nums">{formatNumber(link.clicks)}</span>
                    </Link>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </section>
        {editor ? <BioPanel editor={editor} name={session.user.name} siteUrl={env.SITE_URL} /> : null}
      </div>
    </>
  );
}
