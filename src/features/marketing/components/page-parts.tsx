import { ArrowRight, ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { GithubIcon } from "@/components/icons";
import { JsonLd } from "@/components/json-ld";
import { Button } from "@/components/ui/button";
import { Slash } from "@/features/showcase/stage";
import { GITHUB_URL } from "@/lib/constants";
import { PUBLIC_PAGES, type PublicPage, type PublicPath } from "@/lib/public-pages";
import { breadcrumbs } from "@/lib/structured-data";
import { cn } from "@/lib/utils";
import { Questions, type Question } from "./questions";
import { Scene } from "./scene";

/** The pieces public pages are built from, so every page has the same measure, type and rhythm. */

export const WIDTH = "mx-auto max-w-6xl px-4 sm:px-6";
export const H2 = "font-display text-[2rem] leading-[1.05] text-balance sm:text-[2.75rem]";

/** The promise of a page in one line, and right below it the thing itself. */
export function PageHero({
  title,
  lead,
  trail,
  children,
}: {
  title: ReactNode;
  lead: ReactNode;
  trail?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className={cn(WIDTH, "pt-10 sm:pt-14")}>
      {trail}
      <h1 className="mx-auto max-w-4xl text-center font-display text-[2.6rem] leading-[1] text-balance sm:text-[3.75rem] lg:text-[4.25rem]">
        {title}
      </h1>
      <p className="mx-auto mt-5 max-w-2xl text-center text-lg text-balance text-muted-foreground">{lead}</p>
      {children ? <div className="mt-8 sm:mt-10">{children}</div> : null}
    </section>
  );
}

export function PageSection({
  id,
  title,
  intro,
  children,
  className,
}: {
  id: string;
  title: ReactNode;
  intro?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn(WIDTH, "pt-20 sm:pt-28", className)} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className={cn(H2, "max-w-3xl")}>
        {title}
      </h2>
      {intro ? <p className="mt-4 max-w-2xl text-lg text-pretty text-muted-foreground">{intro}</p> : null}
      <div className="mt-9 sm:mt-11">{children}</div>
    </section>
  );
}

export function QuestionsSection({ items }: { items?: readonly Question[] }) {
  return (
    <section className={cn(WIDTH, "pt-20 sm:pt-28")} aria-labelledby="questions-title">
      <div className="grid gap-x-16 gap-y-8 lg:grid-cols-[1fr_1.7fr]">
        <h2 id="questions-title" className={H2}>
          Good questions
        </h2>
        <Questions items={items} />
      </div>
    </section>
  );
}

/** Short facts next to each other, split by lines and not by boxes. */
export function Facts({ items }: { items: readonly { title: string; body: ReactNode }[] }) {
  return (
    <dl className="grid gap-x-12 border-t sm:grid-cols-2">
      {items.map((item) => (
        <div key={item.title} className="border-b py-6">
          <dt className="text-lg font-semibold">{item.title}</dt>
          <dd className="mt-1.5 max-w-prose leading-relaxed text-muted-foreground">{item.body}</dd>
        </div>
      ))}
    </dl>
  );
}

export interface Step {
  title: string;
  body: ReactNode;
}

/** Things to do in this order: side by side when there are three short ones, otherwise one under the other. */
export function Steps({
  items,
  across = false,
  heading: Heading = "h3",
}: {
  items: readonly Step[];
  across?: boolean;
  /** `h2` where no heading of its own stands above the steps. */
  heading?: "h2" | "h3";
}) {
  return (
    <ol className={cn(across ? "grid gap-x-10 md:grid-cols-3" : "border-b")}>
      {items.map((step, index) => (
        <li
          key={step.title}
          className={cn(
            "border-t py-6",
            across ? "md:pb-0" : "grid grid-cols-[2.75rem_1fr] sm:grid-cols-[4rem_1fr]",
          )}
        >
          <span
            aria-hidden
            className={cn(
              "font-display text-4xl leading-none text-primary sm:text-5xl",
              across && "block pb-4",
            )}
          >
            {index + 1}
          </span>
          <div>
            <Heading className="text-xl font-semibold">{step.title}</Heading>
            <div className="mt-1.5 max-w-prose leading-relaxed text-muted-foreground">{step.body}</div>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Two choices next to each other; the green one is ours. */
export function TwoSides({
  ours,
  other,
  heading: Heading = "h3",
}: {
  ours: { title: string; children: ReactNode };
  other: { title: string; children: ReactNode };
  /** `h2` where no heading of its own stands above the two. */
  heading?: "h2" | "h3";
}) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Scene className="relative isolate overflow-hidden rounded-xl bg-stage p-6 text-stage-foreground sm:p-9">
        <Slash className="left-[82%] w-[24%]" />
        <Heading className="font-display text-2xl sm:text-3xl">{ours.title}</Heading>
        <div className="mt-5 text-lg leading-relaxed">{ours.children}</div>
      </Scene>
      <div className="rounded-xl border bg-card p-6 sm:p-9">
        <Heading className="font-display text-2xl sm:text-3xl">{other.title}</Heading>
        <div className="mt-5 text-lg leading-relaxed text-foreground/85">{other.children}</div>
      </div>
    </div>
  );
}

/** Where a page sits, for people and for search results. */
export function Trail({
  siteUrl,
  steps,
}: {
  siteUrl: string;
  steps: readonly { name: string; path: PublicPath }[];
}) {
  return (
    <>
      <JsonLd data={breadcrumbs(siteUrl, [{ name: "Home", path: "/" }, ...steps])} />
      <nav aria-label="Breadcrumb" className="mb-6 sm:mb-8">
        <ol className="flex flex-wrap items-center justify-center gap-1.5 text-sm text-muted-foreground">
          {steps.map((step, index) => {
            const last = index === steps.length - 1;
            return (
              <li key={step.path} className="flex items-center gap-1.5">
                {index > 0 ? <ChevronRight className="size-3.5" aria-hidden /> : null}
                {last ? (
                  <span aria-current="page">{step.name}</span>
                ) : (
                  <Link href={step.path} className="underline-offset-4 hover:text-foreground hover:underline">
                    {step.name}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}

const ALL_PAGES: readonly PublicPage[] = PUBLIC_PAGES;

/** The other tools, by the line that describes them in search results. */
export function MoreTools({ except }: { except: PublicPath }) {
  return (
    <MorePages
      title="More free tools"
      pages={ALL_PAGES.filter((page) => page.footer?.column === "Free tools" && page.path !== except)}
    />
  );
}

/** The other guides, without the overview. */
export function MoreGuides({ except }: { except: PublicPath }) {
  return (
    <MorePages
      title="More guides"
      pages={ALL_PAGES.filter((page) => page.path.startsWith("/guides/") && page.path !== except)}
    />
  );
}

function MorePages({ title, pages }: { title: string; pages: readonly PublicPage[] }) {
  return (
    <PageSection id="more" title={title}>
      <ul className={cn("grid gap-4", pages.length === 3 ? "lg:grid-cols-3" : "sm:grid-cols-2")}>
        {pages.map((page) => (
          <li key={page.path}>
            <Link
              href={page.path}
              className="group flex h-full flex-col rounded-xl border bg-card p-6 outline-none hover:border-primary focus-visible:ring-4 focus-visible:ring-ring/25"
            >
              <span className="flex items-center justify-between gap-4 font-display text-xl">
                {page.footer?.column === "Free tools" ? page.footer.label : page.title}
                <ArrowRight
                  className="size-4 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary"
                  aria-hidden
                />
              </span>
              <span className="mt-2 text-[0.95rem] leading-relaxed text-muted-foreground">
                {page.description}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </PageSection>
  );
}

/** The green band that ends a page. */
export function Closing({
  title,
  body,
  signedIn,
  action,
}: {
  title: string;
  body: string;
  signedIn: boolean;
  /** For people who are signed in: where the same thing lives in the dashboard. */
  action?: { href: string; label: string };
}) {
  const { href, label } = action ?? { href: "/dashboard", label: "Open your dashboard" };
  return (
    <section className={cn(WIDTH, "py-24 sm:py-32")} aria-labelledby="closing-title">
      <Scene className="relative isolate overflow-hidden rounded-2xl bg-stage px-6 py-16 text-center text-stage-foreground sm:py-24">
        <Slash className="left-1/2 w-[22%]" />
        <h2
          id="closing-title"
          className="mx-auto max-w-2xl font-display text-[2.4rem] leading-[1] text-balance sm:text-6xl"
        >
          {title}
        </h2>
        <p className="mx-auto mt-5 max-w-md text-lg text-balance text-stage-foreground/85">{body}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button
            size="lg"
            className="bg-stage-foreground text-stage hover:bg-white active:bg-stage-foreground"
            asChild
          >
            <Link href={signedIn ? href : "/sign-up"}>{signedIn ? label : "Create a free account"}</Link>
          </Button>
          <Button
            size="lg"
            variant="ghost"
            className="border border-stage-foreground/40 text-stage-foreground hover:bg-stage-foreground/10 hover:text-stage-foreground"
            asChild
          >
            <a href={GITHUB_URL} target="_blank" rel="noreferrer">
              <GithubIcon className="size-4" /> Source on GitHub
            </a>
          </Button>
        </div>
      </Scene>
    </section>
  );
}
