import type { Metadata } from "next";
import { JsonLd } from "@/components/json-ld";
import { UtmTool } from "@/features/links/components/utm-tool";
import {
  Closing,
  Facts,
  MoreTools,
  PageHero,
  PageSection,
  QuestionsSection,
  WIDTH,
} from "@/features/marketing/components/page-parts";
import type { Question } from "@/features/marketing/components/questions";
import { visitor } from "@/features/marketing/visitor";
import { pageMetadata } from "@/lib/page-metadata";
import { toolApp } from "@/lib/structured-data";

export const metadata: Metadata = pageMetadata("/utm-builder");

/** https://support.google.com/analytics/answer/10917952, read on 17 December 2026. */
const FIELDS = [
  ["Source", "utm_source", "Where the link is placed", "instagram, newsletter, poster"],
  ["Medium", "utm_medium", "What kind of place that is", "social, email, qr_code"],
  ["Campaign", "utm_campaign", "What it is all for", "spring-sale"],
  ["Term", "utm_term", "The search word you paid for", "running-shoes"],
  ["Content", "utm_content", "Which of two similar links it was", "top-button, footer"],
] as const;

const HABITS = [
  {
    title: "Write everything in lower case",
    body: "Google Analytics treats Google and google as two sources. One spelling, everywhere, keeps them in one row.",
  },
  {
    title: "Always fill in the first three",
    body: "Source, medium and campaign belong together. Google asks for all three, and shows “(not set)” where one is missing.",
  },
  {
    title: "Keep a list",
    body: "Write down the words you use for source and medium. Six months from now nobody remembers whether it was “ig” or “instagram”.",
  },
  {
    title: "Not inside your own site",
    body: "Use them on links that bring people to you. On links between your own pages they replace the real origin of the visit.",
  },
] as const;

const QUESTIONS: Question[] = [
  {
    question: "Where do I see the result?",
    answer:
      "In Google Analytics, open Reports, then Acquisition and Traffic acquisition. The values are listed there as session source, medium and campaign.",
  },
  {
    question: "Do the tags change the page people see?",
    answer:
      "No. They are only words at the end of the address that the analytics on the page can read. Almost every website ignores them otherwise.",
  },
  {
    question: "The link has become very long. Does that matter?",
    answer:
      "Not to computers. People trust it less, and a QR code gets denser with every character. A short link hides the tags and still passes them on.",
  },
  {
    question: "Do I need this if I use short links?",
    answer:
      "Both help with different things. A short link's report tells you about the click. The tags let your own website follow what happened after it, such as a sale.",
  },
  {
    question: "Is what I type saved?",
    answer: "No. The link is put together in your browser.",
  },
];

export default async function UtmBuilderPage() {
  const { signedIn, siteUrl } = await visitor();
  return (
    <>
      <JsonLd data={toolApp(siteUrl, "/utm-builder")} />
      <PageHero
        title="Know which post brought the visit"
        lead="A free UTM builder for links you share. Say where the link goes and where you will put it, and your analytics can tell the visits apart."
      />
      <div className={`${WIDTH} mt-8 sm:mt-10`}>
        <UtmTool signedIn={signedIn} />
      </div>

      <PageSection id="fields" title="What goes in which field">
        <div
          className="overflow-x-auto rounded-xl border bg-card outline-none focus-visible:ring-4 focus-visible:ring-ring/25"
          role="region"
          aria-label="The five fields"
          tabIndex={0}
        >
          <table className="w-full min-w-[38rem] border-collapse text-left">
            <thead>
              <tr className="text-sm text-muted-foreground">
                <th scope="col" className="p-4 font-normal sm:px-6">
                  Field
                </th>
                <th scope="col" className="p-4 font-normal sm:px-6">
                  Answers the question
                </th>
                <th scope="col" className="p-4 font-normal sm:px-6">
                  For example
                </th>
              </tr>
            </thead>
            <tbody>
              {FIELDS.map(([label, name, what, example]) => (
                <tr key={name} className="border-t align-top">
                  <th scope="row" className="p-4 font-medium sm:px-6">
                    {label}
                    <span className="block font-mono text-xs font-normal text-muted-foreground">{name}</span>
                  </th>
                  <td className="p-4 sm:px-6">{what}</td>
                  <td className="p-4 font-mono text-sm text-foreground/85 sm:px-6">{example}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PageSection>

      <PageSection id="habits" title="Four habits that keep the report readable">
        <Facts items={HABITS} />
        <p className="mt-4 text-sm text-muted-foreground">
          Based on{" "}
          <a
            className="underline underline-offset-4 hover:text-foreground"
            href="https://support.google.com/analytics/answer/10917952"
            target="_blank"
            rel="noreferrer"
          >
            Google&apos;s own help page
          </a>
          , read on 17 December 2026, and on our own use.
        </p>
      </PageSection>

      <QuestionsSection items={QUESTIONS} />
      <MoreTools except="/utm-builder" />
      <Closing
        title="Tag it, then make it short"
        body="The builder is also inside every link you make with an account."
        signedIn={signedIn}
        action={{ href: "/dashboard/links/new", label: "Make a link" }}
      />
    </>
  );
}
