import type { ReactNode } from "react";
import { JsonLd } from "@/components/json-ld";
import { Slash } from "@/features/showcase/stage";
import {
  Closing,
  MoreGuides,
  PageHero,
  PageSection,
  QuestionsSection,
  Steps,
  Trail,
  TwoSides,
  WIDTH,
  type Step,
} from "@/features/marketing/components/page-parts";
import type { Question } from "@/features/marketing/components/questions";
import { publicPage, type PublicPath } from "@/lib/public-pages";
import { article } from "@/lib/structured-data";
import { cn } from "@/lib/utils";

const DAY = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export interface GuideProps {
  path: PublicPath;
  title: string;
  lead: string;
  steps: readonly Step[];
  /** The app's own help page about these steps. */
  source?: { name: string; url: string };
  /** What it looks like when it is done. */
  picture: ReactNode;
  questions: readonly Question[];
  closing: { title: string; body: string; action?: { href: string; label: string } };
  siteUrl: string;
  signedIn: boolean;
  /** What to know around the steps. */
  children?: ReactNode;
}

/** A guide: the steps right away, next to a picture of the result, and the background below them. */
export function Guide(guide: GuideProps) {
  const { path, siteUrl, source } = guide;
  const page = publicPage(path);
  return (
    <>
      <JsonLd data={article(siteUrl, path)} />
      <PageHero
        trail={
          <Trail
            siteUrl={siteUrl}
            steps={[
              { name: "Guides", path: "/guides" },
              { name: page.footer?.label ?? page.title, path },
            ]}
          />
        }
        title={guide.title}
        lead={guide.lead}
      />
      <section
        className={cn(WIDTH, "mt-10 grid items-start gap-x-14 gap-y-8 sm:mt-14 lg:grid-cols-[1.25fr_1fr]")}
        aria-label="Step by step"
      >
        <div>
          <Steps items={guide.steps} heading="h2" />
          <p className="mt-4 text-sm text-muted-foreground">
            Last checked on {DAY.format(new Date(`${page.updated}T00:00:00Z`))}. Apps move and rename their
            buttons now and then.
            {source ? (
              <>
                {" "}
                <a
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-4 hover:text-foreground"
                >
                  {source.name}
                </a>
              </>
            ) : null}
          </p>
        </div>
        <Picture className="h-[27rem] lg:sticky lg:top-24 lg:h-[34rem]">{guide.picture}</Picture>
      </section>
      {guide.children}
      <QuestionsSection items={guide.questions} />
      <MoreGuides except={path} />
      <Closing {...guide.closing} signedIn={guide.signedIn} />
    </>
  );
}

/** A green panel to put things on. What does not fit is cut off at its edge. */
export function Picture({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "relative isolate flex items-start justify-center overflow-hidden rounded-2xl bg-stage pt-10 sm:pt-12",
        className,
      )}
    >
      <Slash className="left-1/2 w-[34%]" />
      {children}
    </div>
  );
}

/** When a single link does the job, and when a page with all of them is better. */
export function OneOrMany() {
  return (
    <PageSection id="one-or-many" title="One link, or a page with all of them?">
      <TwoSides
        ours={{
          title: "A page with your links",
          children: (
            <p>
              Better when you talk about something else every week. You change the page, and the link in your
              profile stays as it is. Every link on the page has its own number of clicks.
            </p>
          ),
        }}
        other={{
          title: "One single link",
          children: (
            <p>
              Enough when you want one thing from people: your shop, your tickets, your booking form. Nobody
              has to choose, so fewer get lost on the way.
            </p>
          ),
        }}
      />
    </PageSection>
  );
}
