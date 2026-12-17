"use client";

import { ChevronDown, type LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * One group of optional settings in the link form. Closed, it says what is set; a problem inside opens it. The fields
 * stay on the page while it is closed, so nothing typed is lost.
 */
export function OptionGroup({
  icon: Icon,
  title,
  hint,
  summary,
  invalid = false,
  testId,
  children,
}: {
  icon: LucideIcon;
  title: string;
  /** What is in here, shown while nothing is set. */
  hint: string;
  /** What is set, in a few words. */
  summary?: string | null;
  invalid?: boolean;
  testId?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <details
      className="group"
      data-testid={testId}
      open={open || invalid}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="flex cursor-pointer list-none items-center gap-4 px-5 py-4 transition-colors outline-none hover:bg-muted/60 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset sm:px-6 [&::-webkit-details-marker]:hidden">
        <Icon
          className={cn("size-5 shrink-0", summary ? "text-primary" : "text-muted-foreground")}
          aria-hidden
        />
        <div className="min-w-0 flex-1">
          <h2 className="leading-snug font-semibold">{title}</h2>
          <p
            className={cn("truncate text-sm", summary ? "font-medium text-primary" : "text-muted-foreground")}
          >
            {summary || hint}
          </p>
        </div>
        <ChevronDown
          className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <div className="space-y-5 px-5 pt-1 pb-6 sm:px-6 sm:pl-[3.75rem]">{children}</div>
    </details>
  );
}
