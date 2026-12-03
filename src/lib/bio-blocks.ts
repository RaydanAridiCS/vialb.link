import { z } from "zod";
import { charLimit } from "@/lib/char-limit";
import { LIMITS } from "@/lib/constants";
import { parseEmbed, type Embed } from "@/lib/embeds";
import { cleanLine, cleanMultiline } from "@/lib/preview-page";

/**
 * What a bio page is made of. A page is an ordered list of blocks; a "link" block is the classic button and is the
 * only kind with a short link behind it. These schemas are the rules: the editor, the server actions and `BioService`
 * all use them.
 */
export const BIO_BLOCK_KINDS = ["link", "heading", "text", "embed", "signup", "faq", "contact"] as const;
export type BioBlockKind = (typeof BIO_BLOCK_KINDS)[number];

export const BIO_BLOCK_LABELS: Record<BioBlockKind, string> = {
  link: "Link",
  heading: "Heading",
  text: "Text",
  embed: "Video or music",
  signup: "Email sign-up",
  faq: "Questions and answers",
  contact: "Contact card",
};

export const BIO_LAYOUTS = ["classic", "featured"] as const;
export type BioLayout = (typeof BIO_LAYOUTS)[number];

const line = (max: number, what: string) =>
  z
    .string()
    .transform((value) => cleanLine(value) ?? "")
    .pipe(z.string().refine(...charLimit(max, `${what} can be at most ${max} characters`)));
const requiredLine = (max: number, what: string, missing: string) =>
  line(max, what).pipe(z.string().min(1, missing));
const paragraph = (max: number, what: string) =>
  z
    .string()
    .transform((value) => cleanMultiline(value) ?? "")
    .pipe(z.string().refine(...charLimit(max, `${what} can be at most ${max} characters`)));

const L = LIMITS;
const none = z.null();

const contactSchema = z
  .object({
    name: requiredLine(L.bioContactMax, "The name", "Enter a name"),
    organization: line(L.bioContactMax, "The organization"),
    jobTitle: line(L.bioContactMax, "The job title"),
    phone: line(30, "The phone number").pipe(
      z.string().regex(/^(\+?[0-9][0-9 ()./-]{3,28})?$/, "Enter a phone number, e.g. +961 1 234 567"),
    ),
    email: line(254, "The email address").pipe(
      z.union([z.literal(""), z.email("Enter a valid email address")]),
    ),
    website: line(L.urlMaxLength, "The website").pipe(
      z.union([
        z.literal(""),
        z.url({ protocol: /^https?$/, error: "Enter a link that starts with https://" }),
      ]),
    ),
  })
  .strict();
export type BioContact = z.infer<typeof contactSchema>;

const faqSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            question: requiredLine(L.bioQuestionMax, "Questions", "Every question needs some text"),
            answer: paragraph(L.bioAnswerMax, "Answers").pipe(
              z.string().min(1, "Every question needs an answer"),
            ),
          })
          .strict(),
      )
      .min(1, "Add at least one question")
      .max(L.bioQuestionsMax, `At most ${L.bioQuestionsMax} questions per block`),
  })
  .strict();

const optionalLabel = line(L.bioButtonLabelMax, "Titles");

/** A block as the owner writes it. `content` is `null` for the kinds that are only a label. */
export const bioBlockSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("link"),
    label: requiredLine(L.bioButtonLabelMax, "Labels", "Give the button a label"),
    content: none,
  }),
  z.object({
    kind: z.literal("heading"),
    label: requiredLine(L.bioButtonLabelMax, "Headings", "Write the heading"),
    content: none,
  }),
  z.object({
    kind: z.literal("text"),
    label: optionalLabel,
    content: z
      .object({ text: paragraph(L.bioBlockTextMax, "The text").pipe(z.string().min(1, "Write some text")) })
      .strict(),
  }),
  z.object({
    kind: z.literal("embed"),
    label: optionalLabel,
    content: z
      .object({
        url: z
          .string()
          .trim()
          .max(L.urlMaxLength)
          .refine(
            (value) => parseEmbed(value) !== null,
            "Paste a link to a video or song on YouTube, Vimeo, Spotify, SoundCloud or Apple Music",
          ),
      })
      .strict(),
  }),
  z.object({
    kind: z.literal("signup"),
    label: requiredLine(L.bioButtonLabelMax, "Titles", "Give the form a title"),
    content: z
      .object({
        text: paragraph(L.bioSignupTextMax, "The text"),
        button: requiredLine(L.bioSignupButtonMax, "The button", "Write what the button says"),
      })
      .strict(),
  }),
  z.object({ kind: z.literal("faq"), label: optionalLabel, content: faqSchema }),
  z.object({
    kind: z.literal("contact"),
    label: requiredLine(L.bioButtonLabelMax, "Labels", "Give the button a label"),
    content: contactSchema,
  }),
]);
export type BioBlockValue = z.output<typeof bioBlockSchema>;
export type BioBlockContent = BioBlockValue["content"];

export type BioBlockResult = { ok: true; value: BioBlockValue } | { ok: false; error: string; field: string };

export function parseBlock(input: unknown): BioBlockResult {
  const result = bioBlockSchema.safeParse(input);
  if (result.success) return { ok: true, value: result.data };
  const issue = result.error.issues[0];
  return { ok: false, error: issue?.message ?? "Check the block", field: issue?.path.join(".") || "label" };
}

/** A stored row as a value again. `null` for content this version does not understand, which is then not shown. */
export function readBlock(row: { kind: string; label: string; content: unknown }): BioBlockValue | null {
  const result = bioBlockSchema.safeParse({ kind: row.kind, label: row.label, content: row.content });
  return result.success ? result.data : null;
}

/** One block as visitors get it: no destinations, only where to click. */
export type BioPublicBlock =
  | {
      kind: "link";
      id: string;
      label: string;
      href: string;
      layout: BioLayout;
      highlight: boolean;
      imageUrl: string | null;
    }
  | { kind: "heading"; id: string; label: string }
  | { kind: "text"; id: string; label: string; text: string }
  | { kind: "embed"; id: string; label: string; url: string; embed: Embed }
  | {
      kind: "signup";
      id: string;
      label: string;
      text: string;
      button: string;
      /** What people agree to, word for word as it is kept with their address. */
      consent: string;
      handle: string;
    }
  | { kind: "faq"; id: string; label: string; items: { question: string; answer: string }[] }
  | { kind: "contact"; id: string; label: string; contact: BioContact; href: string };

/** Not the owner's to write, so it always says who gets the address and what for. */
export function signupConsent(page: { handle: string; displayName: string | null }): string {
  return `I agree that ${page.displayName ?? `@${page.handle}`} keeps my address and may email me.`;
}

/** Shared by the public page and the editor's preview, so both show the same thing. */
export function toPublicBlock(
  block: {
    id: string;
    kind: string;
    label: string;
    content: unknown;
    layout: BioLayout;
    highlight: boolean;
    imageUrl: string | null;
  },
  /** Address of a link block; the others do not use it. */
  linkHref: string,
  page: { handle: string; displayName: string | null },
): BioPublicBlock | null {
  const value = readBlock(block);
  if (!value) return null;
  const { id } = block;
  const { label } = value;
  switch (value.kind) {
    case "link":
      return {
        kind: "link",
        id,
        label,
        href: linkHref,
        layout: block.layout,
        highlight: block.highlight,
        imageUrl: block.imageUrl,
      };
    case "heading":
      return { kind: "heading", id, label };
    case "text":
      return { kind: "text", id, label, text: value.content.text };
    case "embed": {
      const embed = parseEmbed(value.content.url);
      return embed ? { kind: "embed", id, label, url: value.content.url, embed } : null;
    }
    case "signup":
      return {
        kind: "signup",
        id,
        label,
        ...value.content,
        consent: signupConsent(page),
        handle: page.handle,
      };
    case "faq":
      return { kind: "faq", id, label, items: value.content.items };
    case "contact":
      return {
        kind: "contact",
        id,
        label,
        contact: value.content,
        href: `/api/bio/${page.handle}/contact/${id}`,
      };
  }
}

/** What to call a block in the editor when it has no title of its own. */
export function blockName(value: { kind: BioBlockKind; label: string }): string {
  return value.label || BIO_BLOCK_LABELS[value.kind];
}

const vEscape = (value: string) =>
  value.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");

/** The contact as a vCard 3.0 file, which phones and mail programs open directly. */
export function contactVCard(contact: BioContact, pageUrl: string): string {
  const words = contact.name.split(" ");
  const last = words.length > 1 ? (words.pop() ?? "") : "";
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${vEscape(last)};${vEscape(words.join(" "))};;;`,
    `FN:${vEscape(contact.name)}`,
    contact.organization && `ORG:${vEscape(contact.organization)}`,
    contact.jobTitle && `TITLE:${vEscape(contact.jobTitle)}`,
    contact.phone && `TEL;TYPE=CELL:${vEscape(contact.phone)}`,
    contact.email && `EMAIL:${vEscape(contact.email)}`,
    contact.website && `URL:${contact.website}`,
    `URL:${pageUrl}`,
    "END:VCARD",
  ];
  return lines.filter(Boolean).join("\r\n") + "\r\n";
}
