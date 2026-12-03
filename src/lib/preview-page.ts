/**
 * What a link's owner can add to the "You are about to leave" page. The text is shown in a block labelled as theirs;
 * the fixed heading and the destination always stay, so it can never disguise where the link goes.
 */
export const PREVIEW_WARNINGS = ["none", "sensitive", "adult"] as const;
export type PreviewWarning = (typeof PREVIEW_WARNINGS)[number];

export const PREVIEW_WARNING_LABELS: Record<PreviewWarning, string> = {
  none: "No warning",
  sensitive: "Sensitive content",
  adult: "For people aged 18 or over",
};

export const PREVIEW_PAGE_LIMITS = { heading: 80, message: 300, buttonText: 30 } as const;

/** The text part, as stored on the link. The picture is a separate column, so the database can clear it. */
export interface PreviewPageText {
  heading: string | null;
  message: string | null;
  buttonText: string | null;
  warning: PreviewWarning;
}

/** What the visitor's page is drawn from. */
export interface PreviewPageView extends PreviewPageText {
  imageUrl: string | null;
}

/** What the editor and the API send. `null` or an empty text removes that part. */
export interface PreviewPageInput {
  heading?: string | null;
  message?: string | null;
  buttonText?: string | null;
  warning?: PreviewWarning;
  imageId?: string | null;
}

/** Characters that reorder text on screen; they could make an owner's text read as something else. */
const BIDI_CONTROLS = /[\u202a-\u202e\u2066-\u2069]/g;

export function cleanLine(value: string | null | undefined): string | null {
  const text = (value ?? "")
    .replace(BIDI_CONTROLS, "")
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .trim();
  return text === "" ? null : text;
}

export function cleanMultiline(value: string | null | undefined): string | null {
  const text = (value ?? "")
    .replace(BIDI_CONTROLS, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return text === "" ? null : text;
}

export type PreviewPageResult =
  | { ok: true; value: PreviewPageText | null }
  | { ok: false; field: "heading" | "message" | "buttonText"; message: string };

/** Trims and checks the text. `value` is `null` when nothing is left to show. */
export function cleanPreviewPage(input: PreviewPageInput): PreviewPageResult {
  const value: PreviewPageText = {
    heading: cleanLine(input.heading),
    message: cleanMultiline(input.message),
    buttonText: cleanLine(input.buttonText),
    warning: input.warning ?? "none",
  };
  const names = { heading: "The heading", message: "The message", buttonText: "The button text" } as const;
  for (const field of ["heading", "message", "buttonText"] as const) {
    const max = PREVIEW_PAGE_LIMITS[field];
    if ([...(value[field] ?? "")].length > max)
      return { ok: false, field, message: `${names[field]} can be at most ${max} characters` };
  }
  const empty = !value.heading && !value.message && !value.buttonText && value.warning === "none";
  return { ok: true, value: empty ? null : value };
}

export interface DestinationParts {
  /** The address split around its host, so the host can stand out: `https://` + `shop.example` + `/sale?x=1`. */
  before: string;
  host: string;
  after: string;
  /** Plain `http`: whatever is typed there can be read on the way. */
  insecure: boolean;
  /** Non-Latin letters in the host (shown as `xn--…`), which can imitate another site's name. */
  lookalike: boolean;
}

export function describeDestination(destination: string): DestinationParts {
  try {
    const url = new URL(destination);
    const before = `${url.protocol}//`;
    return {
      before,
      host: url.host,
      after: url.href.slice(before.length + url.host.length),
      insecure: url.protocol === "http:",
      lookalike: url.hostname.split(".").some((label) => label.startsWith("xn--")),
    };
  } catch {
    // Destinations are validated when saved; show an odd one whole rather than hide it.
    return { before: "", host: destination, after: "", insecure: false, lookalike: false };
  }
}

export const INSECURE_NOTE =
  "This site does not use a secure connection. Do not type passwords or card numbers there.";
export const LOOKALIKE_NOTE =
  "This address uses letters that can look like another site's name. Continue only if you expected it.";

export const WARNING_NOTES: Record<Exclude<PreviewWarning, "none">, string> = {
  sensitive: "The person who shared this link says it leads to sensitive content.",
  adult: "The person who shared this link says it is only for people aged 18 or over.",
};

/** The Continue button. Owner text never replaces the age question, and the host is always shown next to it. */
export function continueLabel(page: PreviewPageText | null | undefined, host: string) {
  if (page?.warning === "adult") return { text: "I am 18 or older, continue", showHost: true };
  if (page?.buttonText) return { text: page.buttonText, showHost: true };
  return { text: `Continue to ${host}`, showHost: false };
}
