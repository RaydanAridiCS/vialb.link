import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/json-ld";
import { Button } from "@/components/ui/button";
import { Heatmap } from "@/features/analytics/components/heatmap";
import { deriveInsights } from "@/features/analytics/insights";
import { ComparisonSources, ComparisonTable } from "@/features/compare/components/comparison-table";
import { OTHERS } from "@/features/compare/data";
import { buildDemoAnalytics } from "@/features/demo/generate";
import { ClaimHandle } from "@/features/marketing/components/claim-handle";
import { FeatureTiles } from "@/features/marketing/components/feature-tiles";
import { HeroShorten, LiveLink, LivePreviewCard, LiveQrCard } from "@/features/marketing/components/hero";
import { LooksWall } from "@/features/marketing/components/looks-wall";
import { Closing, H2, QuestionsSection, WIDTH } from "@/features/marketing/components/page-parts";
import { Scene, StageDepth } from "@/features/marketing/components/scene";
import { Steps } from "@/features/marketing/components/steps";
import { topSources } from "@/features/marketing/top-sources";
import { visitor } from "@/features/marketing/visitor";
import { eased } from "@/features/showcase/motion";
import { BioPhone } from "@/features/showcase/phone";
import { ReportCard } from "@/features/showcase/report-card";
import { YOUR_PAGE } from "@/features/showcase/sample-pages";
import { ShortAddress } from "@/features/showcase/short-address";
import { Stage } from "@/features/showcase/stage";
import { formatNumber } from "@/lib/format";
import { pageMetadata } from "@/lib/page-metadata";
import { siteGraph } from "@/lib/structured-data";

export const metadata: Metadata = pageMetadata("/");

export default async function HomePage() {
  const { signedIn, allowSignups, anonymousLifetime, siteUrl, host, shortener } = await visitor();
  const launch = buildDemoAnalytics("launch", "30d");
  const podcast = buildDemoAnalytics("podcast", "30d");
  const menu = buildDemoAnalytics("menu", "30d");
  const menuInsights = deriveInsights(menu)
    .filter((insight) => insight.id !== "source")
    .slice(0, 2);

  return (
    <>
      <JsonLd data={siteGraph(siteUrl)} />

      <LiveLink>
        <section className={`${WIDTH} pt-10 sm:pt-16`}>
          <h1 className="mx-auto max-w-4xl text-center font-display text-[2.7rem] leading-[0.98] text-balance sm:text-[4.25rem] lg:text-[5rem]">
            Short links, QR codes and a bio page. <span className="text-primary">All of it free.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-center text-lg text-balance text-muted-foreground sm:mt-6">
            Make one link, see who opened it and from where, and change where it goes whenever you like. Open
            source, and no visitor&apos;s IP address is ever stored.
          </p>
          <div className="mt-8 sm:mt-9">
            <HeroShorten {...shortener} />
          </div>
          <StageDepth>
            <Stage
              className="mt-2 sm:h-[33rem] lg:h-[35rem]"
              phone={
                <div className="[zoom:0.8] sm:[zoom:1]">
                  <BioPhone page={YOUR_PAGE} width={268} />
                </div>
              }
              qr={<LiveQrCard siteUrl={siteUrl} />}
              preview={<LivePreviewCard host={host} />}
              report={
                <ReportCard
                  className="shadow-object"
                  title={<ShortAddress host={host} code="spring" className="text-base" />}
                  period="30 days"
                  total={launch.summary.totalClicks}
                  values={launch.timeseries.map((point) => point.clicks)}
                  sources={topSources(launch, 4)}
                />
              }
            />
          </StageDepth>
          <p className="mt-3 text-center text-sm text-muted-foreground">
            {anonymousLifetime && !signedIn
              ? `No account needed to shorten a link; it then works for ${anonymousLifetime}. The page, code and report are examples.`
              : "An example page, code and report."}
          </p>
        </section>
      </LiveLink>

      <section className={`${WIDTH} pt-24 render-later sm:pt-32`} aria-labelledby="steps-title">
        <h2 id="steps-title" className={`${H2} mb-10 max-w-2xl sm:mb-12`}>
          From long address to a clear answer
        </h2>
        <Steps host={host} siteUrl={siteUrl} />
      </section>

      <section id="bio" className="overflow-hidden pt-24 render-later sm:pt-32" aria-labelledby="bio-title">
        <div className={`${WIDTH} grid gap-8 pb-12 lg:grid-cols-2 lg:items-end lg:gap-20`}>
          <div>
            <h2 id="bio-title" className={H2}>
              One address for your profiles, in your own look
            </h2>
            <p className="mt-4 max-w-lg text-lg text-muted-foreground">
              Put it in your Instagram, TikTok or YouTube bio. Links with pictures, videos, music, questions
              and an email sign-up. Coming from Linktree? Import your links in one go.
            </p>
          </div>
          {signedIn || allowSignups ? (
            <ClaimHandle host={host} signedIn={signedIn} />
          ) : (
            <p className="text-sm text-muted-foreground">Sign-ups are closed on this site right now.</p>
          )}
        </div>
        <LooksWall host={host} />
        <p className="mt-2 px-4 text-center text-sm text-muted-foreground">
          Example pages. Yours has your own name, pictures and links.
        </p>
      </section>

      <section className={`${WIDTH} pt-24 render-later sm:pt-32`} aria-labelledby="report-title">
        <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[1fr_1.15fr] lg:items-center">
          <div>
            <h2 id="report-title" className={H2}>
              See which post, city and hour brought people in
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">
              Every link has its own report: sites, countries, devices, campaigns and hours, next to the
              period before. Known bots are counted apart, so the number is people.
            </p>
            <Button variant="outline" size="lg" className="mt-7" asChild>
              <Link href="/demo">
                Open a full report <ArrowRight className="size-4" aria-hidden />
              </Link>
            </Button>
          </div>
          <Scene>
            <ReportCard
              className="border p-6 shadow-lifted sm:p-8"
              title={<ShortAddress host={host} code="ep-41" className="text-lg" />}
              period="30 days"
              total={podcast.summary.totalClicks}
              changePct={podcast.changePct}
              values={podcast.timeseries.map((point) => point.clicks)}
              sources={topSources(podcast, 5)}
            />
          </Scene>
        </div>
        <div className="mt-6 grid gap-x-16 gap-y-10 rounded-xl border bg-card p-6 shadow-paper sm:p-8 lg:grid-cols-[1fr_1.9fr] lg:items-center [&>*]:min-w-0">
          <div>
            <h3 className="font-display text-2xl leading-tight sm:text-3xl">
              A code on each table, and a restaurant knows when to staff up
            </h3>
            <dl className="mt-6 space-y-5">
              {menuInsights.map((insight) => (
                <div key={insight.id}>
                  <dt className="text-sm text-muted-foreground">{insight.label}</dt>
                  <dd className="mt-0.5 font-display text-2xl">{insight.value}</dd>
                </div>
              ))}
            </dl>
            <Link
              href="/demo?scenario=menu"
              className="mt-6 inline-flex items-center gap-1.5 font-medium underline-offset-4 hover:underline"
            >
              See the menu&apos;s report <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
          <div>
            <p className="mb-4 text-sm text-muted-foreground">
              When people scanned the menu, {formatNumber(menu.summary.totalClicks)} scans in 30 days
            </p>
            <Scene className="relative overflow-hidden">
              <Heatmap cells={menu.heatmap} />
              {/* Slides off to the right, so the week fills up hour by hour. */}
              <div
                aria-hidden
                className="pointer-events-none absolute inset-y-0 right-0 left-11 origin-right bg-card"
                style={{ transform: `scaleX(calc(1 - ${eased(0, 0.95)}))` }}
              />
            </Scene>
          </div>
        </div>
        <p className="mt-3 text-center text-sm text-muted-foreground">Sample traffic, real reports.</p>
      </section>

      <section
        id="compare"
        className={`${WIDTH} pt-24 render-later sm:pt-32`}
        aria-labelledby="compare-title"
      >
        <h2 id="compare-title" className={`${H2} max-w-2xl`}>
          What you get without paying
        </h2>
        <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
          The free plans of the tools people ask about most, next to Vialb. Where they do more, it says so.
        </p>
        <Scene className="mt-10">
          <ComparisonTable tools={OTHERS.slice(0, 3)} />
        </Scene>
        <ComparisonSources tools={OTHERS.slice(0, 3)} className="mt-4" />
      </section>

      <section
        id="features"
        className={`${WIDTH} pt-24 render-later sm:pt-32`}
        aria-labelledby="features-title"
      >
        <h2 id="features-title" className={`${H2} mb-10 max-w-2xl sm:mb-12`}>
          What every link can do
        </h2>
        <FeatureTiles siteUrl={siteUrl} />
      </section>

      <QuestionsSection />

      <Closing
        title="Your next link can be a short one"
        body="Use it here, or run the whole thing on your own server."
        signedIn={signedIn}
      />
    </>
  );
}
