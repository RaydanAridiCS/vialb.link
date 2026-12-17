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

/** Rows that only the page about one tool has room for. */
export const MORE_FEATURES = [
  { id: "team", label: "Working as a team" },
  { id: "source", label: "Open source" },
] as const;
export type FeatureId = (typeof FEATURES | typeof MORE_FEATURES)[number]["id"];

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
  /** Their page about the plans. */
  source: string;
  /** Other pages of their own that some answers come from. */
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
    team: yes("Included"),
    source: yes("MIT licence"),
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
      edit: paid("Core, 5 a month"),
      history: paid("Core, 30 days"),
      qr: limited("2 a month"),
      bio: limited("2 landing pages"),
      protect: no("No expiry dates"),
      domain: paid("Core, $10 a month"),
      team: paid("Enterprise"),
    },
  },
  {
    id: "tinyurl",
    name: "TinyURL",
    plan: "Free plan",
    source: "https://tinyurl.com/blog/whats-included-in-tinyurls-free-plan/",
    moreSources: [
      {
        label: "article on changing a link",
        url: "https://tinyurl.com/blog/change-destination-short-links-tinyurl-free/",
      },
      {
        label: "article on domains",
        url: "https://tinyurl.com/blog/how-shorten-url-using-domain/",
      },
    ],
    checked: "2026-12-17",
    answers: {
      links: yes("No end date, no account"),
      edit: paid("Pro or Bulk"),
      history: paid("Pro or Bulk"),
      qr: yes("One for every link"),
      domain: paid("Paid plans"),
    },
  },
  {
    id: "dub",
    name: "Dub",
    plan: "Free plan",
    source: "https://dub.co/pricing",
    moreSources: [{ label: "source code", url: "https://github.com/dubinc/dub" }],
    checked: "2026-12-17",
    answers: {
      links: limited("25 a month"),
      history: limited("30 days"),
      qr: yes(),
      protect: paid("Pro, $30 a month"),
      routing: paid("Pro, $30 a month"),
      domain: yes("Up to 3"),
      team: paid("Pro, $30 a month"),
      source: yes("AGPLv3, a small part commercial"),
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
      edit: paid("Essentials"),
      history: limited("30 days"),
      qr: limited("10 a month, with a watermark"),
      protect: paid("Professional"),
      domain: yes("One"),
      team: paid("Professional"),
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
      history: limited("50,000 tracked clicks a month"),
      protect: paid("Pro, $18 a month"),
      routing: paid("Hobby, $5 a month"),
      domain: yes("Up to 5"),
      team: paid("Team, $48 a month"),
    },
  },
] as const satisfies readonly OtherTool[];

export type OtherToolId = (typeof OTHERS)[number]["id"];

export function answerOf(tool: Tool, feature: FeatureId): Answer {
  return tool.answers[feature] ?? UNKNOWN;
}

export function isOtherToolId(id: string): id is OtherToolId {
  return OTHERS.some((tool) => tool.id === id);
}

export function otherTool(id: string): OtherTool | null {
  return OTHERS.find((tool) => tool.id === id) ?? null;
}
