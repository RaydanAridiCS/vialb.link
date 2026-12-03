export type LinktreeRead =
  | { status: "ok"; html: string }
  /** Nobody has a page under that name. */
  | { status: "not_found" }
  /** No answer, a refusal, or something that is not a page. */
  | { status: "failed" };

/** Fetches one public Linktree page. Never throws. */
export interface LinktreeReader {
  read(name: string): Promise<LinktreeRead>;
}
