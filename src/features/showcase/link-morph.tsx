import { cn } from "@/lib/utils";
import { eased, progressStyle, steady } from "./motion";
import { ShortAddress } from "./short-address";

/**
 * A long address becoming a short one: the long one is typed, the slash passes over it, and the short one is left.
 * Without motion both are shown, one under the other.
 */
export function LinkMorph({
  longUrl,
  host,
  code,
  progress,
  className,
  longClassName,
  shortClassName,
}: {
  longUrl: string;
  host: string;
  code: string;
  /** 0 to 1 for a video frame; left out, it follows whatever moves `--p` around it. */
  progress?: number;
  className?: string;
  longClassName?: string;
  shortClassName?: string;
}) {
  const typed = steady(0, 0.42);
  const shown = eased(0.66, 0.95);
  return (
    <div className={cn("min-w-0", className)} style={progressStyle(progress)}>
      <div className={cn("relative w-fit max-w-full font-mono text-sm text-muted-foreground", longClassName)}>
        {/* Cut at the end rather than wrapped, however long it is. */}
        <p className="truncate" style={{ clipPath: `inset(0 calc((1 - ${typed}) * 100%) 0 0)` }}>
          {longUrl}
        </p>
        <span
          aria-hidden
          className="absolute inset-0 border-l-2 border-primary"
          // Only there while typing: not before the first letter, not after the last.
          style={{
            transform: `translateX(calc(${typed} * 100%))`,
            opacity: `min(${typed} * 60, (1 - ${typed}) * 60)`,
          }}
        />
        <span
          aria-hidden
          className="absolute top-1/2 left-0 h-px w-full origin-left bg-primary"
          style={{ transform: `scaleX(calc(${eased(0.48, 0.74)}))` }}
        />
      </div>
      <p
        className="mt-2"
        style={{ opacity: `calc(${shown})`, transform: `translateY(calc((1 - ${shown}) * 0.5em))` }}
      >
        <ShortAddress host={host} code={code} className={cn("text-3xl", shortClassName)} />
      </p>
    </div>
  );
}
