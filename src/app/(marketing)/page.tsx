import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { GithubIcon } from "@/components/icons";
import { JsonLd } from "@/components/json-ld";
import { Button } from "@/components/ui/button";
import { InsightCards } from "@/features/analytics/components/analytics-view";
import { Heatmap } from "@/features/analytics/components/heatmap";
import { deriveInsights } from "@/features/analytics/insights";
import { BioPageView } from "@/features/bio/components/bio-page-view";
import { buildDemoAnalytics } from "@/features/demo/generate";
import { QrPreview } from "@/features/links/components/qr-preview";
import { QuickShorten } from "@/features/links/components/quick-shorten";
import { AnalyticsPreview } from "@/features/marketing/components/analytics-preview";
import { ClaimHandle } from "@/features/marketing/components/claim-handle";
import { FeatureList } from "@/features/marketing/components/feature-list";
import { SAMPLE_BIO_PAGE } from "@/features/marketing/sample-bio";
import { APP_NAME, GITHUB_URL } from "@/lib/constants";
import { env } from "@/lib/env";
import { pageMetadata } from "@/lib/page-metadata";
import { siteGraph } from "@/lib/structured-data";
import { getSession } from "@/server/auth/session";
import { getContainer } from "@/server/container";

export const metadata: Metadata = pageMetadata("/");

const USE_CASES = [
  {
    title: "Creators",
    body: "One address for your Instagram, TikTok or YouTube profile, with a page of buttons behind it and a click count on every one.",
    href: "/demo?scenario=podcast",
    link: "See a podcast's report",
  },
  {
    title: "Restaurants and events",
    body: "Print a QR code once. Change where it goes whenever the menu or the programme changes, without reprinting anything.",
    href: "/demo?scenario=menu",
    link: "See a menu's report",
  },
  {
    title: "Teams running campaigns",
    body: "Shared workspaces with roles, folders and tags, UTM tagging, A/B splits, and a weekly report by email.",
    href: "/demo?scenario=launch",
    link: "See a launch's report",
  },
] as const;

const BIO_POINTS = [
  {
    title: "Everything on one page",
    body: "Links with pictures, headings, text, videos and music, questions and answers, a contact card and an email sign-up form.",
  },
  {
    title: "Your look",
    body: "Your own colours, background, fonts and button shapes. Colours nobody could read are refused.",
  },
  {
    title: "Control over each link",
    body: "Show it only between two dates, put a password or a warning in front, or send everyone to one link for a while.",
  },
  {
    title: "Not here",
    body: "There is no shop, no tips and no payments. Pictures and colours are not copied from Linktree.",
  },
] as const;

export default async function HomePage() {
  const [session, settings, nonce] = await Promise.all([
    getSession().catch(() => null),
    getContainer()
      .settings.get()
      .catch(() => ({
        allowAnonymousLinks: env.ALLOW_ANONYMOUS_LINKS,
        allowSignups: env.ALLOW_SIGNUPS,
        anonLinkTtlHours: env.ANON_LINK_TTL_HOURS,
        blockedDomains: [],
      })),
    headers()
      .then((h) => h.get("x-nonce") ?? undefined)
      .catch(() => undefined),
  ]);
  const { abuse } = getContainer();
  const host = new URL(env.SITE_URL).host;
  const launch = buildDemoAnalytics("launch", "30d");
  const menu = buildDemoAnalytics("menu", "30d");

  return (
    <>
      <JsonLd data={siteGraph(env.SITE_URL)} />
      {/* Hero */}
      <section className="mx-auto grid max-w-6xl gap-12 px-4 pt-12 pb-20 sm:px-6 sm:pt-20 lg:grid-cols-[minmax(0,1fr)_19rem] lg:gap-20 [&>*]:min-w-0">
        <div>
          <h1 className="max-w-2xl font-display text-[2.6rem] leading-[1.02] text-balance sm:text-6xl">
            Short links, QR codes and a bio page you own.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-muted-foreground">
            {APP_NAME} is a free, open-source link shortener that tells you who clicked, from where and when,
            without storing anyone&apos;s IP address.
          </p>
          <div className="mt-9">
            <QuickShorten
              signedIn={!!session}
              anonymousAllowed={settings.allowAnonymousLinks}
              turnstileSiteKey={abuse.captchaSiteKey}
              nonce={nonce}
            />
          </div>
          <Link
            href="/demo"
            className="inline-flex items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline"
          >
            Explore a full report, no account needed <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        <figure className="mx-auto w-full max-w-[19rem]">
          <div className="h-[30rem] overflow-hidden rounded-[1.75rem] border-4 border-foreground/80">
            <BioPageView page={SAMPLE_BIO_PAGE} preview />
          </div>
          <figcaption className="mt-3 text-center font-mono text-xs text-muted-foreground">
            {host}/@{SAMPLE_BIO_PAGE.handle}, an example page
          </figcaption>
        </figure>
      </section>

      {/* Bio page */}
      <section id="bio" className="border-t" aria-labelledby="bio-title">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-6 sm:py-24 lg:grid-cols-2 lg:gap-20 [&>*]:min-w-0">
          <div>
            <h2 id="bio-title" className="font-display text-3xl leading-[1.08] sm:text-4xl">
              Moving from Linktree?
            </h2>
            <p className="mt-4 mb-8 text-lg text-muted-foreground">
              Create your page, press Import from Linktree, choose what to keep, and change the address in
              your profiles. You can also paste a list from anywhere else.
            </p>
            {session || settings.allowSignups ? (
              <ClaimHandle host={host} signedIn={!!session} />
            ) : (
              <p className="text-sm text-muted-foreground">Sign-ups are closed on this instance right now.</p>
            )}
          </div>
          <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
            {BIO_POINTS.map((point) => (
              <div key={point.title} className="border-t border-foreground pt-4">
                <dt className="font-medium">{point.title}</dt>
                <dd className="mt-1.5 text-sm text-muted-foreground">{point.body}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Analytics */}
      <section className="border-y bg-card" aria-labelledby="report-title">
        <div className="mx-auto max-w-6xl space-y-10 px-4 py-20 sm:px-6 sm:py-24">
          <div className="grid gap-4 lg:grid-cols-2 lg:gap-20">
            <h2 id="report-title" className="font-display text-3xl leading-[1.08] sm:text-4xl">
              See which post, city and hour brought people in
            </h2>
            <p className="text-lg text-muted-foreground">
              Sources, countries, devices, campaigns and the hours people click, next to the period before.
              This is the real report, filled with sample traffic.
            </p>
          </div>
          <Link
            href="/demo"
            aria-label="Open the live demo"
            className="block rounded-lg outline-none focus-visible:ring-4 focus-visible:ring-ring/25"
          >
            <AnalyticsPreview data={launch} />
          </Link>
        </div>
      </section>

      {/* A worked example */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24" aria-labelledby="spotlight-title">
        <div className="grid items-start gap-12 lg:grid-cols-[1fr_1.35fr] lg:gap-20 [&>*]:min-w-0">
          <div className="space-y-6">
            <h2 id="spotlight-title" className="font-display text-3xl leading-[1.08] sm:text-4xl">
              A restaurant learns when to staff up
            </h2>
            <p className="text-lg text-muted-foreground">
              One QR code on each table. A month later the owner knows which evenings fill up, which hour the
              rush starts, and that Mondays are dead.
            </p>
            <div className="flex items-center gap-5">
              <div className="shrink-0 border bg-white p-2">
                <QrPreview value={`https://${host}/menu`} fg="#1A1814" bg="#FFFFFF" size={104} />
              </div>
              <p className="text-sm text-muted-foreground">
                Download it as SVG or PNG, in your colours. Codes a phone could not read are refused before
                you print them.
              </p>
            </div>
            <Button variant="ink" size="lg" asChild>
              <Link href="/demo?scenario=menu">
                Explore this example <ArrowRight className="size-4" aria-hidden />
              </Link>
            </Button>
          </div>
          <div className="space-y-8">
            <div>
              <p className="mb-4 text-sm font-medium">When people scan the menu</p>
              <Heatmap cells={menu.heatmap} />
            </div>
            <InsightCards
              insights={deriveInsights(menu).slice(0, 2)}
              className="sm:grid-cols-2 xl:grid-cols-2"
            />
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="border-t" aria-labelledby="features-title">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
          <h2 id="features-title" className="max-w-xl font-display text-3xl leading-[1.08] sm:text-4xl">
            What you get, all of it free
          </h2>
          <FeatureList />
        </div>
      </section>

      {/* Who it's for */}
      <section id="use-cases" className="bg-ink text-ink-foreground" aria-labelledby="usecases-title">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
          <h2 id="usecases-title" className="font-display text-3xl leading-[1.08] sm:text-4xl">
            Who uses it
          </h2>
          <ul className="mt-12 grid gap-10 md:grid-cols-3 md:gap-12">
            {USE_CASES.map((item) => (
              <li key={item.title} className="flex flex-col border-t border-ink-foreground/25 pt-5">
                <h3 className="text-lg font-medium">{item.title}</h3>
                <p className="mt-2 flex-1 text-ink-foreground/70">{item.body}</p>
                <Link
                  href={item.href}
                  className="mt-5 w-fit text-sm font-medium underline underline-offset-4 hover:decoration-2"
                >
                  {item.link}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Closing */}
      <section aria-labelledby="closing-title">
        <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-20 sm:px-6 sm:py-24 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-xl space-y-4">
            <h2 id="closing-title" className="font-display text-3xl leading-[1.08] sm:text-4xl">
              Use it here, or run it on your own server
            </h2>
            <p className="text-lg text-muted-foreground">
              MIT licensed, one Docker Compose file, and your links and clicks can be exported at any time.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button size="lg" asChild>
              <Link href={session ? "/dashboard" : "/sign-up"}>
                {session ? "Open your dashboard" : "Create a free account"}
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <a href={GITHUB_URL} target="_blank" rel="noreferrer">
                <GithubIcon className="size-4" /> Source on GitHub
              </a>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
