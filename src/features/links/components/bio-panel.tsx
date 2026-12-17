import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { CopyButton } from "@/components/copy-button";
import { Button } from "@/components/ui/button";
import { previewPage } from "@/features/bio/preview-page";
import { BioPhone } from "@/features/showcase/phone";
import { ShortAddress } from "@/features/showcase/short-address";
import { DEFAULT_BIO_STYLE } from "@/lib/bio-style";
import type { BioEditorDto, BioPageDto } from "@/server/services/bio.service";

/** What the page could be, with the person's own name on it. */
function imagined(name: string): BioPageDto {
  return {
    handle: "yourname",
    displayName: name,
    bio: "A line about what you do.",
    avatarUrl: null,
    backgroundUrl: null,
    theme: "paper",
    style: DEFAULT_BIO_STYLE,
    socials: [],
    showBadge: false,
    blocks: ["Your latest work", "Where to buy it", "Say hello"].map((label) => ({
      kind: "link" as const,
      id: label,
      label,
      href: "#",
      layout: "classic" as const,
      highlight: false,
      imageUrl: null,
    })),
  };
}

/** The person's bio page on a phone, standing on the green stage, with what to do with it next. */
export function BioPanel({ editor, name, siteUrl }: { editor: BioEditorDto; name: string; siteUrl: string }) {
  const { profile, blocks } = editor;
  const host = new URL(siteUrl).host;
  return (
    <section
      aria-labelledby="bio-panel"
      className="on-stage relative flex flex-col overflow-hidden rounded-xl bg-stage text-foreground sm:max-xl:flex-row sm:max-xl:items-stretch"
    >
      <div className="relative z-10 p-5 sm:max-xl:flex-1 sm:max-xl:self-center sm:max-xl:p-8 xl:pb-6">
        <h2 id="bio-panel" className="font-display text-xl leading-tight">
          {profile ? "Your bio page" : "Make your bio page"}
        </h2>
        {profile ? (
          <>
            <p className="mt-1 truncate text-sm text-muted-foreground">
              {profile.isPublished ? (
                <ShortAddress host={host} code={`@${profile.handle}`} className="font-sans tracking-normal" />
              ) : (
                `@${profile.handle} is still a draft. Nobody else can see it.`
              )}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button size="sm" asChild>
                <Link href="/dashboard/bio">{profile.isPublished ? "Edit page" : "Finish it"}</Link>
              </Button>
              {profile.isPublished ? <CopyButton value={profile.pageUrl} label="Copy link" /> : null}
            </div>
          </>
        ) : (
          <>
            <p className="mt-1 text-sm text-muted-foreground">
              One address for all your profiles, with your links behind it.
            </p>
            <Button size="sm" className="mt-4" asChild>
              <Link href="/dashboard/bio">
                Choose your address <ArrowRight className="size-4" aria-hidden />
              </Link>
            </Button>
          </>
        )}
      </div>
      <div className="relative flex h-[22rem] justify-center overflow-hidden sm:max-xl:h-72 sm:max-xl:w-80 sm:max-xl:pt-8 xl:h-auto xl:min-h-80 xl:flex-1">
        <span
          aria-hidden
          className="absolute inset-y-0 left-1/2 w-24 -translate-x-1/2 -skew-x-[21.8deg] bg-stage-band"
        />
        <div className="relative xl:absolute xl:top-0">
          <BioPhone page={profile ? previewPage(profile, blocks) : imagined(name)} width={216} />
        </div>
      </div>
    </section>
  );
}
