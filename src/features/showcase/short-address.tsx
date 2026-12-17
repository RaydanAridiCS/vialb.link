import { cn } from "@/lib/utils";

/**
 * A short address as Vialb writes it: the slash from the logo, in green, between the site and the name. Screen readers
 * and copying get the plain text.
 */
export function ShortAddress({
  host,
  code,
  className,
  slashClassName = "text-primary",
}: {
  host: string;
  code: string;
  className?: string;
  slashClassName?: string;
}) {
  return (
    <span className={cn("font-display whitespace-nowrap", className)}>
      {host}
      <span className={cn("mx-[0.04em]", slashClassName)}>/</span>
      {code}
    </span>
  );
}
