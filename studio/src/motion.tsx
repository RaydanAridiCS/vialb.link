import type { ReactNode } from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { cn } from "@/lib/utils";

/** How far the logo's slash leans to the right, per pixel of height. */
const LEAN = 0.4;

/** 0 to 1 between two frames, for the `progress` of the site's components. */
export function useProgress(from: number, to: number): number {
  return interpolate(useCurrentFrame(), [from, to], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
}

/** 0 to 1 from a frame on, quick and without bouncing. */
export function useArrival(from: number, frames = 20): number {
  const { fps } = useVideoConfig();
  return spring({ frame: useCurrentFrame() - from, fps, config: { damping: 200 }, durationInFrames: frames });
}

/**
 * The slash of the logo crosses the picture and leaves the next scene behind it. The only way one scene becomes the
 * next.
 */
export function SlashWipe({
  from = 0,
  frames = 18,
  band,
  children,
}: {
  from?: number;
  frames?: number;
  /** Colour class of the slash itself. */
  band: string;
  children: ReactNode;
}) {
  const { width, height } = useVideoConfig();
  const t = interpolate(useCurrentFrame(), [from, from + frames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.6, 0, 0.25, 1),
  });
  if (t <= 0) return null;
  if (t >= 1) return <AbsoluteFill>{children}</AbsoluteFill>;
  const lean = height * LEAN;
  const wide = width * 0.36;
  const x = interpolate(t, [0, 1], [-lean / 2 - wide, width + lean / 2]);
  const top = x + lean / 2;
  const bottom = x - lean / 2;
  const far = -lean - wide * 2;
  return (
    <>
      <AbsoluteFill
        style={{ clipPath: `polygon(${far}px 0, ${top}px 0, ${bottom}px ${height}px, ${far}px ${height}px)` }}
      >
        {children}
      </AbsoluteFill>
      <AbsoluteFill
        className={band}
        style={{
          clipPath: `polygon(${top - 1}px 0, ${top + wide}px 0, ${bottom + wide}px ${height}px, ${bottom - 1}px ${height}px)`,
        }}
      />
    </>
  );
}

/** Large type whose words come up one after the other. */
export function Headline({
  text,
  from = 0,
  size = 136,
  className,
}: {
  text: string;
  from?: number;
  size?: number;
  className?: string;
}) {
  return (
    <h1 className={cn("font-display text-balance", className)} style={{ fontSize: size, lineHeight: 1 }}>
      {text.split(" ").map((word, index) => (
        // The same word can come twice; its place in the line is what tells them apart.
        <span key={`${index}-${word}`}>
          {index > 0 ? " " : null}
          <Word from={from + index * 2.5}>{word}</Word>
        </span>
      ))}
    </h1>
  );
}

function Word({ from, children }: { from: number; children: string }) {
  const t = useArrival(from, 18);
  return (
    // Room below the line, or the tails of g and p would be cut off.
    <span className="-mb-[0.2em] inline-block overflow-hidden pr-[0.04em] pb-[0.2em] align-top">
      <span className="inline-block" style={{ transform: `translateY(${(1 - t) * 120}%)` }}>
        {children}
      </span>
    </span>
  );
}
