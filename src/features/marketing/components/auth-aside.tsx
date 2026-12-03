import { Sparkline } from "@/features/analytics/components/kpi-card";
import { buildDemoAnalytics } from "@/features/demo/generate";
import { formatNumber } from "@/lib/format";

/** Brand panel beside the sign-in and sign-up forms, on large screens only. */
export function AuthAside() {
  // A fixed date keeps this decorative panel static, so auth pages need no request-time data.
  const data = buildDemoAnalytics("podcast", "30d", { now: new Date("2026-06-16T18:00:00Z") });
  const sources = data.dimensions.referrer_host.filter((r) => r.value !== "Unknown").slice(0, 3);
  const total = data.summary.totalClicks;
  return (
    <aside className="hidden bg-ink text-ink-foreground lg:flex lg:flex-col lg:justify-between lg:p-12">
      <p className="max-w-md font-display text-4xl leading-[1.1]">
        Know which post, city and hour brought people in.
      </p>
      <div className="w-full max-w-md border-t border-ink-foreground/25 pt-6">
        <p className="text-sm text-ink-foreground/60">Example: podcast show notes, last 30 days</p>
        <p className="mt-1 flex items-baseline gap-3 font-mono text-4xl font-medium tabular-nums">
          {formatNumber(total)}
          <span className="text-sm font-normal text-ink-foreground/70">
            {data.changePct !== null && data.changePct > 0 ? "+" : ""}
            {data.changePct ?? 0}%
          </span>
        </p>
        <Sparkline values={data.timeseries.map((p) => p.clicks)} className="mt-5 h-16" />
        <ul className="mt-5 space-y-2 text-sm">
          {sources.map((source) => (
            <li key={source.value} className="flex items-center justify-between">
              <span className="text-ink-foreground/75">{source.value.replace(/^www\./, "")}</span>
              <span className="font-mono text-xs text-ink-foreground/60">
                {Math.round((source.clicks / Math.max(total, 1)) * 100)}%
              </span>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
