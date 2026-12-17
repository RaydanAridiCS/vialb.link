import { Check, Minus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ProfileStepsList } from "@/features/bio/components/profile-steps-list";
import { Guide } from "@/features/guides/components/guide";
import { PageSection, TwoSides } from "@/features/marketing/components/page-parts";
import { visitor } from "@/features/marketing/visitor";
import { BioPhone } from "@/features/showcase/phone";
import { YOUR_PAGE, SAMPLE_PAGES } from "@/features/showcase/sample-pages";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata: Metadata = pageMetadata("/guides/move-from-linktree");

const STEPS = [
  {
    title: "Pick your name and a look",
    body: "Create a free account, choose the name after the @ and start from one of twelve looks. Nobody sees the page yet.",
  },
  {
    title: "Import your links",
    body: "In the editor choose Import from Linktree and type your name there. You get a list of everything it found. Keep what you want and leave the rest.",
  },
  {
    title: "Tidy up while you are here",
    body: "Put the most important link on top and delete what nobody needs any more. Add pictures where they help.",
  },
  {
    title: "Publish and change your profiles",
    body: "Paste the new address into Instagram, TikTok and wherever else the old one is. Do not forget your email signature.",
  },
  {
    title: "Leave the old page up for a while",
    body: "Old posts and other people's pages still link to it. Remove everything there except one link to your new page, and look again in a month.",
  },
];

const COMES = [
  "Your links and their titles",
  "Titles of groups, as headings",
  "Videos and music, as players",
  "Your name, your text and your social profiles",
];
const STAYS = [
  "Pictures, colours and the design",
  "Schedules, locks and sign-up forms",
  "Past clicks and your list of subscribers",
];

const QUESTIONS = [
  {
    question: "Does the import change anything at Linktree?",
    answer:
      "No. It reads your public page once, the way any visitor would. Your Linktree stays as it is until you change it there.",
  },
  {
    question: "It says that nothing was found. What now?",
    answer:
      "Linktree changes its pages from time to time, and then reading them stops working. Choose to paste a list instead: one link per line, with a title in front if you like.",
  },
  {
    question: "My name is taken here. What can I do?",
    answer:
      "Names go to whoever comes first. Your town or what you do, added at the end, usually works and tells people more.",
  },
  {
    question: "Can I sell things on the new page?",
    answer:
      "There is no checkout. If you sell on your Linktree itself, stay there, or link to your shop from the new page.",
  },
];

function List({ items, own = false }: { items: readonly string[]; own?: boolean }) {
  const Icon = own ? Check : Minus;
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item} className="flex gap-3">
          <Icon
            className={`mt-1.5 size-4.5 shrink-0 ${own ? "text-leaf" : "text-muted-foreground"}`}
            aria-hidden
          />
          {item}
        </li>
      ))}
    </ul>
  );
}

export default async function LinktreeGuide() {
  const { signedIn, siteUrl } = await visitor();
  const petal = SAMPLE_PAGES.find((page) => page.handle === "yourshop") ?? YOUR_PAGE;
  return (
    <Guide
      path="/guides/move-from-linktree"
      title="Move your page from Linktree"
      lead="Your links come over by themselves. What is left is picking a look and changing the address in your profiles."
      steps={STEPS}
      picture={<BioPhone page={petal} width={264} />}
      questions={QUESTIONS}
      closing={{
        title: "Bring your links over",
        body: "Your Linktree stays untouched, so there is nothing to lose by trying.",
        action: { href: "/dashboard/bio", label: "Open my bio page" },
      }}
      siteUrl={siteUrl}
      signedIn={signedIn}
    >
      <PageSection id="what" title="What comes along, and what does not">
        <TwoSides
          ours={{ title: "Comes along", children: <List items={COMES} own /> }}
          other={{ title: "Stays behind", children: <List items={STAYS} /> }}
        />
        <p className="mt-6 text-muted-foreground">
          Still deciding? Read{" "}
          <Link
            href="/compare/linktree"
            className="text-foreground underline underline-offset-4 hover:decoration-2"
          >
            how the two compare
          </Link>
          , with what Linktree does better.
        </p>
      </PageSection>
      <PageSection
        id="profiles"
        title="Where to change the address"
        intro="Every app hides it somewhere else, and renames the button now and then."
      >
        <ProfileStepsList roomy className="overflow-hidden rounded-xl border bg-card" />
      </PageSection>
    </Guide>
  );
}
