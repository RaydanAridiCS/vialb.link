import type { ReactNode } from "react";
import { useVideoConfig } from "remotion";
import { BioPhone } from "@/features/showcase/phone";
import { QrCard } from "@/features/showcase/qr-card";
import { ReportCard } from "@/features/showcase/report-card";
import { YOUR_PAGE, SAMPLE_PAGES } from "@/features/showcase/sample-pages";
import { ShortAddress } from "@/features/showcase/short-address";
import { Slash } from "@/features/showcase/stage";
import { Canvas, type Theme } from "./canvas";
import { CODE, HOST, REPORT } from "./content";
import { LOGO_FOR_QR, Wordmark } from "./logo";

export const SIZES = {
  Post: { width: 1080, height: 1350 },
  Story: { width: 1080, height: 1920 },
  Wide: { width: 1200, height: 630 },
} as const;

const sample = (handle: string) => SAMPLE_PAGES.find((page) => page.handle === handle) ?? YOUR_PAGE;

/** Drawn for a field of 1000 x 1000 and scaled as a whole. It may be cut off below, unless it says `whole`. */
const ART: Record<PostArt, { headline: string; note?: string; whole?: boolean; picture: ReactNode }> = {
  Looks: {
    headline: "One link for everything you do",
    picture: (
      <>
        <Lying x={-330} y={190} turn={-7}>
          <BioPhone page={sample("yourchannel")} width={420} />
        </Lying>
        <Lying x={330} y={190} turn={7}>
          <BioPhone page={sample("yourshop")} width={420} />
        </Lying>
        <Lying x={0} y={80}>
          <BioPhone page={YOUR_PAGE} width={480} />
        </Lying>
      </>
    ),
  },
  Print: {
    headline: "Print it once, change it any time",
    picture: (
      <>
        <Lying x={190} y={80} turn={5}>
          <BioPhone page={sample("yourcafe")} width={470} />
        </Lying>
        <Lying x={-180} y={190} turn={-6}>
          <QrCard
            value={`https://${HOST}`}
            title="Today's menu"
            note={`${HOST}/menu`}
            width={440}
            design={{ ecc: "H", shape: "rounded", logo: LOGO_FOR_QR, fg: "#0e3b2e" }}
            className="shadow-object"
          />
        </Lying>
      </>
    ),
  },
  Report: {
    headline: "See which post brought the visit",
    note: "Sample data",
    whole: true,
    picture: (
      <Lying x={0} y={90}>
        <ReportCard
          title={<ShortAddress host={HOST} code={CODE} className="text-base" />}
          total={REPORT.total}
          period="30 days"
          changePct={REPORT.changePct}
          values={REPORT.values}
          sources={REPORT.sources}
          className="w-[320px] shadow-object"
          style={{ zoom: 2.5 }}
        />
      </Lying>
    ),
  },
};

export type PostArt = "Looks" | "Print" | "Report";
export const POST_ARTS: readonly PostArt[] = ["Looks", "Print", "Report"];
export type PostProps = { theme: Theme; art: PostArt; headline?: string };

function Lying({ x, y, turn = 0, children }: { x: number; y: number; turn?: number; children: ReactNode }) {
  return (
    <div
      className="absolute left-1/2"
      style={{ top: y, transform: `translateX(-50%) translateX(${x}px) rotate(${turn}deg)` }}
    >
      {children}
    </div>
  );
}

/** A still picture: the headline on paper, and the thing itself on the green stage. */
export function Post({ theme, art, headline }: PostProps) {
  const { width, height } = useVideoConfig();
  const { picture, note, whole, headline: usual } = ART[art];
  const wide = width > height;
  // The stage fills the right half of a wide picture, and the lower part of a tall one.
  const stage = wide
    ? { left: 560, top: 0, width: width - 560, height }
    : { left: 0, top: height * 0.4, width, height: height * 0.6 };
  const scale = whole
    ? (Math.min(stage.width, stage.height) / 1000) * (wide ? 0.9 : 1)
    : Math.max(wide ? stage.width / 1010 : 1, (stage.height / 1000) * (wide ? 0.8 : 0.9));
  return (
    <Canvas theme={theme}>
      <div
        className="absolute flex flex-col"
        style={
          wide
            ? { left: 60, top: 54, bottom: 54, width: 460 }
            : { inset: "84px 76px auto", height: height * 0.4 - 84 }
        }
      >
        <Wordmark theme={theme} width={wide ? 150 : 216} />
        <h1
          className="my-auto font-display text-balance"
          style={{ fontSize: wide ? 70 : height > 1500 ? 148 : 116, lineHeight: 1 }}
        >
          {headline ?? usual}
        </h1>
        {wide ? <p className="text-[30px] text-muted-foreground">{HOST}</p> : null}
      </div>
      <div className="absolute isolate overflow-hidden bg-stage text-stage-foreground" style={stage}>
        <Slash className="left-1/2 w-[34%]" />
        <div
          className="absolute top-0 left-1/2 h-[1000px] w-[1000px] origin-top"
          style={{ transform: `translateX(-50%) scale(${scale})` }}
        >
          {picture}
        </div>
        {note ? (
          <p
            className="absolute right-8 bottom-6 text-stage-foreground/75"
            style={{ fontSize: wide ? 20 : 26 }}
          >
            {note}
          </p>
        ) : null}
      </div>
    </Canvas>
  );
}
