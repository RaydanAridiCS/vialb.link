import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/json-ld";
import { Button } from "@/components/ui/button";
import { ProfileStepsList } from "@/features/bio/components/profile-steps-list";
import { ComparisonSources, ComparisonTable } from "@/features/compare/components/comparison-table";
import { otherTool } from "@/features/compare/data";
import { ClaimHandle } from "@/features/marketing/components/claim-handle";
import { LooksWall } from "@/features/marketing/components/looks-wall";
import {
  Closing,
  Facts,
  MoreTools,
  PageHero,
  PageSection,
  QuestionsSection,
} from "@/features/marketing/components/page-parts";
import type { Question } from "@/features/marketing/components/questions";
import { visitor } from "@/features/marketing/visitor";
import { pageMetadata } from "@/lib/page-metadata";
import { toolApp } from "@/lib/structured-data";

export const metadata: Metadata = pageMetadata("/link-in-bio");

const CONTENT = [
  {
    title: "Links with pictures",
    body: "A small picture beside the label or a large one above it. Make one stand out, or put a password or a warning in front.",
  },
  {
    title: "Videos and music",
    body: "YouTube, Vimeo, Spotify, SoundCloud and Apple Music play on the page. Nothing is loaded from them before a visitor presses play.",
  },
  {
    title: "Email sign-up",
    body: "Collect addresses from people who want to hear from you, and download the list whenever you like.",
  },
  {
    title: "Questions, text and headings",
    body: "Opening hours, prices, shipping: answer the things people keep sending you messages about.",
  },
  {
    title: "Contact card",
    body: "One button saves your name, phone and email to the visitor's address book.",
  },
  {
    title: "Things with a date",
    body: "Show a block only from and until a moment you pick. The concert link goes away by itself when the concert is over.",
  },
] as const;

const QUESTIONS: Question[] = [
  {
    question: "What is a link in bio page?",
    answer:
      "Most profiles have room for one or a few links. A link in bio page is one small page that holds all the others, so you never have to choose between your shop, your video and your booking form.",
  },
  {
    question: "Is it free, and is your name on it?",
    answer:
      "It is free. There is a small line with our name at the bottom, and one switch that removes it. That costs nothing either.",
  },
  {
    question: "Can I see what people tap?",
    answer:
      "Yes. Every link on the page has its own number of clicks and its own report, and the page counts its visitors.",
  },
  {
    question: "Can I move over from Linktree?",
    answer:
      "Yes. In the editor choose Import from Linktree, look through the list and keep the links you want. Pictures and colours are not copied, you pick a look here instead.",
  },
  {
    question: "Can I use my own domain?",
    answer:
      "Not yet. The address is always this site's name with your own name after the @. If you run your own copy, it is your domain from the start.",
  },
  {
    question: "Can I sell things on it?",
    answer:
      "There is no checkout. You can link to your shop, your booking page or your payment link, and see how many people went there.",
  },
];

export default async function LinkInBioPage() {
  const { signedIn, allowSignups, siteUrl, host } = await visitor();
  const linktree = otherTool("linktree");
  return (
    <>
      <JsonLd data={toolApp(siteUrl, "/link-in-bio")} />
      <PageHero
        title="One link for everything you do"
        lead="A free link in bio page for Instagram, TikTok and everywhere else. Pick a look, add your links, done."
      >
        <div className="mx-auto max-w-xl">
          {signedIn || allowSignups ? (
            <ClaimHandle host={host} signedIn={signedIn} />
          ) : (
            <p className="text-center text-sm text-muted-foreground">
              Sign-ups are closed on this site right now.
            </p>
          )}
        </div>
      </PageHero>
      <div className="mt-6 overflow-hidden sm:mt-10">
        <LooksWall host={host} />
        <p className="mt-2 px-4 text-center text-sm text-muted-foreground">
          Example pages. Yours has your own name, pictures and links.
        </p>
      </div>

      <PageSection
        id="content"
        title="More than a list of buttons"
        intro="Twelve looks to start from, and your own colours, font and background after that."
      >
        <Facts items={CONTENT} />
      </PageSection>

      <PageSection
        id="profiles"
        title="Where the link goes in each app"
        intro="Every app hides it somewhere else, and renames the button now and then."
      >
        <ProfileStepsList roomy className="overflow-hidden rounded-xl border bg-card" />
      </PageSection>

      {linktree ? (
        <PageSection
          id="linktree"
          title="Next to Linktree"
          intro="Linktree's free plan against everything here. Linktree can also sell for you and schedule posts; we cannot."
        >
          <ComparisonTable tools={[linktree]} />
          <ComparisonSources tools={[linktree]} className="mt-4" />
          <Button variant="outline" className="mt-6" asChild>
            <Link href="/compare/linktree">
              The longer comparison <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Button>
        </PageSection>
      ) : null}

      <QuestionsSection items={QUESTIONS} />
      <MoreTools except="/link-in-bio" />
      <Closing
        title="Your name is probably still free"
        body="Pick it now and fill the page when you have five minutes."
        signedIn={signedIn}
        action={{ href: "/dashboard/bio", label: "Open my bio page" }}
      />
    </>
  );
}
