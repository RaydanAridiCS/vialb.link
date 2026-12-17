import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ComparisonSources, ComparisonTable } from "@/features/compare/components/comparison-table";
import { OTHERS, VIALB } from "@/features/compare/data";
import { COMPARISON_PAGES } from "@/features/compare/pages";
import { Closing, Facts, PageHero, PageSection, WIDTH } from "@/features/marketing/components/page-parts";
import { visitor } from "@/features/marketing/visitor";
import { GITHUB_URL } from "@/lib/constants";
import { pageMetadata } from "@/lib/page-metadata";
import { cn } from "@/lib/utils";

export const metadata: Metadata = pageMetadata("/compare");

const RULES = [
  {
    title: "Only their own pages",
    body: "Every fact comes from the tool's own site. Under each table is the page and the day it was read.",
  },
  {
    title: "Not stated means not stated",
    body: "When a page leaves something out, the table says so. It does not mean the tool cannot do it.",
  },
  {
    title: "Free against free",
    body: "Vialb has no paid plan, so it is compared with what the others give away. Where a paid plan has it, the plan is named.",
  },
  {
    title: "We wrote this",
    body: (
      <>
        And we are one of the seven. Check what matters to you, and{" "}
        <a
          href={`${GITHUB_URL}/issues`}
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-4 hover:text-foreground"
        >
          tell us
        </a>{" "}
        when something is wrong or out of date.
      </>
    ),
  },
];

export default async function ComparePage() {
  const { signedIn } = await visitor();
  return (
    <>
      <PageHero
        title="Which link tool fits you?"
        lead={`Six tools people know, next to ${VIALB.name}. With what each of them does better, because for some jobs you should pick them.`}
      />
      <section className={cn(WIDTH, "mt-10 sm:mt-14")} aria-label="Comparisons">
        <ul className="border-t">
          {OTHERS.map((tool) => (
            <li key={tool.id} className="border-b">
              <Link
                href={`/compare/${tool.id}`}
                className="group grid items-baseline gap-x-8 gap-y-2 rounded-md py-7 outline-none focus-visible:ring-4 focus-visible:ring-ring/25 sm:grid-cols-[15rem_1fr_auto]"
              >
                <span className="font-display text-3xl transition-colors group-hover:text-primary sm:text-4xl">
                  {tool.name}
                </span>
                <span className="max-w-2xl text-lg text-muted-foreground">
                  {COMPARISON_PAGES[tool.id].verdict}
                </span>
                <ArrowRight
                  className="hidden size-5 self-center text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary sm:block"
                  aria-hidden
                />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <PageSection
        id="table"
        title="All seven in one table"
        intro="The free plans next to each other. The name of a plan means that it costs money there."
      >
        <ComparisonTable tools={OTHERS} />
        <ComparisonSources tools={OTHERS} className="mt-4" />
      </PageSection>

      <PageSection id="rules" title="How this was compared">
        <Facts items={RULES} />
      </PageSection>
      <Closing
        title="Try it next to yours"
        body="Make a few links here and keep the old tool until you are sure."
        signedIn={signedIn}
      />
    </>
  );
}
