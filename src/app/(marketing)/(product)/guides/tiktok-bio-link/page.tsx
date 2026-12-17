import type { Metadata } from "next";
import { Guide, OneOrMany } from "@/features/guides/components/guide";
import { Facts, PageSection } from "@/features/marketing/components/page-parts";
import { visitor } from "@/features/marketing/visitor";
import { BioPhone } from "@/features/showcase/phone";
import { YOUR_PAGE, SAMPLE_PAGES } from "@/features/showcase/sample-pages";
import { pageMetadata } from "@/lib/page-metadata";
import { PROFILE_STEPS } from "@/lib/profile-steps";

export const metadata: Metadata = pageMetadata("/guides/tiktok-bio-link");

const STEPS = [
  {
    title: "Check whether TikTok lets you",
    body: "A link people can tap needs 1,000 followers or a verified business account. Not there yet? Read on below.",
  },
  {
    title: "Open Edit profile",
    body: "In the TikTok app, go to your own profile and tap Edit profile.",
  },
  {
    title: "Tap Add next to Links",
    body: "Paste your address and save it.",
  },
  {
    title: "Try it yourself",
    body: "Open your profile from another account and tap the link. Links open inside TikTok, so check that your page looks right there.",
  },
];

const WITHOUT = [
  {
    title: "Write a short address in your bio",
    body: "It is plain text, so people have to type it. They manage a short name. They do not manage forty letters and a question mark.",
  },
  {
    title: "Show it in the video",
    body: "Put the address on the screen for the last few seconds, large and still, and say it out loud.",
  },
  {
    title: "Keep it the same everywhere",
    body: "One short address for every video. What is behind it can change each week without touching the old ones.",
  },
  {
    title: "Come back at 1,000",
    body: "The field for links appears in Edit profile. Put the same address there and nothing else has to change.",
  },
];

const QUESTIONS = [
  {
    question: "Can people tap an address I write in my bio text?",
    answer: "No. Only the Links field makes it tappable. In the text it has to be typed, so keep it short.",
  },
  {
    question: "Can I see how many people came from TikTok?",
    answer:
      "With a short link or a bio page made here, yes. Use a link of its own for TikTok, or add UTM tags, so it does not get mixed up with your other profiles.",
  },
  {
    question: "Should the link go to my shop or to a page with links?",
    answer:
      "To the shop, if selling is all you want. If every video is about something else, a page saves you from changing your profile every time.",
  },
];

export default async function TikTokGuide() {
  const { signedIn, siteUrl } = await visitor();
  const source = PROFILE_STEPS.find((app) => app.platform === "tiktok")?.source;
  const lina = SAMPLE_PAGES.find((page) => page.handle === "yourchannel") ?? YOUR_PAGE;
  return (
    <Guide
      path="/guides/tiktok-bio-link"
      title="Put a link in your TikTok bio"
      lead="TikTok does not give everybody a link to tap. Here is who gets one, where it is, and what to do until then."
      steps={STEPS}
      source={source ? { name: "TikTok's help page", url: source } : undefined}
      picture={<BioPhone page={lina} width={264} />}
      questions={QUESTIONS}
      closing={{
        title: "A name people can type",
        body: "Pick a short address now. It works in your bio today and in the link field later.",
        action: { href: "/dashboard/bio", label: "Open my bio page" },
      }}
      siteUrl={siteUrl}
      signedIn={signedIn}
    >
      <PageSection
        id="without"
        title="Not at 1,000 followers yet?"
        intro="You can still send people somewhere. It only has to be short enough to remember."
      >
        <Facts items={WITHOUT} />
      </PageSection>
      <OneOrMany />
    </Guide>
  );
}
