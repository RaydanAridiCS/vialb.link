import { buildDemoAnalytics } from "@/features/demo/generate";
import { BioPhone } from "@/features/showcase/phone";
import { ReportCard } from "@/features/showcase/report-card";
import { YOUR_PAGE } from "@/features/showcase/sample-pages";
import { Slash } from "@/features/showcase/stage";
import { topSources } from "../top-sources";

/** The green stage beside the sign-in and sign-up forms, on large screens only. */
export function AuthAside() {
  // A fixed date keeps this decorative panel static, so auth pages need no request-time data.
  const data = buildDemoAnalytics("podcast", "30d", { now: new Date("2026-06-16T18:00:00Z") });
  return (
    <aside className="relative isolate hidden overflow-hidden bg-stage text-stage-foreground lg:flex lg:flex-col">
      <Slash className="left-[62%] w-[34%]" />
      <p className="max-w-lg px-12 pt-14 font-display text-4xl leading-[1.08] text-balance xl:text-5xl">
        One address for your links, and the numbers behind it.
      </p>
      <div className="relative min-h-[34rem] flex-1">
        <div className="absolute top-14 right-[9%]">
          <BioPhone page={YOUR_PAGE} width={288} />
        </div>
        <div className="absolute bottom-12 left-10 w-[19rem] xl:left-12 xl:w-[21rem]">
          <ReportCard
            title="Podcast show notes"
            total={data.summary.totalClicks}
            period="30 days"
            changePct={data.changePct}
            values={data.timeseries.map((point) => point.clicks)}
            sources={topSources(data, 3)}
            className="shadow-object"
          />
        </div>
      </div>
      <p className="absolute right-6 bottom-4 text-xs text-stage-foreground/75">Example page and numbers</p>
    </aside>
  );
}
