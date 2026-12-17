import type { ReactNode } from "react";
import { AbsoluteFill, continueRender, delayRender } from "remotion";
import { cn } from "@/lib/utils";

export type Theme = "light" | "dark";

/** No picture is taken before the fonts are there: a frame in a fallback font would flash in the video. */
const fonts = delayRender("Loading fonts");
void Promise.all(
  [
    '600 100px "Bricolage Grotesque Variable"',
    '400 40px "Figtree Variable"',
    '400 40px "Geist Mono Variable"',
  ].map((font) => document.fonts.load(font)),
).then(() => continueRender(fonts));

/** The whole picture, on paper or on the green stage. */
export function Canvas({
  theme,
  surface = "paper",
  children,
}: {
  theme: Theme;
  surface?: "paper" | "stage";
  children: ReactNode;
}) {
  return (
    <AbsoluteFill className={cn(theme === "dark" && "dark")}>
      <AbsoluteFill
        className={cn(
          "isolate overflow-hidden font-sans",
          surface === "stage" ? "bg-stage text-stage-foreground" : "bg-background text-foreground",
        )}
      >
        {children}
      </AbsoluteFill>
    </AbsoluteFill>
  );
}
