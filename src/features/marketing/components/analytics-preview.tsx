import { BarList } from "@/features/analytics/components/bar-list";
import { ClicksChart } from "@/features/analytics/components/charts";
import { Delta } from "@/features/analytics/components/kpi-card";
import { formatNumber } from "@/lib/format";
import type { LinkAnalytics } from "@/server/services/analytics.service";

/** A slice of the real analytics report, rendered from demo data. */
export function AnalyticsPreview({ data }: { data: LinkAnalytics }) {
  return (
    <div className="grid rounded-lg border bg-background lg:grid-cols-[minmax(0,1fr)_20rem] [&>*]:min-w-0">
      <div className="p-5 sm:p-6">
        <dl className="flex flex-wrap gap-x-12 gap-y-4">
          <div>
            <dt className="text-sm text-muted-foreground">Clicks, last 30 days</dt>
            <dd className="mt-1 font-mono text-3xl font-medium tabular-nums">
              {formatNumber(data.summary.totalClicks)}
            </dd>
            <dd className="mt-1 text-xs text-muted-foreground">
              <Delta value={data.changePct} suffix="vs the month before" />
            </dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">Unique visitors</dt>
            <dd className="mt-1 font-mono text-3xl font-medium tabular-nums">
              {formatNumber(data.summary.uniqueVisitors)}
            </dd>
          </div>
        </dl>
        <ClicksChart data={data.timeseries} bucket={data.range.bucket} className="mt-6 h-52" />
      </div>
      <div className="border-t p-5 sm:p-6 lg:border-t-0 lg:border-l">
        <p className="mb-3 text-sm text-muted-foreground">Where people came from</p>
        <BarList
          items={data.dimensions.referrer_host.slice(0, 6)}
          unknownLabel="Direct"
          total={data.summary.totalClicks}
        />
      </div>
    </div>
  );
}
