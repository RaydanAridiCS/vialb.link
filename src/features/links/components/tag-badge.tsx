import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/** Greens, blues and rose only (no purple); the same tag always gets the same colour. */
const TAG_HUES = [145, 165, 185, 205, 225, 245, 345] as const;

function hueFor(tag: string): number {
  let hash = 0;
  for (const char of tag) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
  return TAG_HUES[hash % TAG_HUES.length] ?? TAG_HUES[0];
}

export function TagBadge({
  tag,
  className,
  children,
  ...props
}: { tag: string } & React.ComponentProps<typeof Badge>) {
  return (
    <Badge variant="secondary" className={cn("text-foreground/80", className)} {...props}>
      <span
        aria-hidden
        className="size-1.5 rounded-full"
        style={{ backgroundColor: `oklch(0.65 0.14 ${hueFor(tag)})` }}
      />
      {tag}
      {children}
    </Badge>
  );
}
