import { BRAND_COLORS, LOGO_ON, MARK, WORDMARK } from "@/lib/brand";
import type { Theme } from "./canvas";

/** The wordmark. `draw` from 0 to 1: the first stroke comes up, the slash comes down, then the letters follow. */
export function Wordmark({
  theme,
  on = "paper",
  width,
  draw = 1,
}: {
  theme: Theme;
  on?: "paper" | "stage";
  width: number;
  draw?: number;
}) {
  const colors = on === "stage" ? LOGO_ON.forest : LOGO_ON[theme];
  const part = (from: number, to: number) => {
    const t = Math.min(1, Math.max(0, (draw - from) / (to - from)));
    return 1 - Math.pow(1 - t, 3);
  };
  const stroke = part(0, 0.4);
  const slash = part(0.15, 0.6);
  const letters = part(0.5, 1);
  return (
    <svg
      viewBox={WORDMARK.viewBox}
      width={width}
      height={(width * WORDMARK.height) / WORDMARK.width}
      role="img"
      aria-label="Vialb"
      className="block"
      style={{ overflow: "visible" }}
    >
      <clipPath id="strokes">
        <rect x="0" y="5" width="32" height="22" />
      </clipPath>
      <clipPath id="letters">
        <rect x="31.5" y="0" width={48 * letters} height="32" />
      </clipPath>
      <g clipPath="url(#strokes)">
        <path
          d={MARK.stroke}
          fill={colors.ink}
          transform={`translate(${(1 - stroke) * 9} ${(1 - stroke) * 23})`}
        />
        <path
          d={MARK.slash}
          fill={colors.slash}
          transform={`translate(${(1 - slash) * 9} ${(slash - 1) * 23})`}
        />
      </g>
      <path d={WORDMARK.letters} fill={colors.ink} clipPath="url(#letters)" />
    </svg>
  );
}

/** For the middle of a QR code. */
export const LOGO_FOR_QR = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 36 36" width="360" height="360"><rect x="-2" y="-2" width="36" height="36" fill="#ffffff"/><path fill="${BRAND_COLORS.forest}" d="${MARK.stroke}"/><path fill="${BRAND_COLORS.green}" d="${MARK.slash}"/></svg>`,
)}`;
