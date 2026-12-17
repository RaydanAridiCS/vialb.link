import type { PageMeta } from "@/server/lib/page-meta";

export type PageRead =
  /** The page answered. It may still say nothing about itself. */
  | { ok: true; meta: PageMeta }
  /** No answer, a refusal, an address that may not be contacted, or something that is not a web page. */
  | { ok: false };

/** Reads what any public web page says about itself. Never throws. */
export interface PageReader {
  read(url: string): Promise<PageRead>;
}
