"use client";

import { usePathname } from "next/navigation";
import {
  AnalyticsSkeleton,
  ChartSkeleton,
  FormSkeleton,
  KpiSkeletons,
  LinkFormSkeleton,
  ListSkeleton,
  LoadingScreen,
  TableSkeleton,
} from "./skeletons";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * The placeholder for whichever dashboard or admin page is loading. A `loading.tsx` also covers the pages below it, so
 * picking by address is what keeps, say, the overview's placeholder from flashing before the links list.
 */
export function RouteLoading() {
  const path = usePathname().replace(/\/$/, "");
  switch (path) {
    case "/dashboard/links":
      return (
        <LoadingScreen title="Links">
          <TableSkeleton />
        </LoadingScreen>
      );
    case "/dashboard/links/new":
      return (
        <LoadingScreen title="Create a short link" description="Every field except the URL is optional.">
          <LinkFormSkeleton />
        </LoadingScreen>
      );
    case "/dashboard/bio":
      return (
        <LoadingScreen title="Bio page">
          <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
            <div className="space-y-6">
              <Skeleton className="h-8 w-full max-w-md" />
              <ListSkeleton rows={4} />
              <FormSkeleton fields={3} />
            </div>
            <div className="hidden h-[36rem] rounded-xl bg-stage lg:block" />
          </div>
        </LoadingScreen>
      );
    case "/dashboard/team":
      return (
        <LoadingScreen title="Teams">
          <div className="space-y-6">
            <ListSkeleton rows={4} />
            <ListSkeleton rows={2} />
          </div>
        </LoadingScreen>
      );
    case "/dashboard/settings":
      return (
        <LoadingScreen title="Settings" description="Manage your account and security.">
          <div className="max-w-3xl space-y-6">
            <FormSkeleton fields={2} />
            <FormSkeleton fields={3} />
          </div>
        </LoadingScreen>
      );
    case "/dashboard/api-keys":
      return (
        <LoadingScreen title="API keys">
          <ListSkeleton rows={3} />
        </LoadingScreen>
      );
    case "/admin":
      return (
        <LoadingScreen title="Instance" description="Statistics and settings for this Vialb instance.">
          <KpiSkeletons count={4} className="mb-6 sm:grid-cols-2 lg:grid-cols-4" />
          <FormSkeleton />
        </LoadingScreen>
      );
    case "/admin/users":
      return (
        <LoadingScreen title="Users">
          <TableSkeleton />
        </LoadingScreen>
      );
    case "/admin/links":
      return (
        <LoadingScreen title="All links">
          <TableSkeleton />
        </LoadingScreen>
      );
  }
  if (/^\/dashboard\/links\/[^/]+\/edit$/.test(path)) {
    return (
      <LoadingScreen>
        <LinkFormSkeleton />
      </LoadingScreen>
    );
  }
  if (/^\/dashboard\/links\/[^/]+$/.test(path)) {
    return (
      <LoadingScreen>
        <AnalyticsSkeleton />
      </LoadingScreen>
    );
  }
  return (
    <LoadingScreen>
      {path === "/dashboard" ? <Skeleton className="mb-6 h-[3.75rem] w-full max-w-2xl" /> : null}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_18.5rem]">
        <div className="space-y-4">
          <ChartSkeleton />
          <ListSkeleton />
        </div>
        <div className="h-80 rounded-xl bg-stage xl:h-auto" />
      </div>
    </LoadingScreen>
  );
}
