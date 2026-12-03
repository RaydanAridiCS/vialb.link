import { ChevronDown, Download } from "lucide-react";
import type { CSSProperties } from "react";
import type { Palette } from "@/lib/palettes";
import { cn } from "@/lib/utils";
import type { BioPublicBlock } from "@/lib/bio-blocks";
import { EmbedBlock } from "./embed-block";

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--bio-ring)";

/** Everything on a bio page under the name and the bio. With `inert`, nothing in it can be followed. */
export function BioBlocksView({
  blocks,
  palette,
  inert,
}: {
  blocks: readonly BioPublicBlock[];
  palette: Palette;
  inert: boolean;
}) {
  return (
    <ul className="mt-7 flex w-full flex-col gap-3">
      {blocks.map((block) => (
        <li key={block.id} className={block.kind === "heading" ? "mt-4 first:mt-0" : undefined}>
          <Block block={block} palette={palette} inert={inert} />
        </li>
      ))}
    </ul>
  );
}

function Block({ block, palette, inert }: { block: BioPublicBlock; palette: Palette; inert: boolean }) {
  const filled: CSSProperties = { background: palette.button, color: palette.buttonFg };
  const outlined: CSSProperties = { boxShadow: `inset 0 0 0 1px ${palette.muted}` };
  // Inside the editor's preview these are not headings of the page around it.
  const Heading = inert ? "p" : "h2";

  switch (block.kind) {
    case "link":
      return <LinkBlock block={block} palette={palette} inert={inert} />;

    case "heading":
      return (
        <Heading className="text-lg font-semibold" dir="auto">
          {block.label}
        </Heading>
      );

    case "text":
      return (
        <div className="text-[0.95rem] leading-relaxed">
          {block.label ? (
            <Heading className="font-semibold" dir="auto">
              {block.label}
            </Heading>
          ) : null}
          <p className="whitespace-pre-line" dir="auto">
            {block.text}
          </p>
        </div>
      );

    case "embed":
      return (
        <EmbedBlock
          embed={block.embed}
          label={block.label}
          inert={inert}
          className={cn("overflow-hidden rounded-lg", FOCUS)}
          style={filled}
        />
      );

    case "faq":
      return (
        <div className="rounded-lg py-1 text-start" style={outlined}>
          {block.label ? (
            <Heading className="px-4 pt-3 font-semibold" dir="auto">
              {block.label}
            </Heading>
          ) : null}
          {block.items.map((item, index) => (
            <details key={index} className="group px-4 py-3">
              <summary
                className={cn(
                  "flex cursor-pointer list-none items-center justify-between gap-3 font-medium [&::-webkit-details-marker]:hidden",
                  FOCUS,
                )}
              >
                <span dir="auto">{item.question}</span>
                <ChevronDown
                  className="size-4 shrink-0 transition-transform group-open:rotate-180"
                  aria-hidden
                />
              </summary>
              <p className="mt-2 text-[0.95rem] leading-relaxed whitespace-pre-line" dir="auto">
                {item.answer}
              </p>
            </details>
          ))}
        </div>
      );

    case "contact":
      return <ContactBlock block={block} palette={palette} inert={inert} />;
  }
}

function ContactBlock({
  block,
  palette,
  inert,
}: {
  block: Extract<BioPublicBlock, { kind: "contact" }>;
  palette: Palette;
  inert: boolean;
}) {
  const { contact } = block;
  const role = [contact.jobTitle, contact.organization].filter(Boolean).join(", ");
  const rows: { text: string; href: string }[] = [];
  if (contact.phone) {
    rows.push({ text: contact.phone, href: `tel:${contact.phone.replace(/[^+0-9]/g, "")}` });
  }
  if (contact.email) rows.push({ text: contact.email, href: `mailto:${contact.email}` });
  if (contact.website) {
    rows.push({
      text: contact.website.replace(/^https?:\/\//, "").replace(/\/$/, ""),
      href: contact.website,
    });
  }
  const saveStyle: CSSProperties = { background: palette.button, color: palette.buttonFg };
  const saveClass = cn(
    "mt-3 inline-flex items-center gap-2 rounded-md px-4 py-2.5 text-sm font-medium",
    FOCUS,
  );
  const save = (
    <>
      <Download className="size-4" aria-hidden />
      <span dir="auto">{block.label}</span>
    </>
  );
  return (
    <div className="rounded-lg p-4 text-start" style={{ boxShadow: `inset 0 0 0 1px ${palette.muted}` }}>
      <p className="font-semibold" dir="auto">
        {contact.name}
      </p>
      {role ? (
        <p className="text-sm" style={{ color: palette.muted }} dir="auto">
          {role}
        </p>
      ) : null}
      {rows.length > 0 ? (
        <ul className="mt-2 space-y-1 text-sm">
          {rows.map((row) => (
            <li key={row.href} className="break-all">
              {inert ? (
                <span className="underline underline-offset-4">{row.text}</span>
              ) : (
                <a
                  href={row.href}
                  rel="noopener noreferrer nofollow ugc"
                  className={cn("underline underline-offset-4", FOCUS)}
                >
                  {row.text}
                </a>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      {inert ? (
        <span className={saveClass} style={saveStyle}>
          {save}
        </span>
      ) : (
        <a href={block.href} download className={saveClass} style={saveStyle}>
          {save}
        </a>
      )}
    </div>
  );
}

function LinkBlock({
  block,
  palette,
  inert,
}: {
  block: Extract<BioPublicBlock, { kind: "link" }>;
  palette: Palette;
  inert: boolean;
}) {
  const featured = block.layout === "featured" && block.imageUrl !== null;
  const style: CSSProperties = block.highlight
    ? { background: palette.accent, color: palette.bg }
    : { background: palette.button, color: palette.buttonFg };
  const className = cn(
    "relative block w-full overflow-hidden rounded-lg font-medium transition-opacity hover:opacity-90",
    !featured && "py-3.5",
    !featured && (block.imageUrl ? "px-16" : "px-5"),
    FOCUS,
  );
  const content = (
    <>
      {block.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- already a small file, served by this site
        <img
          src={block.imageUrl}
          alt=""
          loading="lazy"
          decoding="async"
          className={
            featured
              ? "aspect-video w-full object-cover"
              : "absolute start-2 top-1/2 size-9 -translate-y-1/2 rounded-md object-cover"
          }
        />
      ) : null}
      <span className={cn("block break-words", featured && "px-5 py-3.5")} dir="auto">
        {block.label}
      </span>
    </>
  );
  return inert ? (
    <span className={className} style={style}>
      {content}
    </span>
  ) : (
    <a href={block.href} rel="nofollow" className={className} style={style}>
      {content}
    </a>
  );
}
