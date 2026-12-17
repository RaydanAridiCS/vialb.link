import type { CSSProperties } from "react";
import type { QrDesign } from "@/lib/qr-options";
import { composeQrSvg } from "@/lib/qr-svg";
import { cn } from "@/lib/utils";

const DEFAULT_DESIGN: QrDesign = { fg: "#12201B", bg: "#FFFFFF", ecc: "M", frame: "none", frameText: null };

export function qrDataUri(value: string, design: Partial<QrDesign> = {}): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(composeQrSvg(value, { ...DEFAULT_DESIGN, ...design }))}`;
}

/** A printed card, the way a QR code lies on a counter or a table. The code is real and scans. */
export function QrCard({
  value,
  title,
  note,
  width = 220,
  design,
  className,
  style,
}: {
  value: string;
  title: string;
  note?: string;
  width?: number;
  design?: Partial<QrDesign>;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <figure
      className={cn("bg-white text-[#12201b]", className)}
      style={{
        width,
        padding: width * 0.085,
        paddingBottom: width * 0.1,
        borderRadius: width * 0.06,
        ...style,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- drawn here, as a data address */}
      <img src={qrDataUri(value, design)} alt={`QR code for ${value}`} className="block w-full" />
      <figcaption style={{ marginTop: width * 0.05 }}>
        <span className="block truncate font-display leading-[1.15]" style={{ fontSize: width * 0.1 }}>
          {title}
        </span>
        {note ? (
          <span
            className="block truncate text-[#5c6a63]"
            style={{ fontSize: width * 0.062, marginTop: width * 0.015 }}
          >
            {note}
          </span>
        ) : null}
      </figcaption>
    </figure>
  );
}
