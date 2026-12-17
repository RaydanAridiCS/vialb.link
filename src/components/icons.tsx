import type { SVGProps } from "react";
import { MARK, WORDMARK } from "@/lib/brand";
import { APP_NAME } from "@/lib/constants";

/** GitHub mark (lucide-react dropped brand icons in v1). */
export function GithubIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.7 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  );
}

/** The mark on its own: text colour, and the slash in the theme's green. */
export function LogoMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox={MARK.viewBox} aria-hidden {...props}>
      <path d={MARK.stroke} fill="currentColor" />
      <path d={MARK.slash} className="fill-primary" />
    </svg>
  );
}

/** The name, with the mark as its first letter. Set a height; the width follows. */
export function LogoWordmark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox={WORDMARK.viewBox} role="img" aria-label={APP_NAME} {...props}>
      <path d={MARK.stroke} fill="currentColor" />
      <path d={WORDMARK.letters} fill="currentColor" />
      <path d={MARK.slash} className="fill-primary" />
    </svg>
  );
}
