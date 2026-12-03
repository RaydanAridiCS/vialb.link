"use client";

import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  continueLabel,
  describeDestination,
  INSECURE_NOTE,
  LOOKALIKE_NOTE,
  WARNING_NOTES,
  type PreviewPageView,
} from "@/lib/preview-page";

/** The "You are about to leave" page for links with a password, shown after it was entered. */
export function LeavePage({ destination, page }: { destination: string; page: PreviewPageView | null }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const parts = describeDestination(destination);
  const button = continueLabel(page, parts.host);
  const notes = [
    parts.insecure ? INSECURE_NOTE : null,
    parts.lookalike ? LOOKALIKE_NOTE : null,
    page && page.warning !== "none" ? WARNING_NOTES[page.warning] : null,
  ].filter((note) => note !== null);

  return (
    <div className="space-y-5" data-testid="interstitial">
      <h1 ref={heading} tabIndex={-1} className="font-display text-2xl outline-none">
        You are about to leave
      </h1>
      <p
        className="max-h-40 overflow-auto rounded-md border bg-background p-3 font-mono text-sm break-all text-muted-foreground"
        data-testid="interstitial-url"
      >
        {parts.before}
        <strong className="text-foreground" data-testid="interstitial-host">
          {parts.host}
        </strong>
        {parts.after}
      </p>
      {notes.map((note) => (
        <p key={note} className="border-l-2 border-warning pl-3 text-sm">
          {note}
        </p>
      ))}
      {page && (page.heading || page.message || page.imageUrl) ? (
        <section aria-label="From the person who shared this link" className="space-y-2 border-y py-4">
          <p className="text-sm text-muted-foreground">From the person who shared this link</p>
          {page.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- already small, and served by this site
            <img src={page.imageUrl} alt="" className="max-h-72 rounded-md" />
          ) : null}
          {page.heading ? (
            <h2 dir="auto" className="text-lg font-medium">
              {page.heading}
            </h2>
          ) : null}
          {page.message ? (
            <p dir="auto" className="whitespace-pre-line">
              {page.message}
            </p>
          ) : null}
        </section>
      ) : null}
      <p className="flex flex-wrap items-center gap-3">
        <Button size="lg" asChild>
          <a href={destination} rel="noopener nofollow" dir="auto" data-testid="interstitial-continue">
            {button.text}
          </a>
        </Button>
        {button.showHost ? <span className="font-medium break-all">goes to {parts.host}</span> : null}
      </p>
    </div>
  );
}
