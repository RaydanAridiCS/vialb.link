import { formatNumber } from "@/lib/format";
import { eased } from "./motion";

/** Lines of digits are this far apart, so nothing of the next one shows. */
const LINE = 1.15;

/** A number whose digits roll into place, the later ones further, like the counter in an old car. */
export function RollingNumber({
  value,
  from = 0.2,
  to = 0.85,
}: {
  value: number;
  from?: number;
  to?: number;
}) {
  const text = formatNumber(value);
  let place = 0;
  return (
    <>
      <span className="sr-only">{text}</span>
      <span
        aria-hidden
        className="inline-flex"
        style={{ lineHeight: LINE, marginBlock: `${(1 - LINE) / 2}em` }}
      >
        {[...text].map((char, index) => {
          if (!/\d/.test(char)) return <span key={index}>{char}</span>;
          const turns = place++;
          const lines = turns * 10 + Number(char);
          return (
            <span key={index} className="relative inline-block overflow-hidden">
              <span className="invisible">{char}</span>
              <span
                className="absolute inset-x-0 top-0 text-center whitespace-pre"
                style={{ transform: `translateY(calc(${eased(from, to)} * ${-lines * LINE}em))` }}
              >
                {Array.from({ length: lines + 1 }, (_, line) => line % 10).join("\n")}
              </span>
            </span>
          );
        })}
      </span>
    </>
  );
}
