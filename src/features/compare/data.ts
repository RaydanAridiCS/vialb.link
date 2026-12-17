/**
 * What other tools offer, read from their own pricing pages. Only what those pages say is written here; anything they
 * leave out is "not stated", never a guess. When a fact changes, change it here and the day it was checked.
 */
export type AnswerKind = "yes" | "no" | "paid" | "limited" | "unknown";

export interface Answer {
  kind: AnswerKind;
  text: string;
}

export const FEATURES = [
  { id: "links", label: "New links" },
  { id: "edit", label: "Change where a link goes" },
  { id: "history", label: "Click history" },
  { id: "qr", label: "QR codes" },
  { id: "bio", label: "Bio page" },
  { id: "protect", label: "Password and expiry date" },
  { id: "routing", label: "Different pages by device or country" },
  { id: "branding", label: "Without their branding" },
  { id: "domain", label: "Your own domain" },
] as const;
export type FeatureId = (typeof FEATURES)[number]["id"];

const yes = (text = "Yes"): Answer => ({ kind: "yes", text });
const no = (text = "No"): Answer => ({ kind: "no", text });
const paid = (text: string): Answer => ({ kind: "paid", text });
const limited = (text: string): Answer => ({ kind: "limited", text });
const UNKNOWN: Answer = { kind: "unknown", text: "Not stated" };

export interface Tool {
  id: string;
  name: string;
  /** Answers are about this plan. */
  plan: string;
  answers: Partial<Record<FeatureId, Answer>>;
}

export interface OtherTool extends Tool {
  /** Their page with the plans. */
  source: string;
  /** Another of their own pages that some answers come from. */
  moreSources?: readonly { label: string; url: string }[];
  /** ISO day. */
  checked: string;
}

export const VIALB = {
  id: "vialb",
  name: "Vialb",
  plan: "Everything, free",
  answers: {
    links: yes("No monthly limit"),
    edit: yes("Any time"),
    history: yes("Kept, with export"),
    qr: yes("One for every link"),
    bio: yes("Included"),
    protect: yes("Included"),
    routing: yes("Included"),
    branding: yes("One switch"),
    domain: no("Not yet"),
  },
} as const satisfies Tool;

export const OTHERS = [
  {
    id: "linktree",
    name: "Linktree",
    plan: "Free plan",
    source: "https://linktr.ee/s/pricing",
    moreSources: [
      {
        label: "help article on insights",
        url: "https://linktr.ee/help/en/articles/5434178-understanding-linktree-s-plans",
      },
    ],
    checked: "2026-12-17",
    answers: {
      links: yes("Unlimited basic links"),
      history: limited("28 days"),
      bio: yes(),
      routing: paid("Premium, $35 a month"),
      branding: paid("Pro, $17 a month"),
    },
  },
  {
    id: "bitly",
    name: "Bitly",
    plan: "Free plan, with ads",
    source: "https://bitly.com/pages/pricing",
    checked: "2026-12-17",
    answers: {
      links: limited("5 a month"),
      edit: no(),
      history: no("None"),
      qr: limited("2 a month"),
      bio: limited("2 landing pages"),
      protect: no("No expiry dates"),
      domain: no(),
    },
  },
  {
    id: "dub",
    name: "Dub",
    plan: "Free plan",
    source: "https://dub.co/pricing",
    checked: "2026-12-17",
    answers: {
      links: limited("25 a month"),
      history: limited("30 days"),
      qr: yes(),
      protect: paid("Pro, $30 a month"),
      routing: paid("Pro, $30 a month"),
      domain: yes("Up to 3"),
    },
  },
  {
    id: "rebrandly",
    name: "Rebrandly",
    plan: "Free plan",
    source: "https://www.rebrandly.com/pricing",
    checked: "2026-12-17",
    answers: {
      links: limited("10 a month"),
      edit: no(),
      history: limited("30 days"),
      qr: limited("10 a month, with a watermark"),
      protect: no(),
    },
  },
  {
    id: "short-io",
    name: "Short.io",
    plan: "Free plan",
    source: "https://short.io/pricing/",
    checked: "2026-12-17",
    answers: {
      links: limited("1,000 in total"),
      protect: paid("Pro, $18 a month"),
      domain: yes("Up to 5"),
    },
  },
] as const satisfies readonly OtherTool[];

export type OtherToolId = (typeof OTHERS)[number]["id"];

export function answerOf(tool: Tool, feature: FeatureId): Answer {
  return tool.answers[feature] ?? UNKNOWN;
}

export function otherTool(id: string): OtherTool | null {
  return OTHERS.find((tool) => tool.id === id) ?? null;
}
