import { Eye, MousePointerClick, Percent, Users } from "lucide-react";
import { AnalyticsCard } from "@/features/analytics/components/analytics-view";
import { BarList } from "@/features/analytics/components/bar-list";
import { ClicksChart } from "@/features/analytics/components/charts";
import { KpiCard } from "@/features/analytics/components/kpi-card";
import { RangePicker } from "@/features/analytics/components/range-picker";
import { compareValue } from "@/features/analytics/compare";
import { BIO_INSIGHTS_RANGES, type BioInsightsRange } from "@/lib/constants";
import { formatNumber } from "@/lib/format";
import type { BioInsightsDto } from "@/server/services/bio-insights.service";

export function InsightsView({
  insights,
  range,
  isPublished,
}: {
  insights: BioInsightsDto;
  range: BioInsightsRange;
  isPublished: boolean;
}) {
  const { previous } = insights;
  const change = (now: number, before: number) => compareValue(now, before).pct;
  return (
    <div className="space-y-6" data-testid="bio-insights">
      <RangePicker range={range} includeBots={false} ranges={BIO_INSIGHTS_RANGES} showBots={false} />
      {isPublished ? null : (
        <p className="text-sm text-muted-foreground">Views are only counted while your page is published.</p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <KpiCard
          label="Views"
          value={insights.views}
          icon={<Eye />}
          changePct={change(insights.views, previous.views)}
        />
        <KpiCard
          label="Visitors (per day)"
          value={insights.visitors}
          icon={<Users />}
          changePct={change(insights.visitors, previous.visitors)}
        />
        <KpiCard
          label="Clicks"
          value={insights.clicks}
          icon={<MousePointerClick />}
          changePct={change(insights.clicks, previous.clicks)}
        />
        <KpiCard
          label="Click rate"
          value={insights.clickRate === null ? "No views yet" : `${insights.clickRate}%`}
          icon={<Percent />}
          hint="Clicks per 100 views. Someone who opens two links counts twice."
        />
      </div>

      <AnalyticsCard title="Views over time">
        <ClicksChart data={insights.viewSeries} bucket={insights.bucket} label="Views" className="h-56" />
      </AnalyticsCard>
      <AnalyticsCard title="Clicks over time">
        <ClicksChart data={insights.clickSeries} bucket={insights.bucket} className="h-56" />
      </AnalyticsCard>

      <AnalyticsCard title="Links" description="Clicks on the links that are on your page now.">
        {insights.links.length === 0 ? (
          <p className="text-sm text-muted-foreground">Add a link to your page to see its clicks here.</p>
        ) : (
          <ol className="divide-y text-sm">
            {insights.links.map((link) => (
              <li key={link.id} className="flex items-baseline justify-between gap-4 py-2.5">
                <bdi className="min-w-0 truncate">{link.label}</bdi>
                <span className="shrink-0 font-mono text-xs tabular-nums">
                  {formatNumber(link.clicks)} {link.clicks === 1 ? "click" : "clicks"}
                </span>
              </li>
            ))}
          </ol>
        )}
      </AnalyticsCard>

      <div className="grid gap-6 xl:grid-cols-2">
        <AnalyticsCard title="Where visitors come from">
          <BarList items={insights.referrers} unknownLabel="Direct / unknown" total={insights.views} />
        </AnalyticsCard>
        <AnalyticsCard title="Countries">
          <BarList items={insights.countries} kind="country" total={insights.views} />
        </AnalyticsCard>
        <AnalyticsCard title="Devices" className="xl:col-span-2">
          <BarList
            items={insights.devices.map((row) => ({
              ...row,
              value: row.value.charAt(0).toUpperCase() + row.value.slice(1),
            }))}
            total={insights.views}
          />
        </AnalyticsCard>
      </div>
      <p className="text-xs text-muted-foreground">
        Times are in UTC. Bots and previews are not counted, and neither are visits while everyone is sent to
        one link: those only count as clicks.
      </p>
    </div>
  );
}
