import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** "Nothing here yet", and what to do about it. */
export function EmptyState({
  title,
  description,
  action,
  className,
  testId,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
  testId?: string;
}) {
  return (
    <div
      data-testid={testId}
      className={cn("rounded-lg border border-dashed px-6 py-10 text-center", className)}
    >
      <p className="font-medium">{title}</p>
      {description ? (
        <div className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{description}</div>
      ) : null}
      {action ? <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div> : null}
    </div>
  );
}

/** An error or "not found" message inside the app, with the navigation still around it. */
export function PageMessage({
  title,
  children,
  actions,
}: {
  title: string;
  children: ReactNode;
  actions: ReactNode;
}) {
  return (
    <div className="max-w-xl space-y-4 py-10">
      <h1 className="font-display text-3xl">{title}</h1>
      <div className="space-y-2 text-muted-foreground">{children}</div>
      <div className="flex flex-wrap gap-2 pt-2">{actions}</div>
    </div>
  );
}
