import { Check, Minus, X } from "lucide-react";
import { arrive } from "@/features/showcase/motion";
import { cn } from "@/lib/utils";
import { answerOf, FEATURES, MORE_FEATURES, VIALB, type Answer, type OtherTool } from "../data";

const ICONS = { yes: Check, no: X, paid: Minus, limited: Minus, unknown: null } as const;

function Cell({ answer, own = false }: { answer: Answer; own?: boolean }) {
  const Icon = ICONS[answer.kind];
  return (
    <span className="flex items-start gap-2">
      {Icon ? (
        <Icon
          aria-hidden
          className={cn(
            "mt-0.5 size-4 shrink-0",
            answer.kind === "yes" ? (own ? "text-leaf" : "text-success") : "opacity-50",
          )}
        />
      ) : null}
      <span className={cn(answer.kind === "unknown" && "opacity-70")}>{answer.text}</span>
    </span>
  );
}

/** Free plans side by side. Wide tables scroll inside their own box on small screens. */
export function ComparisonTable({
  tools,
  detailed = false,
  className,
}: {
  tools: readonly OtherTool[];
  /** With the rows that only matter next to a single tool. */
  detailed?: boolean;
  className?: string;
}) {
  const features = detailed ? [...FEATURES, ...MORE_FEATURES] : FEATURES;
  const labels = tools.map((tool) => tool.name).join(", ");
  return (
    <div
      className={cn(
        "overflow-x-auto rounded-xl border bg-card outline-none focus-visible:ring-4 focus-visible:ring-ring/25",
        className,
      )}
      role="region"
      aria-label={`${VIALB.name} compared with ${labels}`}
      tabIndex={0}
    >
      <table
        className={cn(
          "w-full border-collapse text-left text-sm",
          tools.length > 3 ? "min-w-[68rem]" : tools.length > 1 && "min-w-[43rem] sm:min-w-[52rem]",
        )}
      >
        <thead>
          <tr className="align-bottom">
            <td
              className={cn(
                "sticky left-0 z-10 w-[8.25rem] bg-card p-4 sm:p-5",
                tools.length > 3 ? "sm:w-[13%]" : "sm:w-[22%]",
              )}
            />
            <th scope="col" className="bg-stage p-4 font-normal text-stage-foreground sm:p-5">
              <span className="block font-display text-xl">{VIALB.name}</span>
              <span className="opacity-75">{VIALB.plan}</span>
            </th>
            {tools.map((tool) => (
              <th key={tool.id} scope="col" className="p-4 font-normal sm:p-5">
                <span className="block font-display text-xl">{tool.name}</span>
                <span className="text-muted-foreground">{tool.plan}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {features.map((feature, row) => (
            <tr key={feature.id} className="border-t align-top">
              <th scope="row" className="sticky left-0 z-10 bg-card px-4 py-3.5 font-medium sm:px-5">
                {feature.label}
              </th>
              <td className="border-t border-stage-foreground/15 bg-stage px-4 py-3.5 text-stage-foreground sm:px-5">
                <div style={arrive(0.05 + row * 0.06, 0.4 + row * 0.06, { x: "-1rem" })}>
                  <Cell answer={answerOf(VIALB, feature.id)} own />
                </div>
              </td>
              {tools.map((tool) => (
                <td key={tool.id} className="px-4 py-3.5 text-foreground/85 sm:px-5">
                  <Cell answer={answerOf(tool, feature.id)} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const DAY = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** Where the facts come from and when they were read. */
export function ComparisonSources({ tools, className }: { tools: readonly OtherTool[]; className?: string }) {
  const days = [...new Set(tools.map((tool) => tool.checked))].sort();
  return (
    <p className={cn("text-sm text-muted-foreground", className)}>
      Read on {days.map((day) => DAY.format(new Date(`${day}T00:00:00Z`))).join(" and ")} on their own pages:{" "}
      {tools.map((tool, index) => (
        <span key={tool.id}>
          {index > 0 ? (index === tools.length - 1 ? " and " : ", ") : null}
          <a
            href={tool.source}
            target="_blank"
            rel="noreferrer nofollow"
            className="underline underline-offset-4 hover:text-foreground"
          >
            {tool.name}
          </a>
          {tool.moreSources?.map((more) => (
            <span key={more.url}>
              , its{" "}
              <a
                href={more.url}
                target="_blank"
                rel="noreferrer nofollow"
                className="underline underline-offset-4 hover:text-foreground"
              >
                {more.label}
              </a>
            </span>
          ))}
        </span>
      ))}
      . Prices are in US dollars as shown there, and can differ by country and by how you pay. &ldquo;Not
      stated&rdquo; means the page does not say.
    </p>
  );
}
