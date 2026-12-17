import type { Metadata } from "next";
import { JsonLd } from "@/components/json-ld";
import { QrGenerator } from "@/features/links/components/qr-generator";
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

export const metadata: Metadata = pageMetadata("/qr-code-generator");

const PRINTING = [
  {
    title: "Size",
    body: "About a tenth of the distance people scan from. A card in the hand: 2 cm. A table: 3 to 4 cm. A poster seen from two metres: 20 cm.",
  },
  {
    title: "Space around it",
    body: "The plain border is part of the code. Do not crop it, and keep other things out of it.",
  },
  {
    title: "Contrast",
    body: "Dark code on a light background. Some apps cannot read it the other way round, and shiny paper under a lamp makes everything harder.",
  },
  {
    title: "Format",
    body: "SVG for a printer or designer, because it stays sharp at any size. The large PNG for documents, menus and slides.",
  },
] as const;

const QUESTIONS: Question[] = [
  {
    question: "Does the code expire?",
    answer:
      "No. What you download here contains the address itself and has nothing to do with this site any more. It works for as long as the page behind it does.",
  },
  {
    question: "Can I change it after printing?",
    answer:
      "Not a code that holds your address directly. If you put a short link in the code, the printed code stays the same and you change where the link goes.",
  },
  {
    question: "Can I count the scans?",
    answer:
      "With a short link in it, yes: by day, hour, country and kind of device. Without one, only the page behind the code can tell you.",
  },
  {
    question: "What happens to my logo and my Wi-Fi password?",
    answer:
      "Nothing. The code is drawn inside your browser. Neither the password, nor the logo, nor what you type is sent to us.",
  },
  {
    question: "May I use the codes commercially?",
    answer: "Yes, for anything you like, without a watermark and without naming us.",
  },
  {
    question: "How large can the logo be?",
    answer:
      "It always covers about a quarter of the width, and the code gets extra spare parts to make up for it. Scan the result with two different phones before you print a lot of them.",
  },
];

export default async function QrCodeGeneratorPage() {
  const { signedIn, siteUrl } = await visitor();
  return (
    <>
      <JsonLd data={toolApp(siteUrl, "/qr-code-generator")} />
      <PageHero
        title="QR codes that look like yours"
        lead="A free QR code generator with your colours and your logo. No account, no watermark, and nothing you type leaves this page."
      />
      <div className={`${WIDTH} mt-8 sm:mt-10`}>
        <QrGenerator siteUrl={siteUrl} signedIn={signedIn} />
      </div>

      <PageSection
        id="change"
        title="Will you ever want to change it?"
        intro="There are two kinds of code, and the difference only shows once it is printed."
      >
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border bg-card p-6 sm:p-8">
            <h3 className="font-display text-2xl">The address is in the code</h3>
            <p className="mt-3 leading-relaxed text-muted-foreground">
              What this page makes. It depends on nobody and works for good, but it can never lead anywhere
              else. Right for your own home page, Wi-Fi or a text.
            </p>
          </div>
          <div className="rounded-xl bg-accent p-6 text-accent-foreground sm:p-8">
            <h3 className="font-display text-2xl">A short link is in the code</h3>
            <p className="mt-3 leading-relaxed opacity-85">
              What an account makes. You can send people to a new menu, offer or form without printing again,
              and you see how many scanned it and when. Free as well.
            </p>
          </div>
        </div>
      </PageSection>

      <PageSection id="printing" title="Before it goes to print">
        <Facts items={PRINTING} />
      </PageSection>
      <QuestionsSection items={QUESTIONS} />
      <MoreTools except="/qr-code-generator" />
      <Closing
        title="Print once, change it any time"
        body="Make a short link and every code you print stays in your hands."
        signedIn={signedIn}
      />
    </>
  );
}
