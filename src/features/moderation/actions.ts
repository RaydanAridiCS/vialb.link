"use server";

import { revalidatePath } from "next/cache";
import { getContainer } from "@/server/container";
import { adminActionClient, publicActionClient } from "@/server/http/safe-action";
import { deleteReportedLinkSchema, reportTargetSchema, submitReportSchema } from "./schemas";

export const submitReportAction = publicActionClient
  .metadata({ name: "submit-report" })
  .inputSchema(submitReportSchema)
  .action(async ({ parsedInput, ctx }) => {
    await getContainer().abuseReports.submit(ctx.actor, { ...parsedInput, ip: ctx.ip });
    return { done: true };
  });

export const dismissReportsAction = adminActionClient
  .metadata({ name: "dismiss-reports" })
  .inputSchema(reportTargetSchema)
  .action(async ({ parsedInput, ctx }) => {
    await getContainer().abuseReports.dismiss(ctx.actor, parsedInput);
    revalidatePath("/admin", "layout");
    return { done: true };
  });

export const deleteReportedLinkAction = adminActionClient
  .metadata({ name: "delete-reported-link" })
  .inputSchema(deleteReportedLinkSchema)
  .action(async ({ parsedInput, ctx }) => {
    await getContainer().abuseReports.deleteLink(ctx.actor, parsedInput.linkId);
    revalidatePath("/admin", "layout");
    revalidatePath("/dashboard", "layout");
    return { done: true };
  });
