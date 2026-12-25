import type { AdminActionKind, InstanceSettingsOverride } from "@/server/domain/types";

/** How each kind of admin action reads in the log, after the administrator's name. */
export const ADMIN_ACTION_VERBS: Record<AdminActionKind, string> = {
  "user.banned": "banned",
  "user.unbanned": "unbanned",
  "user.role_changed": "changed the role of",
  "link.updated": "edited the link",
  "link.disabled": "disabled the link",
  "link.enabled": "enabled the link",
  "link.deleted": "deleted the link",
  "settings.updated": "changed instance settings",
  "job.run": "ran the job",
  "report.dismissed": "dismissed the reports about",
};

/** Background jobs by the names the admin page shows. */
export const JOB_LABELS: Record<string, string> = {
  "link-health": "Link health checks",
  "link-previews": "Link previews",
  "weekly-report": "Weekly report emails",
  "broken-links-digest": "Broken-links emails",
  retention: "Data retention",
  "media-cleanup": "Unused pictures",
  webhooks: "Webhook deliveries",
};

const LINK_FIELD_LABELS: Record<string, string> = {
  destinationUrl: "destination",
  passwordHash: "password",
  routingRules: "smart routing",
  cardDesign: "social card",
  folderId: "folder",
  expiresAt: "expiry",
  maxClicks: "click limit",
};

/** A changed link field in plain words: `destinationUrl` → "destination", `title` → "title". */
export function linkFieldLabel(field: string): string {
  return LINK_FIELD_LABELS[field] ?? field.replace(/([A-Z])/g, " $1").toLowerCase();
}

/** Instance settings by the words the admin page uses for them. */
export const SETTING_LABELS: Record<keyof InstanceSettingsOverride, string> = {
  allowAnonymousLinks: "anonymous links",
  allowSignups: "sign-ups",
  anonLinkTtlHours: "anonymous link lifetime",
  blockedDomains: "blocked domains",
  blockedNames: "protected names",
  allowedNames: "released names",
  pixelsEnabled: "retargeting pixels",
  healthMonitorEnabled: "link health monitor",
  weeklyReportEnabled: "weekly report",
  reportSendDay: "report day",
  reportSendHourUtc: "report hour",
  clickRetentionDays: "click retention",
  requireAdmin2fa: "admin two-factor requirement",
  branding: "branding",
};

/** The settings whose saved override differs between two snapshots, as `SETTING_LABELS` keys. */
export function changedSettings(
  before: InstanceSettingsOverride,
  after: InstanceSettingsOverride,
): (keyof InstanceSettingsOverride)[] {
  return (Object.keys(SETTING_LABELS) as (keyof InstanceSettingsOverride)[]).filter(
    (key) => JSON.stringify(before[key] ?? null) !== JSON.stringify(after[key] ?? null),
  );
}
