import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { REPORT_REASONS } from "@/lib/abuse-reports";
import { formatDateTime } from "@/lib/format";
import type { ReportCaseDto, ReportedState } from "@/server/services/abuse-report.service";
import { ReportCaseActions } from "./report-case-actions";

const STATES: Record<ReportedState, { label: string; variant: "warning" | "secondary" }> = {
  online: { label: "online", variant: "warning" },
  offline: { label: "offline", variant: "secondary" },
  deleted: { label: "deleted", variant: "secondary" },
};

const reports = (n: number) => `${n} report${n === 1 ? "" : "s"}`;

/** Links and pages people reported, one card each, with what was said about them. */
export function ReportCases({ cases, currentUserId }: { cases: ReportCaseDto[]; currentUserId: string }) {
  return (
    <ul className="space-y-4" data-testid="report-cases">
      {cases.map((entry) => (
        <li key={`${entry.target.type}:${entry.target.id}`}>
          <ReportCase entry={entry} isSelf={entry.owner?.id === currentUserId} />
        </li>
      ))}
    </ul>
  );
}

function ReportCase({ entry, isSelf }: { entry: ReportCaseDto; isSelf: boolean }) {
  const isPage = entry.target.type === "bio_page";
  const state = STATES[entry.state];
  return (
    <Card>
      <CardContent className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
          <div className="min-w-0 space-y-1">
            <h2 className="flex flex-wrap items-center gap-2 font-mono text-lg font-medium break-all">
              {isPage && entry.state === "online" ? (
                <a
                  href={`/@${entry.label}`}
                  target="_blank"
                  rel="noreferrer"
                  className="underline-offset-4 hover:underline"
                >
                  /@{entry.label}
                </a>
              ) : (
                `/${isPage ? "@" : ""}${entry.label}`
              )}
              <Badge variant={state.variant} className="font-sans">
                {state.label}
              </Badge>
            </h2>
            <p className="text-sm text-muted-foreground">
              {isPage ? "Bio page" : "Short link"} by{" "}
              {entry.owner ? `${entry.owner.name} (${entry.owner.email})` : "someone without an account"}
              {entry.owner?.banned ? ", banned" : ""}
            </p>
          </div>
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{reports(entry.open)}</span>, last on{" "}
            <time dateTime={entry.latestAt}>{formatDateTime(entry.latestAt)} UTC</time>
          </p>
        </div>

        <ul className="flex flex-wrap gap-2" aria-label="Reasons">
          {entry.reasons.map(({ reason, count }) => (
            <li key={reason}>
              <Badge variant="outline">
                {REPORT_REASONS[reason]}
                {count > 1 ? ` × ${count}` : ""}
              </Badge>
            </li>
          ))}
        </ul>

        {/* Text, not links: nobody should open a scam by accident. */}
        {entry.destinations.length > 0 ? (
          <div className="space-y-1.5 text-sm">
            <p className="text-muted-foreground">
              {entry.destinations.length > 1 ? "Where it can go" : "Where it goes"}
            </p>
            <ul className="space-y-1 font-mono break-all">
              {entry.destinations.map((url) => (
                <li key={url}>{url}</li>
              ))}
            </ul>
          </div>
        ) : null}
        {entry.page && (entry.page.displayName || entry.page.bio) ? (
          <div className="space-y-1.5 text-sm">
            <p className="text-muted-foreground">What the page says</p>
            <p className="font-medium" dir="auto">
              {entry.page.displayName}
            </p>
            <p className="whitespace-pre-line" dir="auto">
              {entry.page.bio}
            </p>
          </div>
        ) : null}

        {entry.notes.length > 0 ? (
          <div className="space-y-2 text-sm">
            <p className="text-muted-foreground">What people wrote</p>
            <ul className="space-y-3">
              {entry.notes.map((note) => (
                <li key={note.id} className="border-s-2 ps-3">
                  <p className="break-words whitespace-pre-line" dir="auto">
                    {note.details}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {REPORT_REASONS[note.reason]}, {formatDateTime(note.createdAt)} UTC
                  </p>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {entry.closed > 0 ? (
          <p className="text-sm text-muted-foreground">
            {reports(entry.closed)} about this {isPage ? "page" : "link"}{" "}
            {entry.closed === 1 ? "was" : "were"} closed before.
          </p>
        ) : null}
        <ReportCaseActions
          entry={{ target: entry.target, label: entry.label, state: entry.state, owner: entry.owner }}
          isSelf={isSelf}
        />
      </CardContent>
    </Card>
  );
}
