import type { CSSProperties } from "react";
import { BioPhone } from "@/features/showcase/phone";
import { SAMPLE_PAGES } from "@/features/showcase/sample-pages";
import { Scene } from "./scene";

/** Held like cards in a hand around the phone at `--mid`, until `--fan` is 1 and each is in its own place. */
function fanned(index: number): CSSProperties {
  const away = `(${index} - var(--mid, 0))`;
  const held = "(1 - var(--fan))";
  return {
    transform: [
      `translate(calc(${away} * -9.5rem * ${held}), calc(max(${away}, -1 * ${away}) * 0.9rem * ${held}))`,
      `rotate(calc(${away} * 4.5deg * ${held}))`,
    ].join(" "),
  };
}

/** A row of example pages that runs off both edges of the window and snaps from phone to phone. */
export function LooksWall({ host }: { host: string }) {
  return (
    <div
      className="-mt-8 snap-x snap-mandatory [scrollbar-width:thin] overflow-x-auto overflow-y-hidden pt-8 pb-6 outline-none focus-visible:ring-4 focus-visible:ring-ring/25"
      role="region"
      aria-label="Example bio pages"
      tabIndex={0}
    >
      <Scene
        as="ul"
        follow={{ from: 0.95, to: 0.4 }}
        target="figure"
        property="--fan"
        className="mx-auto flex w-max gap-6 px-[max(1rem,calc((100vw-72rem)/2+1.5rem))] pt-2 [--mid:0] sm:gap-8 md:[--mid:1] xl:[--mid:2]"
      >
        {SAMPLE_PAGES.map((page, index) => (
          <li key={page.handle} className="snap-center">
            <figure style={fanned(index)}>
              <BioPhone page={page} width={244} />
              <figcaption className="mt-4 text-center text-sm text-muted-foreground">
                {host}/@{page.handle}
              </figcaption>
            </figure>
          </li>
        ))}
      </Scene>
    </div>
  );
}
