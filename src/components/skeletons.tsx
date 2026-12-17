import type { ReactNode } from "react";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/**
 * Placeholders with the shape of the page that is on its way. Text that is always the same (titles, descriptions) is
 * written out, so only what really has to load is grey.
 */
export function LoadingScreen({
  title,
  description,
  children,
}: {
  title?: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div aria-busy="true">
      <p role="status" className="sr-only">
        Loading
      </p>
      {title ? (
        <PageHeader title={title} description={description} />
      ) : (
        <div className="mb-8 space-y-3">
          <Skeleton className="h-9 w-64 max-w-full" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
      )}
      {children}
    </div>
  );
}

export function KpiSkeletons({ count = 3, className }: { count?: number; className?: string }) {
  return (
    <div className={cn("grid gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-3", className)}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="space-y-4 bg-card p-5">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-8 w-20" />
          <Skeleton className="h-3 w-32" />
        </div>
      ))}
    </div>
  );
}

export function ChartSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("space-y-5 rounded-xl border bg-card p-5 sm:p-6", className)}>
      <Skeleton className="h-4 w-44" />
      <Skeleton className="h-56 w-full" />
    </div>
  );
}

export function ListSkeleton({ rows = 5, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("space-y-4 rounded-xl border bg-card p-5 sm:p-6", className)}>
      <Skeleton className="h-4 w-36" />
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center justify-between gap-4">
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-4 w-12" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <Skeleton className="h-9 w-full sm:w-72" />
        <Skeleton className="h-9 w-32" />
        <Skeleton className="h-9 w-32" />
      </div>
      <div className="divide-y rounded-xl border bg-card">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-4 px-4 py-4">
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-40 max-w-full" />
              <Skeleton className="h-3 w-64 max-w-full" />
            </div>
            <Skeleton className="hidden h-4 w-16 sm:block" />
            <Skeleton className="hidden h-4 w-20 md:block" />
            <Skeleton className="size-8" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function FormSkeleton({ fields = 4, className }: { fields?: number; className?: string }) {
  return (
    <div className={cn("space-y-6 rounded-xl border bg-card p-6", className)}>
      <Skeleton className="h-5 w-40" />
      {Array.from({ length: fields }, (_, i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-9 w-full" />
        </div>
      ))}
    </div>
  );
}

export function LinkFormSkeleton() {
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_19rem] xl:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="space-y-5">
        <FormSkeleton fields={5} />
        <div className="divide-y rounded-xl border bg-card">
          {Array.from({ length: 7 }, (_, i) => (
            <div key={i} className="space-y-2 px-6 py-4">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-56 max-w-full" />
            </div>
          ))}
        </div>
      </div>
      <div className="h-[34rem] rounded-xl bg-stage" />
    </div>
  );
}

/** The body of the link report: numbers, the clicks chart, two lists. */
export function AnalyticsSkeleton() {
  return (
    <div className="space-y-4">
      <p role="status" className="sr-only">
        Loading the report
      </p>
      <Skeleton className="h-9 w-72 max-w-full" />
      <ChartSkeleton />
      <KpiSkeletons count={4} className="sm:grid-cols-2 lg:grid-cols-4" />
      <div className="grid gap-4 lg:grid-cols-2">
        <ListSkeleton />
        <ListSkeleton />
      </div>
    </div>
  );
}
