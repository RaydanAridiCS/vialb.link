import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

/** Type size by title length, so three lines are enough; the same steps the drawn picture uses. */
function titleSize(title: string): string {
  const length = [...title].length;
  return length <= 52 ? "8.67cqw" : length <= 64 ? "7.33cqw" : length <= 78 ? "6.33cqw" : "5.33cqw";
}

/** The picture a link gets when the page behind it has none. The server draws the same one in src/lib/share-card.ts. */
export function LinkCard({
  title,
  note,
  address,
  className,
  style,
}: {
  title: string;
  /** Small line under the title, such as the website behind the link. */
  note: string | null;
  address: string;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div
      className={cn("@container relative aspect-[1200/630] w-full overflow-hidden bg-[#0e3b2e]", className)}
      style={style}
      data-testid="link-card"
    >
      <span
        aria-hidden
        className="absolute inset-y-0 left-[77.5%] w-[20.8%] -translate-x-1/2 -skew-x-[21.8deg] bg-[#15533f]"
      />
      <div className="absolute inset-0 flex flex-col p-[7cqw]" dir="auto">
        <p
          className="-mt-[1.4cqw] line-clamp-3 font-display leading-[1.08] font-bold text-[#f2ede6]"
          style={{ fontSize: titleSize(title) }}
          dir="auto"
        >
          {title}
        </p>
        {note ? <p className="mt-[2cqw] truncate text-[3cqw] font-semibold text-[#b9d3c6]">{note}</p> : null}
        <p
          className="mt-auto truncate text-left text-[3.67cqw] leading-none font-semibold text-[#8fe0bb]"
          dir="ltr"
        >
          {address}
        </p>
      </div>
    </div>
  );
}
