import type { CSSProperties } from "react";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { eased } from "./motion";
import { RollingNumber } from "./rolling-number";

export interface ReportSource {
  name: string;
  clicks: number;
}

/** Rounds the corners of a line through evenly spaced points, without ever passing above or below them. */
function smoothLine(values: readonly number[], width: number, height: number): string {
  const max = Math.max(1, ...values);
  const step = width / Math.max(1, values.length - 1);
  const point = (index: number) =>
    [index * step, height - ((values[index] ?? 0) / max) * (height - 4) - 2] as const;
  let path = `M${point(0).map(short).join(" ")}`;
  for (let i = 1; i < values.length; i++) {
    const [x0, y0] = point(i - 1);
    const [x1, y1] = point(i);
    const middle = (x0 + x1) / 2;
    path += `C${short(middle)} ${short(y0)} ${short(middle)} ${short(y1)} ${short(x1)} ${short(y1)}`;
  }
  return path;
}

const short = (value: number) => Math.round(value * 10) / 10;

/** Joins neighbouring days, so a small chart shows the shape instead of every weekend. */
export function condense(values: readonly number[], size: number): number[] {
  if (values.length <= size) return [...values];
  return Array.from({ length: size }, (_, index) => {
    const from = Math.floor((index * values.length) / size);
    const to = Math.max(from + 1, Math.floor(((index + 1) * values.length) / size));
    const slice = values.slice(from, to);
    return slice.reduce((sum, value) => sum + value, 0) / slice.length;
  });
}

/** The first lines of a link's report: how many, how it went, and from where. */
export function ReportCard({
  title,
  total,
  period,
  changePct,
  values,
  sources,
  className,
  style,
}: {
  title: React.ReactNode;
  total: number;
  period: string;
  changePct?: number | null;
  values: readonly number[];
  sources: readonly ReportSource[];
  className?: string;
  style?: CSSProperties;
}) {
  const line = smoothLine(condense(values, 14), 300, 84);
  const most = Math.max(1, ...sources.map((source) => source.clicks));
  return (
    <div className={cn("rounded-xl bg-card p-5 text-card-foreground", className)} style={style}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 truncate text-sm">{title}</span>
        <span className="shrink-0 text-xs text-muted-foreground">{period}</span>
      </div>
      <p className="mt-2 flex items-baseline gap-2.5">
        <span className="font-display text-[2.6rem] leading-none tabular-nums">
          <RollingNumber value={total} />
        </span>
        <span className="text-sm text-muted-foreground">clicks</span>
        {changePct != null && changePct > 0 ? (
          <span className="ml-auto text-sm font-medium text-success">+{changePct}%</span>
        ) : null}
      </p>
      <svg
        viewBox="0 0 300 84"
        preserveAspectRatio="none"
        aria-hidden
        className="mt-4 block h-[5.25rem] w-full overflow-visible text-chart-1"
      >
        <path
          d={`${line}L300 84L0 84Z`}
          fill="currentColor"
          style={{ opacity: `calc(0.13 * ${eased(0.55, 0.95)})` }}
        />
        <path
          d={line}
          fill="none"
          stroke="currentColor"
          strokeWidth={2.5}
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          // Uncovered from the left. A moving dash would be simpler, but does not follow a stretched drawing.
          style={{ clipPath: `inset(-10% calc((1 - ${eased(0.35, 0.9)}) * 104% - 4%) -10% -4%)` }}
        />
      </svg>
      <ul className="mt-4 space-y-2.5 text-sm">
        {sources.map((source, index) => (
          <li key={source.name} className="grid grid-cols-[6.5rem_1fr_auto] items-center gap-3">
            <span className="truncate">{source.name}</span>
            <span className="h-2 overflow-hidden rounded-sm bg-muted">
              <span
                className="block h-full origin-left rounded-sm bg-chart-1"
                style={{
                  width: `${Math.max(3, (source.clicks / most) * 100)}%`,
                  transform: `scaleX(calc(${eased(0.5 + index * 0.06, 0.85 + index * 0.05)}))`,
                }}
              />
            </span>
            <span className="text-xs text-muted-foreground tabular-nums">{formatNumber(source.clicks)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
