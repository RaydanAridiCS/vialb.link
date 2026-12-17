import { cn } from "@/lib/utils";
import { clamp01, part, progressStyle } from "./motion";
import { ShortAddress } from "./short-address";

/**
 * A long address becoming a short one. With `progress` the long one is typed, the slash passes over it, and the short
 * one is left; without it, both are shown, one under the other.
 */
export function LinkMorph({
  longUrl,
  host,
  code,
  progress = 1,
  className,
  longClassName,
  shortClassName,
}: {
  longUrl: string;
  host: string;
  code: string;
  progress?: number;
  className?: string;
  longClassName?: string;
  shortClassName?: string;
}) {
  const typed = longUrl.slice(0, Math.ceil(longUrl.length * part(progress, 0, 0.42)));
  const crossed = part(progress, 0.5, 0.72);
  const shown = part(progress, 0.66, 0.9);
  return (
    <div className={cn("min-w-0", className)} style={progressStyle(clamp01(progress))}>
      <p
        className={cn(
          "relative w-fit max-w-full overflow-hidden font-mono text-sm whitespace-nowrap text-muted-foreground",
          longClassName,
        )}
        // Cut at the end rather than wrapped, however long it is.
        style={{ textOverflow: "ellipsis" }}
      >
        {typed || " "}
        <span
          aria-hidden
          className="absolute top-1/2 left-0 h-px w-full origin-left bg-primary"
          style={{ transform: `scaleX(${crossed})` }}
        />
      </p>
      <p className="mt-2" style={{ opacity: shown, transform: `translateY(${(1 - shown) * 0.4}em)` }}>
        <ShortAddress host={host} code={code} className={cn("text-3xl", shortClassName)} />
      </p>
    </div>
  );
}
