import { z } from "zod";
import { LIMITS } from "@/lib/constants";

export const addDomainSchema = z.object({ hostname: z.string().max(300) });
export const domainIdSchema = z.object({ id: z.uuid() });
export const rootRedirectSchema = z.object({
  id: z.uuid(),
  /** An empty string sends the bare domain to this site's front page. */
  url: z.string().trim().max(LIMITS.urlMaxLength),
});
