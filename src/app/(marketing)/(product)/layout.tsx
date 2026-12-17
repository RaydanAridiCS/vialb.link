import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { env } from "@/lib/env";

/** Pages about the product itself. Someone running a private copy can turn all of them off. */
export default function ProductLayout({ children }: { children: ReactNode }) {
  if (!env.MARKETING_PAGES) notFound();
  return children;
}
