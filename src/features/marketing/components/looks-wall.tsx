import { BioPhone } from "@/features/showcase/phone";
import { SAMPLE_PAGES } from "@/features/showcase/sample-pages";

/** A row of example pages that runs off both edges of the window and snaps from phone to phone. */
export function LooksWall({ host }: { host: string }) {
  return (
    <div
      className="snap-x snap-mandatory [scrollbar-width:thin] overflow-x-auto pb-6 outline-none focus-visible:ring-4 focus-visible:ring-ring/25"
      role="region"
      aria-label="Example bio pages"
      tabIndex={0}
    >
      <ul className="mx-auto flex w-max gap-6 px-[max(1rem,calc((100vw-72rem)/2+1.5rem))] pt-2 sm:gap-8">
        {SAMPLE_PAGES.map((page) => (
          <li key={page.handle} className="snap-center">
            <figure>
              <BioPhone page={page} width={244} />
              <figcaption className="mt-4 text-center text-sm text-muted-foreground">
                {host}/@{page.handle}
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </div>
  );
}
