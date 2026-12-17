import type { Link } from "@/server/domain/types";

/** A password or a content warning keeps the page behind the link out of every preview. */
export function mayDescribeDestination(link: Pick<Link, "passwordHash" | "previewPage">): boolean {
  return link.passwordHash === null && (link.previewPage?.warning ?? "none") === "none";
}
