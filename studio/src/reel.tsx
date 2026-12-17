import { AbsoluteFill, Easing, interpolate, Sequence, useCurrentFrame } from "remotion";
import { LinkPreviewCard } from "@/features/showcase/link-preview-card";
import { BioPhone } from "@/features/showcase/phone";
import { QrCard } from "@/features/showcase/qr-card";
import { ReportCard } from "@/features/showcase/report-card";
import { YOUR_PAGE, SAMPLE_PAGES } from "@/features/showcase/sample-pages";
import { ShortAddress } from "@/features/showcase/short-address";
import { Slash } from "@/features/showcase/stage";
import { Canvas, type Theme } from "./canvas";
import { CODE, HOST, LONG_ADDRESS, PREVIEW, REPORT } from "./content";
import { LOGO_FOR_QR, Wordmark } from "./logo";
import { Headline, SlashWipe, useArrival, useProgress } from "./motion";

export const REEL = { width: 1080, height: 1920, fps: 30, frames: 450 };

export type ReelProps = { theme: Theme };

/** When each scene starts. The one before stays underneath until the slash has passed. */
const AT = { short: 50, share: 100, print: 172, page: 252, report: 324, end: 388 };
const WIPE = 18;

/** Clear of the app's own buttons: 250 px at the top, 340 px at the bottom. */
const TEXT = "absolute inset-x-[72px] top-[270px]";

export function Reel({ theme }: ReelProps) {
  const scene = (from: number, until: number) => ({ from, durationInFrames: until - from + WIPE });
  return (
    <AbsoluteFill>
      <Sequence {...scene(0, AT.short)}>
        <LongLink theme={theme} />
      </Sequence>
      <Sequence {...scene(AT.short, AT.share)}>
        <SlashWipe band="bg-stage-band">
          <ShortLink theme={theme} />
        </SlashWipe>
      </Sequence>
      <Sequence {...scene(AT.share, AT.print)}>
        <SlashWipe band="bg-leaf">
          <Share theme={theme} />
        </SlashWipe>
      </Sequence>
      <Sequence {...scene(AT.print, AT.page)}>
        <SlashWipe band="bg-stage-band">
          <Print theme={theme} />
        </SlashWipe>
      </Sequence>
      <Sequence {...scene(AT.page, AT.report)}>
        <SlashWipe band="bg-leaf">
          <Page theme={theme} />
        </SlashWipe>
      </Sequence>
      <Sequence {...scene(AT.report, AT.end)}>
        <SlashWipe band="bg-stage-band">
          <Report theme={theme} />
        </SlashWipe>
      </Sequence>
      <Sequence from={AT.end}>
        <SlashWipe band="bg-leaf">
          <End theme={theme} />
        </SlashWipe>
      </Sequence>
    </AbsoluteFill>
  );
}

function LongLink({ theme }: ReelProps) {
  const typed = useProgress(0, 40);
  const text = LONG_ADDRESS.slice(0, Math.ceil(LONG_ADDRESS.length * typed));
  return (
    <Canvas theme={theme}>
      <div className={TEXT}>
        {/* Already there in the first picture, which apps show as the cover. */}
        <Headline text="This is a link." from={-30} size={148} />
        <p className="mt-14 font-mono text-[84px] leading-[1.2] break-all text-muted-foreground">
          {text}
          <span className="ml-1 inline-block h-[0.95em] w-[0.5em] translate-y-[0.14em] bg-primary" />
        </p>
      </div>
    </Canvas>
  );
}

function ShortLink({ theme }: ReelProps) {
  const t = useArrival(14, 22);
  return (
    <Canvas theme={theme} surface="stage">
      <Slash className="left-[62%] w-[34%]" />
      <div className={TEXT}>
        <Headline text="So is this." from={6} size={148} />
      </div>
      <div
        className="absolute inset-x-0 top-[860px] text-center"
        style={{ opacity: t, transform: `translateY(${(1 - t) * 80}px)` }}
      >
        <ShortAddress
          host={HOST}
          code={CODE}
          className="text-[148px] leading-none"
          slashClassName="text-leaf"
        />
      </div>
    </Canvas>
  );
}

function Share({ theme }: ReelProps) {
  const card = useArrival(16, 22);
  const answer = useArrival(40, 18);
  return (
    <Canvas theme={theme}>
      <div className={TEXT}>
        <Headline text="It brings its own picture." from={6} />
      </div>
      <div className="absolute inset-x-[72px] top-[690px]">
        <div
          className="ml-auto w-fit"
          style={{
            opacity: card,
            transform: `translateY(${(1 - card) * 160}px) scale(${0.94 + card * 0.06})`,
            transformOrigin: "100% 100%",
          }}
        >
          <LinkPreviewCard
            title={PREVIEW.title}
            host={HOST}
            code={CODE}
            imageUrl={PREVIEW.imageUrl}
            message={PREVIEW.message}
            className="w-[272px] border shadow-lifted"
            style={{ zoom: 3 }}
          />
        </div>
        <p
          className="mt-9 w-fit rounded-[44px] rounded-bl-[12px] bg-primary px-12 py-8 text-[50px] leading-tight font-medium text-primary-foreground"
          style={{ opacity: answer, transform: `translateY(${(1 - answer) * 60}px)` }}
        >
          {PREVIEW.answer}
        </p>
      </div>
    </Canvas>
  );
}

function Print({ theme }: ReelProps) {
  const frame = useCurrentFrame();
  const card = useArrival(12, 24);
  const place = useArrival(30, 16);
  const places = ["Spring menu", "Summer menu"];
  const turn = interpolate(frame, [52, 62], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  return (
    <Canvas theme={theme} surface="stage">
      <Slash className="left-[40%] w-[34%]" />
      <div className={TEXT}>
        <Headline text="Print it once." from={6} />
        <Headline text="Change it any time." from={34} className="text-leaf" />
      </div>
      <div
        className="absolute top-[725px] left-1/2"
        style={{
          opacity: card,
          transform: `translate(-50%, ${(1 - card) * 240}px) rotate(${-9 + card * 5}deg)`,
        }}
      >
        <QrCard
          value={`https://${HOST}`}
          title="Today's menu"
          note={`${HOST}/menu`}
          width={530}
          design={{ ecc: "H", shape: "rounded", logo: LOGO_FOR_QR, fg: "#0e3b2e" }}
          className="shadow-object"
        />
      </div>
      <div
        className="absolute inset-x-0 top-[1490px] flex items-center justify-center gap-6 text-[54px]"
        style={{ opacity: place }}
      >
        <span className="text-stage-foreground/75">opens</span>
        <span className="relative h-[1.3em] overflow-hidden font-display text-[62px]">
          {places.map((name, index) => (
            <span
              key={name}
              className="block h-[1.3em] leading-[1.3]"
              style={{ transform: `translateY(${-turn * 100}%)` }}
              aria-hidden={index !== Math.round(turn)}
            >
              {name}
            </span>
          ))}
        </span>
      </div>
    </Canvas>
  );
}

const PAGES = ["yourshop", "yourchannel"].map(
  (handle) => SAMPLE_PAGES.find((page) => page.handle === handle) ?? YOUR_PAGE,
);

function Page({ theme }: ReelProps) {
  const frame = useCurrentFrame();
  const middle = useArrival(10, 26);
  const sides = useArrival(22, 26);
  // Keeps moving a little, so the picture never stands still.
  const drift = interpolate(frame, [0, 90], [0, -36]);
  return (
    <Canvas theme={theme}>
      <div className={TEXT}>
        <Headline text="One page for everything else." from={6} />
      </div>
      <div className="absolute top-[740px] left-1/2" style={{ transform: `translateY(${drift}px)` }}>
        {PAGES.map((page, index) => {
          const side = index === 0 ? -1 : 1;
          return (
            <div
              key={page.handle}
              className="absolute top-[110px] left-0"
              style={{
                opacity: sides,
                transform: `translateX(-50%) translateX(${side * (120 + sides * 270)}px) rotate(${side * sides * 7}deg)`,
              }}
            >
              <BioPhone page={page} width={460} />
            </div>
          );
        })}
        <div
          className="absolute top-0 left-0"
          style={{ transform: `translate(-50%, ${(1 - middle) * 900}px)` }}
        >
          <BioPhone page={YOUR_PAGE} width={520} />
        </div>
      </div>
    </Canvas>
  );
}

function Report({ theme }: ReelProps) {
  const t = useArrival(10, 22);
  const progress = useProgress(12, 62);
  const counted = useProgress(14, 50);
  return (
    <Canvas theme={theme} surface="stage">
      <Slash className="left-[68%] w-[34%]" />
      <div className={TEXT}>
        <Headline text="And you see who came." from={6} />
      </div>
      <div
        className="absolute inset-x-0 top-[660px] flex flex-col items-center gap-9"
        style={{ transform: `translateY(${(1 - t) * 260}px)`, opacity: t }}
      >
        <ReportCard
          title={<ShortAddress host={HOST} code={CODE} className="text-base" />}
          total={Math.round(REPORT.total * (1 - Math.pow(1 - counted, 3)))}
          period="30 days"
          changePct={counted === 1 ? REPORT.changePct : null}
          values={REPORT.values}
          sources={REPORT.sources}
          className="w-[320px] shadow-object"
          // The card draws itself with the site's own motion, and is enlarged as a whole.
          style={{ zoom: 2.6, "--p": 0.3 + progress * 0.7 } as React.CSSProperties}
        />
        <p className="text-[34px] text-stage-foreground/80">Sample data</p>
      </div>
    </Canvas>
  );
}

function End({ theme }: ReelProps) {
  const draw = useProgress(8, 38);
  const line = useArrival(32, 18);
  return (
    <Canvas theme={theme}>
      <div className="absolute inset-x-0 top-[700px] flex flex-col items-center">
        <Wordmark theme={theme} width={760} draw={draw} />
        <p
          className="mt-20 text-[58px] leading-tight text-muted-foreground"
          style={{ opacity: line, transform: `translateY(${(1 - line) * 40}px)` }}
        >
          Free and open source
        </p>
        <p
          className="mt-5 font-display text-[84px] leading-tight"
          style={{ opacity: line, transform: `translateY(${(1 - line) * 60}px)` }}
        >
          {HOST}
        </p>
      </div>
    </Canvas>
  );
}
