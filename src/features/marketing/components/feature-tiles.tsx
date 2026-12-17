import { Globe, Lock, Monitor, Smartphone } from "lucide-react";
import type { ReactNode } from "react";
import { arrive, eased } from "@/features/showcase/motion";
import { qrDataUri } from "@/features/showcase/qr-card";
import { RollingNumber } from "@/features/showcase/rolling-number";
import type { QrDesign } from "@/lib/qr-options";
import { cn } from "@/lib/utils";
import { Scene } from "./scene";

function Tile({
  title,
  body,
  className,
  children,
}: {
  title: string;
  body: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Scene
      as="li"
      className={cn("flex flex-col justify-between gap-8 rounded-xl border bg-card p-6 sm:p-7", className)}
    >
      <div className="flex flex-1 items-center">{children}</div>
      <div>
        <h3 className="text-lg font-semibold">{title}</h3>
        <p className="mt-1.5 text-[0.95rem] leading-relaxed text-muted-foreground">{body}</p>
      </div>
    </Scene>
  );
}

const CODES: Partial<QrDesign>[] = [
  { fg: "#0E3B2E", bg: "#FFFFFF" },
  { fg: "#F2EDE6", bg: "#0E3B2E" },
  { fg: "#7A2530", bg: "#FBEFE6", frame: "badge", frameText: "Our menu" },
];

const ROUTES = [
  { icon: Smartphone, when: "On an iPhone", then: "App Store" },
  { icon: Smartphone, when: "On Android", then: "Google Play" },
  { icon: Globe, when: "From France", then: "French page" },
  { icon: Monitor, when: "Everyone else", then: "Your website" },
] as const;

/** Things the product does, shown with the product's own drawing wherever that is possible. */
export function FeatureTiles({ siteUrl }: { siteUrl: string }) {
  return (
    <ul className="grid gap-4 md:grid-cols-6">
      <Tile
        title="QR codes in your colours"
        body="Download as SVG or PNG. A code that phones could not read is refused before you print it."
        className="md:col-span-3"
      >
        <div className="flex w-full items-end justify-center gap-4 sm:gap-6">
          {CODES.map((design, index) => (
            // eslint-disable-next-line @next/next/no-img-element -- drawn here, as a data address
            <img
              key={design.fg}
              src={qrDataUri(`${siteUrl}/menu`, design)}
              alt=""
              className={cn("w-[28%] max-w-36 rounded-lg border", index === 1 && "mb-6")}
              style={arrive(index * 0.14, 0.45 + index * 0.14, { y: "2.5rem" })}
            />
          ))}
        </div>
      </Tile>
      <Tile
        title="One link, the right page for each person"
        body="Send people somewhere different by device or country, or split them between two pages to see which does better."
        className="md:col-span-3"
      >
        <dl className="w-full divide-y border-y text-[0.95rem]">
          {ROUTES.map(({ icon: Icon, when, then }, index) => (
            <div key={when} className="flex items-center gap-3 py-2.5">
              <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <dt className="flex-1">{when}</dt>
              <dd
                className="font-medium"
                style={arrive(0.1 + index * 0.13, 0.45 + index * 0.13, { x: "-2.5rem" })}
              >
                {then}
              </dd>
            </div>
          ))}
        </dl>
      </Tile>
      <Tile
        title="Links with limits"
        body="A password, an end date or a number of visits. A page that shows where the link goes first, if you want one."
        className="md:col-span-2"
      >
        <div className="w-full space-y-2.5 text-sm">
          <p className="flex items-center gap-2.5 rounded-lg border bg-background px-3 py-2.5">
            <Lock className="size-4 text-muted-foreground" aria-hidden />
            <span className="tracking-[0.2em]" aria-hidden>
              ••••••••
            </span>
            <span className="sr-only">A password</span>
          </p>
          <p className="flex items-center justify-between rounded-lg border bg-background px-3 py-2.5">
            <span>Ends</span>
            <span className="font-medium">31 May, 18:00</span>
          </p>
          <p className="flex items-center justify-between rounded-lg border bg-background px-3 py-2.5">
            <span>Visits</span>
            <span className="font-medium tabular-nums">
              <RollingNumber value={48} from={0} to={0.8} /> of 100
            </span>
          </p>
        </div>
      </Tile>
      <Tile
        title="Work as a team"
        body="Shared workspaces with owners, editors and viewers, folders, tags and a weekly report by email."
        className="md:col-span-2"
      >
        <ul className="w-full space-y-3 text-sm">
          {[
            { name: "You", role: "Owner", tone: "bg-stage text-stage-foreground" },
            { name: "Teammate", role: "Editor", tone: "bg-accent text-accent-foreground" },
            { name: "Client", role: "Viewer", tone: "bg-secondary text-secondary-foreground" },
          ].map((person, index) => (
            <li
              key={person.name}
              className="flex items-center gap-3"
              style={arrive(index * 0.16, 0.4 + index * 0.16, { x: "-1.25rem" })}
            >
              <span
                aria-hidden
                className={cn(
                  "grid size-9 place-items-center rounded-lg font-display text-base",
                  person.tone,
                )}
              >
                {person.name[0]}
              </span>
              <span className="flex-1 font-medium">{person.name}</span>
              <span className="text-muted-foreground">{person.role}</span>
            </li>
          ))}
        </ul>
      </Tile>
      <Tile
        title="For your own code"
        body="A REST API with keys, and every link and click can be exported. The source is open, under the MIT licence."
        className="md:col-span-2"
      >
        <pre className="w-full overflow-x-auto rounded-lg bg-ink p-4 font-mono text-[0.8rem] leading-relaxed text-ink-foreground">
          <code className="block" style={{ clipPath: `inset(0 0 calc((1 - ${eased(0, 0.8)}) * 100%) 0)` }}>
            {`POST /api/v1/links

{
  "url": "https://…",
  "code": "spring"
}`}
          </code>
        </pre>
      </Tile>
    </ul>
  );
}
