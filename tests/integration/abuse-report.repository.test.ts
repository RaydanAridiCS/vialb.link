import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import * as schema from "@/server/db/schema";
import type { NewAbuseReport, ReportTarget } from "@/server/domain/types";
import { NOTES_PER_CASE } from "@/server/repositories/abuse-report.repository";
import { DrizzleAbuseReportRepository } from "@/server/repositories/drizzle/abuse-report.repository.drizzle";
import { connect, createUser, truncateAll } from "./helpers";

const { db, close } = connect();

afterAll(close);
beforeEach(() => truncateAll(db));

const at = (minute: number) => new Date(Date.UTC(2026, 11, 1, 10, minute));

async function createLink(code: string, userId: string | null = null): Promise<string> {
  const [row] = await db
    .insert(schema.links)
    .values({ code, destinationUrl: "https://example.com", userId })
    .returning({ id: schema.links.id });
  if (!row) throw new Error("link insert failed");
  return row.id;
}

const about =
  (target: ReportTarget, label: string) =>
  (over: Partial<NewAbuseReport> = {}) => ({
    target,
    label,
    reason: "scam" as const,
    details: null,
    createdAt: at(0),
    ...over,
  });

describe("DrizzleAbuseReportRepository", () => {
  const repo = new DrizzleAbuseReportRepository(db);

  it("groups open reports by what they are about, the most reported first, then the newest", async () => {
    const owner = await createUser(db);
    const link = about({ type: "link", id: await createLink("bad") }, "bad");
    const quiet = about({ type: "link", id: await createLink("quiet") }, "quiet");
    const page = about({ type: "bio_page", id: owner.id }, "yourname");
    await repo.add(quiet({ createdAt: at(1) }));
    await repo.add(page({ createdAt: at(2), reason: "impersonation", details: "Not them" }));
    await repo.add(link({ createdAt: at(3), details: "older" }));
    await repo.add(link({ createdAt: at(5), details: "newer" }));
    await repo.add(link({ createdAt: at(4), reason: "malware" }));

    expect(await repo.countOpen()).toBe(3);
    const { items, total } = await repo.listOpen({ page: 1, pageSize: 10 });
    expect(total).toBe(3);
    expect(items.map((entry) => entry.label)).toEqual(["bad", "yourname", "quiet"]);
    expect(items[0]).toMatchObject({
      target: link().target,
      open: 3,
      closed: 0,
      latestAt: at(5),
      reasons: [
        { reason: "scam", count: 2 },
        { reason: "malware", count: 1 },
      ],
    });
    expect(items[0]?.notes.map((note) => note.details)).toEqual(["newer", "older"]);
    expect(items[1]).toMatchObject({
      target: { type: "bio_page", id: owner.id },
      notes: [{ reason: "impersonation", details: "Not them", createdAt: at(2) }],
    });
    expect(items[2]).toMatchObject({ notes: [] });

    const second = await repo.listOpen({ page: 2, pageSize: 2 });
    expect(second.items.map((entry) => entry.label)).toEqual(["quiet"]);
    expect(second.total).toBe(3);
    expect(await repo.listOpen({ page: 9, pageSize: 2 })).toMatchObject({ items: [], total: 3 });
  });

  it("brings the newest notes of every case, however many another one has", async () => {
    const loud = about({ type: "link", id: await createLink("loud") }, "loud");
    const other = about({ type: "link", id: await createLink("other") }, "other");
    await repo.add(other({ details: "only one" }));
    for (let i = 0; i < NOTES_PER_CASE + 5; i++) {
      await repo.add(loud({ details: `note ${i}`, createdAt: at(i + 1) }));
    }
    const { items } = await repo.listOpen({ page: 1, pageSize: 10 });
    expect(items[0]?.notes).toHaveLength(NOTES_PER_CASE);
    expect(items[0]?.notes[0]?.details).toBe(`note ${NOTES_PER_CASE + 4}`);
    expect(items[1]?.notes.map((note) => note.details)).toEqual(["only one"]);
  });

  it("closes everything open about one thing, and counts it when that thing is reported again", async () => {
    const admin = await createUser(db, { role: "admin" });
    const link = about({ type: "link", id: await createLink("bad") }, "bad");
    const other = about({ type: "link", id: await createLink("other") }, "other");
    await repo.add(link());
    await repo.add(link());
    await repo.add(other());
    const decision = { outcome: "dismissed", closedBy: admin.id, at: at(9) } as const;
    expect(await repo.close(link().target, decision)).toEqual({ closed: 2, label: "bad" });
    expect(await repo.close(link().target, decision)).toEqual({ closed: 0, label: null });
    expect(await repo.countOpen()).toBe(1);

    await repo.add(link({ createdAt: at(10) }));
    const { items } = await repo.listOpen({ page: 1, pageSize: 10 });
    expect(items.find((entry) => entry.label === "bad")).toMatchObject({
      open: 1,
      closed: 2,
      latestAt: at(10),
    });

    // The decision stays when the administrator's account goes.
    await db.delete(schema.user).where(eq(schema.user.id, admin.id));
    const closed = await db
      .select()
      .from(schema.abuseReports)
      .where(eq(schema.abuseReports.outcome, "dismissed"));
    expect(closed).toHaveLength(2);
    expect(closed[0]).toMatchObject({ closedBy: null, closedAt: at(9) });
  });

  it("goes with the account it is about, but outlives a bio page that is deleted and remade", async () => {
    const owner = await createUser(db);
    await repo.add(about({ type: "bio_page", id: owner.id }, "yourname")());
    await db.insert(schema.bioProfiles).values({ userId: owner.id, handle: "yourname" });
    await db.delete(schema.bioProfiles).where(eq(schema.bioProfiles.userId, owner.id));
    expect(await repo.countOpen()).toBe(1);
    await db.delete(schema.user).where(eq(schema.user.id, owner.id));
    expect(await repo.countOpen()).toBe(0);
  });

  it("is always about exactly one thing", async () => {
    const owner = await createUser(db);
    const linkId = await createLink("bad");
    const row = { label: "x", reason: "scam" as const };
    await expect(db.insert(schema.abuseReports).values(row)).rejects.toThrow();
    await expect(
      db.insert(schema.abuseReports).values({ ...row, linkId, bioUserId: owner.id }),
    ).rejects.toThrow();
  });
});
