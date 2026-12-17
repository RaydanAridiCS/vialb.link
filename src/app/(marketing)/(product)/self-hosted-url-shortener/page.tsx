import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import { GithubIcon } from "@/components/icons";
import { JsonLd } from "@/components/json-ld";
import { Button } from "@/components/ui/button";
import {
  Facts,
  MoreTools,
  Closing,
  PageHero,
  PageSection,
  QuestionsSection,
  WIDTH,
} from "@/features/marketing/components/page-parts";
import type { Question } from "@/features/marketing/components/questions";
import { visitor } from "@/features/marketing/visitor";
import { Slash } from "@/features/showcase/stage";
import { GITHUB_URL } from "@/lib/constants";
import { pageMetadata } from "@/lib/page-metadata";
import { toolApp } from "@/lib/structured-data";

export const metadata: Metadata = pageMetadata("/self-hosted-url-shortener");

const GUIDE = `${GITHUB_URL}/blob/main/docs/self-hosting.md`;
const LINK = "underline underline-offset-4 hover:text-foreground";

const INCLUDED = [
  {
    title: "Everything, without a licence key",
    body: "Short links, QR codes, bio pages, click reports, teams, A/B tests, conversion goals and the REST API. There is no paid edition with the good parts in it.",
  },
  {
    title: "One container and one database",
    body: "The app keeps nothing on its own disk. Everything is in PostgreSQL, uploaded pictures included, so one backup is the whole backup.",
  },
  {
    title: "Your rules for who may use it",
    body: "Close sign-ups, invite people to a workspace, block destinations, let visitors shorten without an account or not. The first account is the administrator.",
  },
  {
    title: "Visitors stay private",
    body: "IP addresses are never stored and no outside service is asked about them. Countries come from a database file on your server, if you add one.",
  },
  {
    title: "Updates are two commands",
    body: "Pull the new image and start it. The database is brought up to date by itself, also when several copies start at once.",
  },
  {
    title: "Stays calm when the database is away",
    body: "The app keeps running, says so on a clear page and recovers without a restart.",
  },
] as const;

const NEEDS = [
  ["A server", "Any machine with Docker, Intel/AMD or ARM. A small one is enough to start."],
  ["PostgreSQL 15 or newer", "Comes with the compose file. You can also point it at one you already run."],
  ["A domain", "The shorter, the better. Your links start with it."],
  ["HTTPS", "Through a proxy such as Caddy or nginx. Both are described in the guide."],
] as const;

const QUESTIONS: Question[] = [
  {
    question: "What does it cost?",
    answer:
      "Nothing for the software, which has the MIT licence: use it, change it, also for your business. You pay for your own server and domain.",
  },
  {
    question: "Is it the same program as on this site?",
    answer: "Yes, the same code and the same image. You choose what is switched on.",
  },
  {
    question: "Does it need Redis?",
    answer:
      "Only when you run more than one copy of the app, so that they share their rate limits. One copy does without.",
  },
  {
    question: "How do backups work?",
    answer:
      "The compose file has an optional helper that makes an encrypted copy of the database every day and keeps it on disk or in S3 or Cloudflare R2. The guide also shows how to restore one.",
  },
  {
    question: "Can I use Coolify or Dokploy?",
    answer: "Yes. Both can run the image directly; the guide lists the settings.",
  },
  {
    question: "Can I bring links from another tool?",
    answer:
      "Yes, as a CSV file or through the REST API. If the old tool ran on your own domain, the short addresses can stay exactly the same.",
  },
];

export default async function SelfHostedPage() {
  const { signedIn, siteUrl } = await visitor();
  return (
    <>
      <JsonLd data={toolApp(siteUrl, "/self-hosted-url-shortener")} />
      <PageHero
        title="Your own link shortener, on your own server"
        lead="Open source, MIT licence, one Docker image. Your domain, your data, and nobody who can change the price."
      >
        <div className="flex flex-wrap justify-center gap-3">
          <Button size="lg" asChild>
            <a href={GUIDE} target="_blank" rel="noreferrer">
              Read the guide <ArrowRight className="size-4" aria-hidden />
            </a>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <a href={GITHUB_URL} target="_blank" rel="noreferrer">
              <GithubIcon className="size-4" /> Source on GitHub
            </a>
          </Button>
        </div>
      </PageHero>

      <section className={`${WIDTH} mt-12`} aria-label="Getting started">
        <div className="relative isolate overflow-hidden rounded-2xl bg-stage px-4 py-10 text-stage-foreground sm:px-10 sm:py-14">
          <Slash className="left-[70%] w-[26%]" />
          <h2 className="font-display text-3xl sm:text-4xl">From nothing to running</h2>
          <ol className="mt-8 space-y-6">
            <Command step="Get the code" code={`git clone ${GITHUB_URL}.git\ncd vialb.link`} />
            <Command
              step="Set your address and a secret"
              code={"cp .env.example .env\nopenssl rand -base64 32"}
              note="Put your address in SITE_URL and the random text in BETTER_AUTH_SECRET."
            />
            <Command
              step="Start it"
              code="docker compose up -d"
              note="Open the address and sign up. The first account becomes the administrator."
            />
          </ol>
        </div>
      </section>

      <PageSection id="included" title="What you get">
        <Facts items={INCLUDED} />
      </PageSection>

      <PageSection id="needs" title="What you need">
        <dl className="divide-y rounded-xl border bg-card">
          {NEEDS.map(([what, why]) => (
            <div key={what} className="grid gap-1 p-5 sm:grid-cols-[16rem_1fr] sm:gap-6 sm:px-7">
              <dt className="font-medium">{what}</dt>
              <dd className="text-muted-foreground">{why}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-muted-foreground">
          Every setting is explained in{" "}
          <a
            className={LINK}
            href={`${GITHUB_URL}/blob/main/docs/configuration.md`}
            target="_blank"
            rel="noreferrer"
          >
            the configuration list
          </a>
          , and before you open it to the public there is{" "}
          <a className={LINK} href={`${GUIDE}#production-checklist`} target="_blank" rel="noreferrer">
            a checklist
          </a>
          .
        </p>
      </PageSection>

      <QuestionsSection items={QUESTIONS} />
      <MoreTools except="/self-hosted-url-shortener" />
      <Closing
        title="Look around before you install"
        body="This site runs the same program. Make an account and try everything first."
        signedIn={signedIn}
      />
    </>
  );
}

function Command({ step, code, note }: { step: string; code: string; note?: string }) {
  return (
    <li className="grid gap-3 lg:grid-cols-[18rem_1fr] lg:gap-8">
      <div>
        <h3 className="text-lg font-semibold">{step}</h3>
        {note ? <p className="mt-1 text-sm text-stage-foreground/80">{note}</p> : null}
      </div>
      <pre
        className="overflow-x-auto rounded-lg bg-ink p-4 font-mono text-sm leading-relaxed text-ink-foreground outline-none focus-visible:ring-4 focus-visible:ring-ring/40"
        tabIndex={0}
      >
        <code>{code}</code>
      </pre>
    </li>
  );
}
