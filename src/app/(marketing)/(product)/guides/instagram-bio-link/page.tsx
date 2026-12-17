import type { Metadata } from "next";
import { Guide, OneOrMany } from "@/features/guides/components/guide";
import { Facts, PageSection } from "@/features/marketing/components/page-parts";
import { visitor } from "@/features/marketing/visitor";
import { BioPhone } from "@/features/showcase/phone";
import { YOUR_PAGE } from "@/features/showcase/sample-pages";
import { pageMetadata } from "@/lib/page-metadata";
import { PROFILE_STEPS } from "@/lib/profile-steps";

export const metadata: Metadata = pageMetadata("/guides/instagram-bio-link");

const STEPS = [
  {
    title: "Open Edit profile",
    body: "In the Instagram app, go to your own profile and tap Edit profile.",
  },
  {
    title: "Tap Links, then Add external link",
    body: "Instagram takes up to five. Visitors see the first one and how many others there are, so put the important one on top.",
  },
  {
    title: "Paste the address and give it a title",
    body: "Say what people get: “Shop the new batch” works better than “My website”. Then tap Done.",
  },
  {
    title: "Look at it like a visitor",
    body: "Ask a friend to open your profile and tap the link. A typing mistake here is easy to miss and costs you every visitor.",
  },
];

const ON_THE_PAGE = [
  {
    title: "What you posted about today",
    body: "People come from a post and look for exactly that. Put it at the top, and move it down tomorrow.",
  },
  {
    title: "Not too many",
    body: "Five good links beat twenty. Everything else can go further down, under a heading.",
  },
  {
    title: "A way to reach them again",
    body: "An email sign-up still works on the day your account does not.",
  },
  {
    title: "The answers you keep typing",
    body: "Opening hours, prices, directions, a phone number. Every answer on the page is a message less.",
  },
];

const QUESTIONS = [
  {
    question: "Why can nobody tap the link in my caption?",
    answer:
      "Instagram shows an address in a caption as plain text. Write “link in bio” there, or put a link sticker on a story.",
  },
  {
    question: "I do not see Links. Why?",
    answer:
      "Update the app first. Instagram announced links for all accounts in 2023, so it should be there for personal accounts as well.",
  },
  {
    question: "Can I see how many people came from my bio?",
    answer:
      "With a short link or a bio page made here, yes. Use a different link for each app, or add UTM tags, and you can tell Instagram and TikTok apart.",
  },
];

export default async function InstagramGuide() {
  const { signedIn, siteUrl } = await visitor();
  const source = PROFILE_STEPS.find((app) => app.platform === "instagram")?.source;
  return (
    <Guide
      path="/guides/instagram-bio-link"
      title="Put a link in your Instagram bio"
      lead="It takes a minute in the app. Decide first whether you need one link, or one page with all of them."
      steps={STEPS}
      source={source ? { name: "Instagram's help page", url: source } : undefined}
      picture={<BioPhone page={YOUR_PAGE} width={264} />}
      questions={QUESTIONS}
      closing={{
        title: "One address for every post",
        body: "Make your page now and paste its address into Instagram once.",
        action: { href: "/dashboard/bio", label: "Open my bio page" },
      }}
      siteUrl={siteUrl}
      signedIn={signedIn}
    >
      <OneOrMany />
      <PageSection id="content" title="What belongs on the page">
        <Facts items={ON_THE_PAGE} />
      </PageSection>
    </Guide>
  );
}
