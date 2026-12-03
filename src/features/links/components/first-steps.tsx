import { Check } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const DAY = 24 * 60 * 60 * 1000;

export interface FirstStepsState {
  hasLinks: boolean;
  bio: { handle: string; isPublished: boolean } | null;
  hasClicks: boolean;
}

/** Shown while the account is new and something is left to do. An older account that skipped a step is left alone. */
export function showFirstSteps(
  { hasLinks, bio, hasClicks }: FirstStepsState,
  createdAt: Date,
  now: Date,
): boolean {
  if (now.getTime() - createdAt.getTime() > 14 * DAY) return false;
  return !hasLinks || !bio?.isPublished || !hasClicks;
}

/** What to do first, in the order it makes sense. Each step ticks itself off. */
export function FirstSteps({ state: { hasLinks, bio, hasClicks } }: { state: FirstStepsState }) {
  return (
    <section
      aria-labelledby="first-steps"
      className="rounded-2xl border bg-card shadow-paper"
      data-testid="first-steps"
    >
      <h2 id="first-steps" className="border-b px-5 py-4 font-display text-xl">
        Get started
      </h2>
      <ol className="divide-y">
        <Step number={1} done={hasLinks} title="Shorten a link">
          Paste a long address in the box above.
        </Step>
        <Step number={2} done={bio?.isPublished === true} title="Make your bio page">
          {bio ? (
            <>
              @{bio.handle} is still a draft. <StepLink href="/dashboard/bio">Finish and publish it</StepLink>
            </>
          ) : (
            <>
              One address for all your profiles, with your links on it. You can bring them over from Linktree.{" "}
              <StepLink href="/dashboard/bio">Create your page</StepLink>
            </>
          )}
        </Step>
        <Step number={3} done={hasClicks} title="Share it and see who comes">
          Put the address in a profile, a message or a QR code. Clicks show up on this page.{" "}
          <StepLink href="/demo">See a sample report</StepLink>
        </Step>
      </ol>
    </section>
  );
}

function StepLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="font-medium text-foreground underline underline-offset-4">
      {children}
    </Link>
  );
}

function Step({
  number,
  done,
  title,
  children,
}: {
  number: number;
  done: boolean;
  title: string;
  children: ReactNode;
}) {
  return (
    <li className="flex gap-4 px-5 py-4">
      <span
        aria-hidden
        className={cn(
          "mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border text-xs font-medium tabular-nums",
          done ? "border-primary bg-primary text-primary-foreground" : "text-muted-foreground",
        )}
      >
        {done ? <Check className="size-3.5" /> : number}
      </span>
      <div className="min-w-0">
        <h3 className={cn("font-medium", done && "text-muted-foreground line-through")}>
          {title}
          {done ? (
            <>
              {" "}
              <span className="sr-only">(done)</span>
            </>
          ) : null}
        </h3>
        {done ? null : <p className="mt-0.5 text-sm text-muted-foreground">{children}</p>}
      </div>
    </li>
  );
}
