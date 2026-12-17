import "server-only";
import { eq, lt } from "drizzle-orm";
import type { Database } from "@/server/db/client";
import { dailySalts, instanceSettings } from "@/server/db/schema";
import type { InstanceSettingsOverride } from "@/server/domain/types";
import type { ISettingsRepository } from "@/server/repositories/settings.repository";

const SETTINGS_ID = 1;

/** Every override column the repository returns (everything except the id and timestamp). */
const OVERRIDE_COLUMNS = {
  allowAnonymousLinks: instanceSettings.allowAnonymousLinks,
  allowSignups: instanceSettings.allowSignups,
  anonLinkTtlHours: instanceSettings.anonLinkTtlHours,
  blockedDomains: instanceSettings.blockedDomains,
  blockedNames: instanceSettings.blockedNames,
  allowedNames: instanceSettings.allowedNames,
  pixelsEnabled: instanceSettings.pixelsEnabled,
  healthMonitorEnabled: instanceSettings.healthMonitorEnabled,
  weeklyReportEnabled: instanceSettings.weeklyReportEnabled,
  reportSendDay: instanceSettings.reportSendDay,
  reportSendHourUtc: instanceSettings.reportSendHourUtc,
  clickRetentionDays: instanceSettings.clickRetentionDays,
  requireAdmin2fa: instanceSettings.requireAdmin2fa,
  branding: instanceSettings.branding,
};

export class DrizzleSettingsRepository implements ISettingsRepository {
  constructor(private readonly db: Database) {}

  async get(): Promise<InstanceSettingsOverride | null> {
    const [row] = await this.db
      .select(OVERRIDE_COLUMNS)
      .from(instanceSettings)
      .where(eq(instanceSettings.id, SETTINGS_ID))
      .limit(1);
    return row ?? null;
  }

  async upsert(patch: Partial<InstanceSettingsOverride>): Promise<InstanceSettingsOverride> {
    const [row] = await this.db
      .insert(instanceSettings)
      .values({ id: SETTINGS_ID, ...patch })
      .onConflictDoUpdate({ target: instanceSettings.id, set: { ...patch, updatedAt: new Date() } })
      .returning(OVERRIDE_COLUMNS);
    if (!row) throw new Error("Upsert returned no row");
    return row;
  }

  async deleteSaltsBefore(day: string): Promise<number> {
    const removed = await this.db
      .delete(dailySalts)
      .where(lt(dailySalts.day, day))
      .returning({ day: dailySalts.day });
    return removed.length;
  }

  async getOrCreateDailySalt(day: string, candidate: string): Promise<string> {
    // Concurrent first requests race on the primary key; the loser re-reads.
    await this.db.insert(dailySalts).values({ day, salt: candidate }).onConflictDoNothing();
    const [row] = await this.db.select().from(dailySalts).where(eq(dailySalts.day, day)).limit(1);
    if (!row) throw new Error(`Daily salt for ${day} missing after insert`);
    return row.salt;
  }
}
