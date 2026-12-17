"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { QuickShorten, type QuickShortenProps } from "@/features/links/components/quick-shorten";
import { LinkPreviewCard } from "@/features/showcase/link-preview-card";
import { hostPicture, PICTURES } from "@/features/showcase/pictures";
import { QrCard } from "@/features/showcase/qr-card";
import { hostOf, readTypedUrl } from "@/lib/typed-url";

interface Live {
  /** What is in the box, once it is an address; nothing is sent anywhere before Shorten is pressed. */
  typed: string | null;
  /** The link that was made last. */
  created: string | null;
}

const LiveContext = createContext<[Live, (live: Live) => void]>([{ typed: null, created: null }, () => {}]);

/** Lets the box under the headline redraw the things on the stage. */
export function LiveLink({ children }: { children: ReactNode }) {
  const state = useState<Live>({ typed: null, created: null });
  return <LiveContext value={state}>{children}</LiveContext>;
}

export function HeroShorten(props: Omit<QuickShortenProps, "large" | "onUrlChange" | "onCreated">) {
  const [, setLive] = useContext(LiveContext);
  return (
    <QuickShorten
      {...props}
      large
      onUrlChange={(url) => setLive({ typed: readTypedUrl(url), created: null })}
      onCreated={(shortUrl, destination) => setLive({ typed: destination, created: shortUrl })}
    />
  );
}

const EXAMPLE_TITLE = "See the new batch";

export function LiveQrCard({ siteUrl }: { siteUrl: string }) {
  const [{ typed, created }] = useContext(LiveContext);
  if (created)
    return <Card value={created} title="Your new code" note={created.replace(/^https?:\/\//, "")} />;
  if (typed) return <Card value={typed} title="Scan to open" note={hostOf(typed)} />;
  return (
    <Card value={`${siteUrl}/@username`} title={EXAMPLE_TITLE} note={`${new URL(siteUrl).host}/@username`} />
  );
}

function Card(props: { value: string; title: string; note: string }) {
  return (
    <Swap id={props.title} still={props.title === EXAMPLE_TITLE}>
      <QrCard {...props} width={204} className="drop-shadow-[0_20px_14px_rgb(0_0_0/0.28)]" />
    </Swap>
  );
}

/** A new thing in the same place, put down with a small movement. What was there first simply is there. */
function Swap({ id, still, children }: { id: string; still: boolean; children: ReactNode }) {
  return (
    <div
      key={id}
      className={still ? undefined : "animate-in duration-500 zoom-in-90 fade-in slide-in-from-bottom-6"}
    >
      {children}
    </div>
  );
}

export function LivePreviewCard({ host }: { host: string }) {
  const [{ typed, created }] = useContext(LiveContext);
  if (!typed) {
    return (
      <LinkPreviewCard
        className="shadow-object"
        title="The spring batch is out"
        host={host}
        code="spring"
        imageUrl={PICTURES.vases}
        message="It's here!"
      />
    );
  }
  const site = hostOf(typed);
  return (
    <Swap id={created ? "created" : "typed"} still={false}>
      <LinkPreviewCard
        className="shadow-object"
        title={site}
        host={host}
        code={created ? new URL(created).pathname.slice(1) : "your-name"}
        imageUrl={hostPicture(site)}
        message="Have a look:"
      />
    </Swap>
  );
}
