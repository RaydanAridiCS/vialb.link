import { ArrowRight, Check, Minus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/json-ld";
import { Button } from "@/components/ui/button";
import { buildDemoAnalytics } from "@/features/demo/generate";
import { HeroShorten, LiveLink, LivePreviewCard, LiveQrCard } from "@/features/marketing/components/hero";
import {
  Closing,
  Facts,
  H2,
  MoreTools,
  PageHero,
  PageSection,
  QuestionsSection,
  WIDTH,
} from "@/features/marketing/components/page-parts";
import type { Question } from "@/features/marketing/components/questions";
import { Scene } from "@/features/marketing/components/scene";
import { topSources } from "@/features/marketing/top-sources";
import { visitor } from "@/features/marketing/visitor";
import { ReportCard } from "@/features/showcase/report-card";
import { ShortAddress } from "@/features/showcase/short-address";
import { Slash } from "@/features/showcase/stage";
import { RATE_LIMITS } from "@/lib/constants";
import { pageMetadata } from "@/lib/page-metadata";
import { toolApp } from "@/lib/structured-data";
import { cn } from "@/lib/utils";

export const metadata: Metadata = pageMetadata("/url-shortener");

const FACTS = [
  {
    title: "A name people can read",
    body: "Pick the words after the slash yourself: letters, numbers, hyphens. Easier to say out loud, easier to trust, easier to type from a poster.",
  },
  {
    title: "The right picture when it is shared",
    body: "WhatsApp, X, LinkedIn and other apps show the title and picture of the page behind the link. You can replace both with your own.",
  },
  {
    title: "Change where it goes",
    body: "Moved the page, or found a typo? Point the same short link somewhere else. Posts, prints and QR codes keep working.",
  },
  {
    title: "Links with an end",
    body: "Add a password, a closing date or a maximum number of visits. After that, visitors see a clear page, not an error.",
  },
] as const;

const QUESTIONS: Question[] = [
  {
    question: "Is it really free?",
    answer:
      "Yes. There is no paid plan, no monthly limit on links and no advertising page between your link and its destination.",
  },
  {
    question: "Do short links stop working?",
    answer:
      "Not by themselves when you have an account. They end when you delete them, or on a date or number of visits that you set.",
  },
  {
    question: "Should I use short links on my own website?",
    answer:
      "No, link to the full address there. Short links are for places where people see, type or scan the address: posts, messages, slides, packaging and print.",
  },
  {
    question: "Can people see where a link leads before they open it?",
    answer:
      "Yes, if you want that. Each link can show a page with the destination first, with your own words on it.",
  },
  {
    question: "I already have links in another shortener. Can I bring them?",
    answer:
      "Yes. Export them as a CSV file and import it here, up to 1,000 rows at a time. Names that are still free here are kept. The old short addresses stay with the old service, so leave those running.",
  },
];

export default async function UrlShortenerPage() {
  const { signedIn, anonymousLifetime, siteUrl, host, shortener } = await visitor();
  const podcast = buildDemoAnalytics("podcast", "30d");
  return (
    <>
      <JsonLd data={toolApp(siteUrl, "/url-shortener")} />
      <LiveLink>
        <PageHero
          title="Make a long link short"
          lead="Paste it, press the button, share the result. The free URL shortener that shows you who clicked and never puts an ad in between."
        >
          <HeroShorten {...shortener} />
        </PageHero>
        <section className={cn(WIDTH, "mt-4")} aria-label="What your link looks like">
          <div className="relative isolate grid items-center justify-items-center gap-10 overflow-hidden rounded-2xl bg-stage px-5 py-12 text-stage-foreground md:grid-cols-[1fr_auto] md:gap-14 md:px-14 lg:grid-cols-[1fr_auto_auto]">
            <Slash className="left-[46%] w-[24%]" />
            <div className="max-w-sm md:justify-self-start">
              <h2 className="font-display text-3xl leading-tight sm:text-4xl">
                Type above and watch it change
              </h2>
              <p className="mt-4 text-stage-foreground/85">
                This is how your link can look in a chat and on paper. Nothing is saved until you press the
                button.
              </p>
            </div>
            <div className="w-64 text-foreground">
              <LivePreviewCard host={host} />
            </div>
            <div className="hidden rotate-3 lg:block">
              <LiveQrCard siteUrl={siteUrl} />
            </div>
          </div>
        </section>
      </LiveLink>

      <PageSection
        id="facts"
        title="Short is the easy part"
        intro="What matters is what the link can still do after you have shared it."
      >
        <Facts items={FACTS} />
      </PageSection>

      <section className={cn(WIDTH, "pt-20 sm:pt-28")} aria-labelledby="report-title">
        <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[1fr_1.15fr] lg:items-center">
          <div>
            <h2 id="report-title" className={H2}>
              And then, who opened it?
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">
              Each link has its own report with sites, countries, devices and hours. Bots are counted apart.
              Visitors&apos; IP addresses are never stored.
            </p>
            <Button variant="outline" size="lg" className="mt-7" asChild>
              <Link href="/demo">
                Look around a full report <ArrowRight className="size-4" aria-hidden />
              </Link>
            </Button>
          </div>
          <div>
            <Scene>
              <ReportCard
                className="border p-6 shadow-lifted sm:p-8"
                title={<ShortAddress host={host} code="ep-41" className="text-lg" />}
                period="30 days"
                total={podcast.summary.totalClicks}
                changePct={podcast.changePct}
                values={podcast.timeseries.map((point) => point.clicks)}
                sources={topSources(podcast, 4)}
              />
            </Scene>
            <p className="mt-3 text-center text-sm text-muted-foreground">Sample traffic.</p>
          </div>
        </div>
      </section>

      {anonymousLifetime ? (
        <PageSection
          id="account"
          title="With or without an account"
          intro="Try it first. Links you make now are added to your account when you sign up in the same browser."
        >
          <AccountTable lifetime={anonymousLifetime} />
        </PageSection>
      ) : null}

      <QuestionsSection items={QUESTIONS} />
      <MoreTools except="/url-shortener" />
      <Closing
        title="Give your links a name"
        body="An account takes a minute and keeps every link in one place."
        signedIn={signedIn}
      />
    </>
  );
}

function AccountTable({ lifetime }: { lifetime: string }) {
  const rows: [string, string | boolean, string | boolean][] = [
    [
      "New links",
      `${RATE_LIMITS.createLinkAnon.limit} an hour`,
      `${RATE_LIMITS.createLinkUser.limit} an hour`,
    ],
    ["How long they work", lifetime, "Until you delete them"],
    ["QR code", true, "Also with your logo"],
    ["Your own name", false, true],
    ["Change where it goes", false, true],
    ["Click report", false, true],
    ["Password and end date", false, true],
  ];
  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <table className="w-full table-fixed border-collapse text-left text-sm sm:text-base">
        <thead>
          <tr className="align-bottom">
            <td className="p-4 sm:p-5" />
            <th scope="col" className="p-4 font-medium sm:p-5">
              No account
            </th>
            <th scope="col" className="bg-stage p-4 font-medium text-stage-foreground sm:p-5">
              Free account
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, without, withAccount]) => (
            <tr key={label} className="border-t align-top">
              <th scope="row" className="px-4 py-3.5 font-medium sm:px-5">
                {label}
              </th>
              <td className="px-4 py-3.5 text-foreground/85 sm:px-5">
                <Has value={without} />
              </td>
              <td className="border-t border-stage-foreground/15 bg-stage px-4 py-3.5 text-stage-foreground sm:px-5">
                <Has value={withAccount} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Has({ value }: { value: string | boolean }) {
  if (typeof value === "string") return value;
  const Icon = value ? Check : Minus;
  return (
    <>
      <Icon className={cn("mt-0.5 size-5", !value && "opacity-50")} aria-hidden />
      <span className="sr-only">{value ? "Yes" : "No"}</span>
    </>
  );
}
