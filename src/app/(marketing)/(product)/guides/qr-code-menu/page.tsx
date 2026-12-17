import type { Metadata } from "next";
import Link from "next/link";
import { Guide } from "@/features/guides/components/guide";
import { Facts, PageSection } from "@/features/marketing/components/page-parts";
import { visitor } from "@/features/marketing/visitor";
import { BioPhone } from "@/features/showcase/phone";
import { QrCard } from "@/features/showcase/qr-card";
import { YOUR_PAGE, SAMPLE_PAGES } from "@/features/showcase/sample-pages";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata: Metadata = pageMetadata("/guides/qr-code-menu");

const LINK = "text-foreground underline underline-offset-4 hover:decoration-2";

const QUESTIONS = [
  {
    question: "Do guests need an app for this?",
    answer: "No. The normal camera of today's phones reads the code and offers to open the page.",
  },
  {
    question: "Do I have to print again when the menu changes?",
    answer:
      "No, as long as the code holds a short link. You change where the link goes, or what is on the page, and the printed code stays right.",
  },
  {
    question: "Can I see how many guests scan it?",
    answer:
      "Yes, by day and by hour. Give the tables and the window separate links and you also see which one works.",
  },
  {
    question: "Can I make one without an account?",
    answer:
      "Yes, with the free QR code generator. The address itself is then in the code, so it can never lead anywhere else.",
  },
];

export default async function MenuGuide() {
  const { signedIn, siteUrl, host } = await visitor();
  const cafe = SAMPLE_PAGES.find((page) => page.handle === "yourcafe") ?? YOUR_PAGE;
  const steps = [
    {
      title: "Put the menu on a page people can read",
      body: (
        <>
          A PDF is made for paper, so guests have to zoom and drag. A web page fits the phone. No website? A{" "}
          <Link href="/link-in-bio" className={LINK}>
            bio page
          </Link>{" "}
          with headings and text does the job.
        </>
      ),
    },
    {
      title: "Make a short link to it",
      body: (
        <>
          Give it a name, such as{" "}
          <span className="font-mono text-[0.92em] text-foreground">{host}/our-menu</span>. The code will hold
          this short address. That is what lets you change the menu later.
        </>
      ),
    },
    {
      title: "Design the code",
      body: "Open the QR code of that link. Keep it dark on a light background, put your logo in the middle, and download the large picture for print.",
    },
    {
      title: "Print one and try it",
      body: "For a table, 3 to 4 centimetres is right. Sit down where a guest sits, use an old phone, and try it in the evening light.",
    },
    {
      title: "Change the menu whenever you like",
      body: "New prices, a summer card, closed on Monday: edit the page, or send the link somewhere else. The tables stay as they are.",
    },
  ];
  const mistakes = [
    {
      title: "Shiny film",
      body: "Lamps reflect in it and the camera sees nothing. Matt film or plain card scans better.",
    },
    {
      title: "No reception",
      body: (
        <>
          Thick walls and cellars are bad for mobile data. Offer Wi-Fi with{" "}
          <Link href="/qr-code-generator" className={LINK}>
            a second code
          </Link>{" "}
          that joins your guest network.
        </>
      ),
    },
    {
      title: "A code without a word",
      body: "Write “Menu” next to it. People do not scan what they do not understand.",
    },
    {
      title: "Nothing on paper at all",
      body: "Keep a few printed menus. Some guests have no phone with them, or do not want to use it at the table.",
    },
  ];
  return (
    <Guide
      path="/guides/qr-code-menu"
      title="Make a QR code for your menu"
      lead="One code on every table, printed once. When the prices change, you change the page and not the tables."
      steps={steps}
      picture={
        <>
          <BioPhone page={cafe} width={250} className="translate-x-10 sm:translate-x-14" />
          <div className="absolute bottom-8 left-[6%] -rotate-6 shadow-2xl sm:left-[8%]">
            <QrCard
              value={`${siteUrl}/our-menu`}
              title="Today's menu"
              note={`${host}/our-menu`}
              width={184}
            />
          </div>
        </>
      }
      questions={QUESTIONS}
      closing={{
        title: "Print it once",
        body: "Make the short link first, and the code on the tables stays yours to change.",
        action: { href: "/dashboard/links/new", label: "Make the link" },
      }}
      siteUrl={siteUrl}
      signedIn={signedIn}
    >
      <PageSection id="mistakes" title="Where it goes wrong">
        <Facts items={mistakes} />
      </PageSection>
    </Guide>
  );
}
