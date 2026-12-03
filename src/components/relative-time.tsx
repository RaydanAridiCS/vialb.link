import { formatDateTime, formatRelative } from "@/lib/format";

/**
 * "14 seconds ago". The text can tick over between the server render and hydration, and React answers a
 * text mismatch by rebuilding the page, which wipes whatever the visitor has typed. Always render relative
 * times through this component.
 */
export function RelativeTime({ value, className }: { value: string | Date; className?: string }) {
  const iso = typeof value === "string" ? value : value.toISOString();
  return (
    <time
      dateTime={iso}
      title={`${formatDateTime(value)} UTC`}
      className={className}
      suppressHydrationWarning
    >
      {formatRelative(value)}
    </time>
  );
}
