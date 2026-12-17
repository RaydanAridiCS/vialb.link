import type { CSSProperties, ReactNode } from "react";
import { SocialIcon } from "@/features/bio/components/social-icon";
import { LinkMorph } from "@/features/showcase/link-morph";
import { arrive, eased } from "@/features/showcase/motion";
import { qrDataUri } from "@/features/showcase/qr-card";
import { ShortAddress } from "@/features/showcase/short-address";
import { cn } from "@/lib/utils";
import { Scene } from "./scene";

/** How far a panel's edge leans over its full height: the angle of the slash in the logo. */
const LEAN = { "--lean": "8.4rem" } as CSSProperties;

const CUTS = [
  "xl:[clip-path:polygon(0_0,100%_0,calc(100%-var(--lean))_100%,0_100%)]",
  "xl:-ml-[calc(var(--lean)-0.5rem)] xl:[clip-path:polygon(var(--lean)_0,100%_0,calc(100%-var(--lean))_100%,0_100%)]",
  "xl:-ml-[calc(var(--lean)-0.5rem)] xl:[clip-path:polygon(var(--lean)_0,100%_0,100%_100%,0_100%)]",
] as const;

function Step({
  index,
  title,
  body,
  className,
  children,
}: {
  index: 0 | 1 | 2;
  title: string;
  body: string;
  className: string;
  children: ReactNode;
}) {
  const inside = index > 0;
  return (
    <Scene
      as="li"
      // Each a little after the one before it.
      follow={{ from: 0.92 - index * 0.07, to: 0.42 - index * 0.07 }}
      className={cn(
        "flex flex-col justify-between gap-10 p-6 sm:p-8 md:max-xl:flex-row md:max-xl:items-center xl:h-[21rem]",
        CUTS[index],
        className,
      )}
    >
      <div
        className={cn(
          "flex min-h-24 items-center md:max-xl:w-[58%] md:max-xl:shrink-0",
          inside && "xl:pl-[calc(var(--lean)-0.5rem)]",
        )}
      >
        {children}
      </div>
      <div
        className={cn(
          "max-w-[19rem] md:max-xl:max-w-[26rem] xl:min-h-[9.25rem] xl:max-w-[17rem]",
          index === 1 && "xl:max-w-[18.5rem] xl:pl-14",
          index === 2 && "xl:max-w-[21rem] xl:pl-14",
        )}
      >
        <h3 className="font-display text-2xl">
          {index + 1}. {title}
        </h3>
        <p className="mt-2 text-[0.95rem] leading-relaxed opacity-85">{body}</p>
      </div>
    </Scene>
  );
}

const SOURCES = [
  { name: "Instagram", share: 100 },
  { name: "Printed code", share: 62 },
  { name: "Newsletter", share: 34 },
] as const;

export function Steps({ host, siteUrl }: { host: string; siteUrl: string }) {
  return (
    <ol
      className="grid gap-2 overflow-hidden rounded-2xl xl:grid-cols-[calc((100%-var(--lean))/3+var(--lean))_1fr_1fr] xl:gap-0"
      style={LEAN}
    >
      <Step
        index={0}
        title="Make it"
        body="Paste a long address and get a short one. Choose the name yourself, or let one be made."
        className="bg-secondary"
      >
        <LinkMorph
          longUrl="shop.example.com/collections/spring?ref=ig"
          host={host}
          code="spring"
          className="max-w-full"
          longClassName="text-[0.8rem] sm:text-sm xl:text-[0.8rem] xl:text-sm"
          // A self-hosted address can be much longer than vialb.link.
          shortClassName={
            host.length > 12 ? "text-2xl" : "text-4xl sm:text-[2.75rem] lg:text-4xl xl:text-[2.75rem]"
          }
        />
      </Step>
      <Step
        index={1}
        title="Put it out there"
        body="Every link has a QR code for paper. A bio page holds all of them behind one address."
        className="bg-accent text-foreground"
      >
        <div className="flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element -- drawn here, as a data address */}
          <img
            src={qrDataUri(`${siteUrl}/@username`, { fg: "#0E3B2E" })}
            alt=""
            width={96}
            height={96}
            className="size-24 rounded-lg bg-white"
            // Comes out like from a printer.
            style={{ clipPath: `inset(0 0 calc((1 - ${eased(0.1, 0.7)}) * 100%) 0 round 0.5rem)` }}
          />
          <div className="space-y-3">
            <div style={arrive(0.35, 0.75, { x: "-0.75rem" })}>
              <ShortAddress host="" code="@username" className="block text-3xl xl:text-2xl" />
            </div>
            <p className="flex gap-3 text-foreground/80">
              {(["instagram", "tiktok", "youtube", "whatsapp"] as const).map((platform, at) => (
                <span key={platform} style={arrive(0.5 + at * 0.08, 0.76 + at * 0.08, { y: "0.5rem" })}>
                  <SocialIcon platform={platform} className="size-5" />
                </span>
              ))}
            </p>
          </div>
        </div>
      </Step>
      <Step
        index={2}
        title="See what worked"
        body="Clicks by site, place, device and hour. Change where the link goes whenever you need to."
        className="bg-stage text-stage-foreground"
      >
        <ul className="w-full max-w-[17rem] space-y-3 text-sm">
          {SOURCES.map((source, at) => (
            <li key={source.name} className="grid grid-cols-[6.2rem_1fr] items-center gap-3">
              <span>{source.name}</span>
              <span
                className="h-3 origin-left rounded-sm bg-leaf"
                style={{
                  width: `${source.share}%`,
                  transform: `scaleX(calc(${eased(0.15 + at * 0.12, 0.7 + at * 0.12)}))`,
                }}
              />
            </li>
          ))}
        </ul>
      </Step>
    </ol>
  );
}
