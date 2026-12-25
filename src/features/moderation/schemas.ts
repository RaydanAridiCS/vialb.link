import { z } from "zod";
import { REPORT_ADDRESS_MAX, REPORT_DETAILS_MAX, REPORT_REASON_KEYS } from "@/lib/abuse-reports";

export const submitReportSchema = z.object({
  address: z.string().trim().min(1).max(REPORT_ADDRESS_MAX),
  reason: z.enum(REPORT_REASON_KEYS),
  details: z.string().max(REPORT_DETAILS_MAX),
  website: z.string().max(500),
  captchaToken: z.string().max(4096).optional(),
});

export const reportTargetSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("link"), id: z.uuid() }),
  z.object({ type: z.literal("bio_page"), id: z.string().min(1).max(200) }),
]);

export const deleteReportedLinkSchema = z.object({ linkId: z.uuid() });
