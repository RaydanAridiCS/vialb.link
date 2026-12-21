import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ADMIN_ACTION_VERBS, JOB_LABELS, linkFieldLabel, SETTING_LABELS } from "@/lib/admin-log";
import { formatDateTime } from "@/lib/format";
import type { AdminAction, InstanceSettingsOverride } from "@/server/domain/types";

function asList(value: string | string[] | undefined): string[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

function target(entry: AdminAction): ReactNode {
  switch (entry.targetType) {
    case "user":
      return entry.targetId && entry.targetLabel ? (
        <Link
          href={`/admin/users/${encodeURIComponent(entry.targetId)}`}
          className="font-medium underline-offset-4 hover:underline"
        >
          {entry.targetLabel}
        </Link>
      ) : (
        <span className="text-muted-foreground">a deleted account</span>
      );
    case "link":
      return entry.targetLabel ? (
        <Link
          href={`/admin/links?q=${encodeURIComponent(entry.targetLabel)}`}
          className="font-mono underline-offset-4 hover:underline"
        >
          /{entry.targetLabel}
        </Link>
      ) : null;
    case "job":
      return <span className="font-medium">{JOB_LABELS[entry.targetId ?? ""] ?? entry.targetLabel}</span>;
    default:
      return null;
  }
}

function detail(entry: AdminAction): string | null {
  const { details } = entry;
  switch (entry.action) {
    case "user.banned":
      return typeof details.reason === "string" ? `Reason: ${details.reason}` : null;
    case "user.role_changed":
      return details.role === "admin" ? "Now an administrator" : "Now a regular user";
    case "settings.updated": {
      const fields = asList(details.fields).map(
        (field) => SETTING_LABELS[field as keyof InstanceSettingsOverride] ?? field,
      );
      return fields.length > 0 ? `Changed: ${fields.join(", ")}` : null;
    }
    case "link.updated": {
      const fields = asList(details.fields).map(linkFieldLabel);
      return fields.length > 0 ? `Changed: ${fields.join(", ")}` : null;
    }
    default:
      return null;
  }
}

/** The admin log, newest first: who did what, to whom, when. */
export function AdminLogList({
  entries,
  emptyText = "No administrator has done anything here yet.",
}: {
  entries: AdminAction[];
  emptyText?: string;
}) {
  if (entries.length === 0) {
    return <p className="py-6 text-center text-sm text-muted-foreground">{emptyText}</p>;
  }
  return (
    <ol className="divide-y" data-testid="admin-log">
      {entries.map((entry) => {
        const note = detail(entry);
        return (
          <li
            key={entry.id}
            className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3 text-sm"
          >
            <div className="min-w-0 space-y-0.5">
              <p>
                <span className="font-medium">{entry.actorName ?? "A deleted administrator"}</span>{" "}
                {ADMIN_ACTION_VERBS[entry.action]} {target(entry)}
              </p>
              {note ? <p className="break-words text-muted-foreground">{note}</p> : null}
            </div>
            <time
              dateTime={entry.createdAt.toISOString()}
              className="shrink-0 text-muted-foreground tabular-nums"
            >
              {formatDateTime(entry.createdAt)} UTC
            </time>
          </li>
        );
      })}
    </ol>
  );
}

/** Previous / next links for a paged admin list that keeps its place in `?page=`. */
export function PageLinks({
  basePath,
  page,
  total,
  pageSize,
  param = "page",
}: {
  basePath: string;
  page: number;
  total: number;
  pageSize: number;
  param?: string;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  const href = (n: number) => `${basePath}${basePath.includes("?") ? "&" : "?"}${param}=${n}`;
  return (
    <nav
      aria-label="Pagination"
      className="flex items-center justify-end gap-2 text-sm text-muted-foreground"
    >
      {page > 1 ? (
        <Button asChild variant="outline" size="sm">
          <Link href={href(page - 1)}>Previous</Link>
        </Button>
      ) : (
        <Button variant="outline" size="sm" disabled>
          Previous
        </Button>
      )}
      <span>
        Page {page} of {pages}
      </span>
      {page < pages ? (
        <Button asChild variant="outline" size="sm">
          <Link href={href(page + 1)}>Next</Link>
        </Button>
      ) : (
        <Button variant="outline" size="sm" disabled>
          Next
        </Button>
      )}
    </nav>
  );
}
