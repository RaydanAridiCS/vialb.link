"use server";

import { revalidatePath } from "next/cache";
import { getContainer } from "@/server/container";
import { authActionClient } from "@/server/http/safe-action";
import { addDomainSchema, domainIdSchema, rootRedirectSchema } from "./schemas";

function refresh() {
  revalidatePath("/dashboard/domains");
  revalidatePath("/dashboard/links", "layout");
}

export const addDomainAction = authActionClient
  .metadata({ name: "add-domain" })
  .inputSchema(addDomainSchema)
  .action(async ({ parsedInput, ctx }) => {
    const domain = await getContainer().domains.add(ctx.actor, parsedInput.hostname);
    refresh();
    return { id: domain.id, hostname: domain.hostname };
  });

export const verifyDomainAction = authActionClient
  .metadata({ name: "verify-domain" })
  .inputSchema(domainIdSchema)
  .action(async ({ parsedInput, ctx }) => {
    const result = await getContainer().domains.verify(ctx.actor, parsedInput.id);
    refresh();
    return { verified: result.verified, pointsHere: result.pointsHere };
  });

export const setRootRedirectAction = authActionClient
  .metadata({ name: "set-domain-root" })
  .inputSchema(rootRedirectSchema)
  .action(async ({ parsedInput, ctx }) => {
    await getContainer().domains.setRootRedirect(ctx.actor, parsedInput.id, parsedInput.url || null);
    refresh();
    return { ok: true };
  });

export const removeDomainAction = authActionClient
  .metadata({ name: "remove-domain" })
  .inputSchema(domainIdSchema)
  .action(async ({ parsedInput, ctx }) => {
    await getContainer().domains.remove(ctx.actor, parsedInput.id);
    refresh();
    return { ok: true };
  });
