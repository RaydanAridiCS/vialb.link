import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Picture } from "@/features/guides/components/guide";
import { Closing, PageHero, WIDTH } from "@/features/marketing/components/page-parts";
import { visitor } from "@/features/marketing/visitor";
import { BioPhone } from "@/features/showcase/phone";
import { QrCard } from "@/features/showcase/qr-card";
import { YOUR_PAGE, SAMPLE_PAGES } from "@/features/showcase/sample-pages";
import { pageMetadata } from "@/lib/page-metadata";
import { publicPage, type PublicPath } from "@/lib/public-pages";
import { cn } from "@/lib/utils";

export const metadata: Metadata = pageMetadata("/guides");

const sample = (handle: string) => SAMPLE_PAGES.find((page) => page.handle === handle) ?? YOUR_PAGE;

export default async function GuidesPage() {
  const { signedIn, siteUrl, host } = await visitor();
  const guides: { path: PublicPath; picture: ReactNode }[] = [
    { path: "/guides/instagram-bio-link", picture: <BioPhone page={YOUR_PAGE} width={228} /> },
    { path: "/guides/tiktok-bio-link", picture: <BioPhone page={sample("yourchannel")} width={228} /> },
    { path: "/guides/move-from-linktree", picture: <BioPhone page={sample("yourshop")} width={228} /> },
    {
      path: "/guides/qr-code-menu",
      picture: (
        <QrCard
          value={`${siteUrl}/our-menu`}
          title="Today's menu"
          note={`${host}/our-menu`}
          width={196}
          className="rotate-3"
        />
      ),
    },
  ];
  return (
    <>
      <PageHero
        title="Small jobs, step by step"
        lead="Where to tap, what to type and what usually goes wrong. Each guide starts with the steps."
      />
      <section className={cn(WIDTH, "mt-10 sm:mt-14")} aria-label="Guides">
        <ul className="grid gap-x-6 gap-y-12 sm:grid-cols-2">
          {guides.map(({ path, picture }) => {
            const { title, description } = publicPage(path);
            return (
              <li key={path}>
                <Link
                  href={path}
                  className="group block rounded-2xl outline-none focus-visible:ring-4 focus-visible:ring-ring/25"
                >
                  <div aria-hidden>
                    <Picture className="h-72">
                      <div className="transition-transform duration-300 group-hover:-translate-y-2 motion-reduce:transition-none">
                        {picture}
                      </div>
                    </Picture>
                  </div>
                  <h2 className="mt-5 font-display text-2xl text-balance transition-colors group-hover:text-primary sm:text-3xl">
                    {title}
                  </h2>
                  <p className="mt-2 max-w-prose leading-relaxed text-muted-foreground">{description}</p>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
      <Closing
        title="Enough reading"
        body="Make your first link or page. It takes about as long as one of these guides."
        signedIn={signedIn}
      />
    </>
  );
}
