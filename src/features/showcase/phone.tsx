import type { CSSProperties, ReactNode } from "react";
import { BioPageLayout } from "@/features/bio/components/bio-page-layout";
import { cn } from "@/lib/utils";
import type { BioPageDto } from "@/server/services/bio.service";

/** The size the screen inside is laid out at: a small phone, so text stays readable when the whole thing is drawn small. */
const SCREEN = { width: 340, height: 690 };

/** A phone, at any width, showing its content at the proportions of a real screen. */
export function PhoneFrame({
  width = 280,
  children,
  className,
  style,
}: {
  /** In CSS pixels, with the frame. */
  width?: number;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  const edge = width * 0.03;
  const zoom = (width - edge * 2) / SCREEN.width;
  return (
    <div
      className={cn("relative shrink-0 bg-[#111312]", className)}
      style={{
        width,
        padding: edge,
        borderRadius: width * 0.155,
        boxShadow: `inset 0 0 0 ${Math.max(1, width * 0.006)}px #3a3f3c, 0 ${width * 0.06}px ${width * 0.12}px ${-width * 0.06}px rgb(0 0 0 / 0.45)`,
        ...style,
      }}
    >
      <div className="relative overflow-hidden" style={{ borderRadius: width * 0.128 }}>
        <div className="overflow-hidden" style={{ width: SCREEN.width, height: SCREEN.height, zoom }}>
          {children}
        </div>
        <span
          aria-hidden
          className="absolute left-1/2 -translate-x-1/2 rounded-full bg-black"
          style={{ top: width * 0.028, width: width * 0.27, height: width * 0.075 }}
        />
      </div>
    </div>
  );
}

/** A bio page on a phone. Nothing in it can be pressed. */
export function BioPhone({
  page,
  width,
  className,
  style,
}: {
  page: BioPageDto;
  width?: number;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <PhoneFrame width={width} className={className} style={style}>
      <div className="h-full [&>div]:min-h-full [&>div]:pt-14">
        <BioPageLayout page={page} preview />
      </div>
    </PhoneFrame>
  );
}
