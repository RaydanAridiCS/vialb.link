import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { arrive, depth, eased, progressStyle } from "./motion";

/**
 * The green table everything is shown on, with the slash of the logo behind it. The pieces are passed in, so each can
 * be live, still, or left out; their places depend on how wide the stage is, not on the window.
 */
export function Stage({
  phone,
  qr,
  report,
  preview,
  progress,
  className,
  style,
}: {
  phone: ReactNode;
  qr?: ReactNode;
  report?: ReactNode;
  preview?: ReactNode;
  /** 0 to 1 for a video frame; left out, the stylesheet plays the opening once. */
  progress?: number;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div
      className={cn(
        "@container relative isolate h-[29rem] overflow-hidden rounded-2xl bg-stage text-stage-foreground",
        progress === undefined && "play-in",
        className,
      )}
      style={{ ...progressStyle(progress), ...style }}
    >
      <Slash from={0} to={0.42} className="left-[38%] w-[30%] @2xl:left-1/2 @2xl:w-[24%]" />
      <div className="absolute top-12 left-[37%] -translate-x-1/2 @2xl:top-14 @2xl:left-1/2">
        <div style={{ ...arrive(0.08, 0.5, { y: "9rem" }), ...depth(26, -5) }}>{phone}</div>
      </div>
      {preview ? (
        <div className="absolute top-10 left-[3.5%] hidden w-60 @5xl:block">
          <div style={{ ...arrive(0.42, 0.72, { x: "-3rem", y: "1rem" }), ...depth(-34, 9) }}>{preview}</div>
        </div>
      ) : null}
      {qr ? (
        <div className="absolute right-[5%] bottom-7 [zoom:0.74] @2xl:right-auto @2xl:bottom-10 @2xl:left-[4%] @2xl:[zoom:0.9] @5xl:bottom-9 @5xl:left-[17%] @5xl:[zoom:1]">
          <div style={{ ...arrive(0.26, 0.6, { y: "6rem", rotate: -4 }), ...depth(-62, 15) }}>{qr}</div>
        </div>
      ) : null}
      {report ? (
        <div className="absolute top-1/2 right-[4%] hidden w-[21rem] -translate-y-1/2 @2xl:block @2xl:[zoom:0.72] @4xl:[zoom:0.9] @5xl:[zoom:1]">
          <div style={{ ...arrive(0.32, 0.66, { x: "4rem" }), ...depth(-22, 7) }}>{report}</div>
        </div>
      ) : null}
    </div>
  );
}

/** The logo's slash as a broad band, drawn from the bottom up. */
export function Slash({ from = 0, to = 0.5, className }: { from?: number; to?: number; className?: string }) {
  return (
    <div
      aria-hidden
      className={cn("absolute inset-y-0 -z-10 -translate-x-1/2 -skew-x-[21.8deg] bg-stage-band", className)}
      style={{ clipPath: `inset(calc((1 - ${eased(from, to)}) * 100%) 0 0 0)` }}
    />
  );
}
