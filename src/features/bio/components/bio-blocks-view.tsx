import { ChevronDown, Download } from "lucide-react";
import type { ComponentType, CSSProperties } from "react";
import { cn } from "@/lib/utils";
import type { BioPublicBlock } from "@/lib/bio-blocks";
import type { BioLook } from "@/lib/bio-style";
import { EmbedBlock } from "./embed-block";
import { SignupPreview, type SignupBlockProps, type SignupCaptcha } from "./signup-preview";

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--bio-ring)";

/** The fill, border and corners of anything that can be pressed. */
export function buttonStyle(
  look: BioLook,
  { shadow = true, highlight = false }: { shadow?: boolean; highlight?: boolean } = {},
): CSSProperties {
  const filled = highlight
    ? { background: look.accent, color: look.accentFg }
    : { background: look.button, color: look.buttonFg };
  if (look.buttons === "outline" && !highlight) {
    return { color: look.fg, border: `2px solid ${look.fg}` };
  }
  if (look.buttons === "shadow" && shadow)
    return { ...filled, boxShadow: `4px 4px 0 0 ${highlight ? look.fg : look.shadow}` };
  return filled;
}

export type SignupForm = ComponentType<SignupBlockProps>;

/** Everything on a bio page under the name and the bio. With `inert`, nothing in it can be followed. */
export function BioBlocksView({
  blocks,
  look,
  inert,
  captcha = null,
  Signup,
}: {
  blocks: readonly BioPublicBlock[];
  look: BioLook;
  inert: boolean;
  captcha?: SignupCaptcha | null;
  Signup?: SignupForm;
}) {
  return (
    <ul className="mt-7 flex w-full flex-col gap-3">
      {blocks.map((block) => (
        <li key={block.id} className={block.kind === "heading" ? "mt-4 first:mt-0" : undefined}>
          <Block block={block} look={look} inert={inert} captcha={captcha} Signup={Signup} />
        </li>
      ))}
    </ul>
  );
}

function Block({
  block,
  look,
  inert,
  captcha,
  Signup,
}: {
  block: BioPublicBlock;
  look: BioLook;
  inert: boolean;
  captcha: SignupCaptcha | null;
  Signup?: SignupForm;
}) {
  // Inside the editor's preview these are not headings of the page around it.
  const Heading = inert ? "p" : "h2";

  switch (block.kind) {
    case "link":
      return <LinkBlock block={block} look={look} inert={inert} />;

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
          className={cn("overflow-hidden", FOCUS)}
          radius={look.radius}
          style={buttonStyle(look)}
        />
      );

    case "signup": {
      const parts = {
        block,
        look,
        boxStyle: boxStyle(look),
        buttonStyle: { ...buttonStyle(look), borderRadius: look.radius },
      };
      return inert || !Signup ? (
        <SignupPreview {...parts} />
      ) : (
        <Signup {...parts} captcha={captcha} focusClass={FOCUS} />
      );
    }

    case "faq":
      return (
        <div className="py-1 text-start" style={boxStyle(look)}>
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
      return <ContactBlock block={block} look={look} inert={inert} />;
  }
}

function boxStyle(look: BioLook): CSSProperties {
  return { boxShadow: `inset 0 0 0 1px ${look.muted}`, borderRadius: look.radius };
}

function ContactBlock({
  block,
  look,
  inert,
}: {
  block: Extract<BioPublicBlock, { kind: "contact" }>;
  look: BioLook;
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
  const saveStyle: CSSProperties = { ...buttonStyle(look, { shadow: false }), borderRadius: look.radius };
  const saveClass = cn("mt-3 inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium", FOCUS);
  const save = (
    <>
      <Download className="size-4" aria-hidden />
      <span dir="auto">{block.label}</span>
    </>
  );
  return (
    <div className="p-4 text-start" style={boxStyle(look)}>
      <p className="font-semibold" dir="auto">
        {contact.name}
      </p>
      {role ? (
        <p className="text-sm" style={{ color: look.muted }} dir="auto">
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
  look,
  inert,
}: {
  block: Extract<BioPublicBlock, { kind: "link" }>;
  look: BioLook;
  inert: boolean;
}) {
  const featured = block.layout === "featured" && block.imageUrl !== null;
  const style: CSSProperties = {
    ...buttonStyle(look, { highlight: block.highlight }),
    borderRadius: look.radius,
  };
  const className = cn(
    // Phones show no hover, so a press has to answer by itself.
    "relative block w-full touch-manipulation overflow-hidden font-medium transition-[opacity,transform] [-webkit-tap-highlight-color:transparent] hover:opacity-90 active:scale-[0.98] active:opacity-80 motion-reduce:active:scale-100",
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
